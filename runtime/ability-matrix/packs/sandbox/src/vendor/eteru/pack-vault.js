/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { D as polar$1, c as cloud2d, l as dust$1, r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { r as lcg } from "./rng.js";
import { n as vaultHits, r as vaultPhases, t as focusOf } from "./score.js";
import { t as disposeTree } from "./dispose.js";
import { i as instancedPlane } from "./instanced.js";
import { n as sculpt, t as roughBody } from "./sculpt.js";
import * as T from "three";
import { Group } from "three";
//#region src/packs/vault/reliquary.js
const { sin: sin$5, cos: cos$4, PI: PI$5 } = Math, tau$12 = 2 * PI$5;
const ease$2 = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
const group = (root, x = 0, y = 0, z = 0) => {
	const o = new T.Group();
	root.add(o);
	o.position.set(x, y, z);
	return o;
};
function arm(profile, side) {
	return new T.CatmullRomCurve3(profile.map(([x, y]) => new T.Vector3(side * x, y, 0)));
}
function chain(i) {
	const a = i * tau$12 / 3 + PI$5 * .5;
	const axis = new T.LineCurve3(new T.Vector3(), new T.Vector3(.82 * cos$4(a), -1.52, .82 * sin$5(a)));
	return new T.TubeGeometry(axis, 2, .017, 5, false);
}
function metalwork(mesh, count) {
	const bands = /* @__PURE__ */ new Map(), jewel = new T.OctahedronGeometry(1);
	const turn = (parent, points, type = "bronze", flutes = 0) => {
		const g = new T.LatheGeometry(points.map(([x, y]) => new T.Vector2(x, y)), count);
		if (flutes) {
			const attr = g.attributes.position;
			const weight = points.map((_, i) => flutes * Math.sin(PI$5 * i / (points.length - 1)));
			for (let i = 0; i < attr.count; i++) {
				const a = tau$12 * Math.floor(i / points.length) / count;
				const s = 1 + weight[i % points.length] * Math.cos(a * 16);
				attr.setXYZ(i, attr.getX(i) * s, attr.getY(i), attr.getZ(i) * s);
			}
			g.computeVertexNormals();
		}
		return mesh(parent, g, type);
	};
	const rim = (parent, y, rad, thick, type = "bronze") => {
		const key = rad + "|" + thick;
		if (!bands.has(key)) bands.set(key, new T.TorusGeometry(rad, thick, 6, count));
		const band = mesh(parent, bands.get(key), type, y);
		band.rotation.x = PI$5 / 2;
		return band;
	};
	const gem = (parent, y, size, type = "jewel") => {
		const piece = mesh(parent, jewel, type, y);
		piece.scale.set(size, size * 1.72, size);
		return piece;
	};
	return {
		turn,
		rim,
		gem,
		jewelGeometry: jewel
	};
}
function goblet({ turn, rim, gem, body, mesh, batch, count, flecks, glow, fine, jewelGeometry }, star) {
	turn(body, [
		[.25, 1.24],
		[.31, 1.39],
		[.38, 1.52],
		[.79, 1.76],
		[1, 2.01],
		[1.04, 2.35],
		[1.16, 2.58],
		[1.11, 2.58],
		[.97, 2.27],
		[.81, 1.98],
		[0, 1.61]
	], "dark", .069);
	turn(body, [
		[.18, 1.18],
		[.3, 1.3],
		[.35, 1.46],
		[.72, 1.7],
		[.91, 1.85],
		[1, 2],
		[.88, 1.97]
	], "bronze", .046);
	rim(body, 2.55, 1.14, .067);
	rim(body, 2.59, 1.12, .021, "light");
	rim(body, 2.06, 1.02, .054);
	rim(body, 2.38, 1.063, .041);
	gem(body, .91, .205);
	const wine = mesh(body, new T.CylinderGeometry(1.055, .9, .09, count), "plasma", 2.45);
	const handle = [
		[1, 1.83],
		[1.38, 1.98],
		[1.61, 2.53],
		[1.45, 2.82],
		[1.17, 2.69],
		[1.3, 2.52]
	];
	for (const side of [-1, 1]) {
		const path = arm(handle, side);
		mesh(body, new T.TubeGeometry(path, 34, .083, 7, false), "bronze");
		gem(body, 2.49, .104, "light").position.x = side * 1.3;
	}
	const jewel = gem(body, 2.8, .34, "plasma");
	const jets = batch(new T.SphereGeometry(1, 7, 5), "light", 450, body);
	const rays = batch(jewelGeometry, "light", 12, body);
	flecks.begin();
	for (let j = 0; j < 16; j++) {
		const a = j * tau$12 / 16;
		flecks.add(1.03 * cos$4(a), 2.235, 1.03 * sin$5(a), .108, .185, .108, 0, -a);
		flecks.add(.71 * cos$4(a), 1.729, .71 * sin$5(a), .078, .36, .078, 0, -a, -.89);
	}
	if (!star) rays.begin();
	return (p, t, kit) => {
		body.position.y = .12 + .48 * ease$2(p, 0, .26) - .39 * ease$2(p, .72, .95) + .072 * sin$5(t * 2.35);
		body.rotation.y = .27 * sin$5(t * 1.52);
		wine.position.y = 2.24 + .29 * ease$2(p, .08, .56);
		jets.begin();
		if (star) rays.begin();
		const fill = ease$2(p, .08, .49) * (1 - ease$2(p, .68, .97));
		const lift = ease$2(p, .31, .71);
		const y = 2.62 + 1.23 * lift;
		jewel.position.y = y;
		jewel.scale.setScalar(star ? .57 * fill : .255 * fill);
		jewel.rotation.set(t, t * 1.7, .32);
		if (star) for (let i = 0; i < 10; i++) {
			const a = i * PI$5 / 5 + t * .63;
			rays.add(.76 * cos$4(a) * lift, y + .76 * sin$5(a) * lift, .12 * sin$5(3 * a), .108 * fill, (i % 2 ? .26 : .86) * fill, .098, 0, 0, a - PI$5 / 2);
		}
		const top = body.position.y;
		const { arc, ribbon, hor, polar, flare } = kit;
		const bowl = [
			0,
			top + 2.55,
			0
		], core = [
			0,
			top + y,
			0
		];
		if (star) for (let i = 0; i < 5; i++) {
			const a = t * .63 + i * tau$12 / 5;
			const at = (f) => hor(bowl, (1 - f) * 1.13, a - f * 3.71, (y - 2.55) * f);
			ribbon(at, .112 * fill, 3.8, t + i);
			flare(polar(core, 1.62 * lift, a), .47 * fill, fill);
			ribbon((f) => polar(core, 1.54 * lift * f, a + .67 * (1 - f), .14 * sin$5(PI$5 * f)), .129 * fill, 1.6, t + i);
		}
		const flow = ease$2(p, .23, .61), end = ease$2(p, .67, .982), landing = ease$2(p, .611, .731);
		for (let j = 0; j < 9; j++) {
			const a = j * 2.4 + .22 * sin$5(4 * t + j) - body.rotation.y;
			const distance = .67 + .34 * sin$5(9 * j);
			const spill = (f) => {
				const x = end + (flow - end) * f;
				return hor(bowl, 1.09 + x * distance, a + .14 * x * sin$5(j + 7 * x), .45 * x - (2.92 + top) * x * x);
			};
			ribbon(spill, (star ? .051 : .127) * (flow - end), 2.28, t + j);
			const q = spill(1);
			if (flow > .99) {
				const r = (t * 1.18 + j * .371) % 1;
				arc([
					q[0],
					.128,
					q[2]
				], .083 + .48 * r, 0, tau$12, {
					width: .039,
					brightness: sin$5(r * PI$5) * (1 - end) * landing,
					tilt: PI$5 / 2
				});
			}
		}
		glow.add(0, top + y, .39, fill * (star ? 2.54 : 1.55));
		glow.add(0, top + 2.67, .62, 1.97 * fill, .73 * fill);
		const samples = fine ? 42 : 19;
		if (p > .24 && p < 1) for (let j = 0; j < 9; j++) {
			const a = j * 2.4 + .22 * sin$5(4 * t + j), distance = .67 + .34 * sin$5(9 * j);
			for (let i = 0; i < samples; i++) {
				const f = (i / samples + t * .91 + j * .13) % 1;
				const d = 1.09 + f * distance + .039 * sin$5(31 * f + j);
				const b = a + .14 * f * sin$5(j + f * 7);
				const w = (.047 + .017 * sin$5(17 * f + 3 * t + j)) * (1 - f * .68) * ease$2(p, .24 + .31 * f, .41 + .32 * f) * (1 - ease$2(p, .66 + .16 * f, .94 + .06 * f));
				jets.add(d * cos$4(b), 2.55 + .45 * f - (2.92 + top) * f * f, d * sin$5(b), w, w * (1 + 4 * f), w);
			}
		}
		const fade = 1 - ease$2(p, .44, .74);
		if (fade) for (let i = 0; i < 46; i++) {
			const u = (t * .68 + i * .619) % 1, a = i * 4.44 + u * 3.4;
			const d = (1 - u) * (.92 + .36 * sin$5(i));
			const size = .056 * (.7 + .3 * sin$5(6 * i)) * sin$5(PI$5 * u) ** .43 * fade;
			jets.add(d * cos$4(a), 5.05 - 2.49 * u * u, d * sin$5(a), size, size * (1 + u * 2), size);
		}
	};
}
function balance({ turn, rim, gem, body, base, mesh, batch, flecks, glow, jewelGeometry }, tribute) {
	base.scale.y = 1.26;
	turn(body, [
		[.24, 1.43],
		[.16, 1.75],
		[.12, 2.96],
		[.26, 3.36],
		[.14, 3.42],
		[0, 4.52]
	], "dark", .09);
	for (const y of [
		1.61,
		2.97,
		3.1,
		3.35
	]) rim(body, y, .192, .041);
	const beam = group(body, 0, 3.46);
	const axle = mesh(body, new T.TorusGeometry(.35, .068, 7, 36), "bronze", 3.46);
	axle.position.z = .2;
	gem(body, 3.46, .21, "light").position.z = .27;
	const bowls = [];
	const coins = batch(new T.CylinderGeometry(1, 1, 1, 12), "bronze", 32, body);
	const arms = [
		[0, 0],
		[.43, .17],
		[1.34, .04],
		[2.12, .14],
		[2.27, .36]
	];
	const chains = [
		0,
		1,
		2
	].map(chain);
	for (const side of [-1, 1]) {
		const path = arm(arms, side);
		mesh(beam, new T.TubeGeometry(path, 24, .096, 7, false), "bronze");
		const bowl = group(beam, side * 2.12, .13);
		bowls.push(bowl);
		turn(bowl, [
			[0, -1.92],
			[.28, -1.88],
			[.68, -1.71],
			[.85, -1.52],
			[.81, -1.52],
			[.54, -1.72],
			[0, -1.81]
		], "bronze", .055);
		rim(bowl, -1.52, .83, .035, "light");
		for (const geometry of chains) mesh(bowl, geometry, "bronze");
		if (!tribute) {
			const relic = gem(bowl, -1.18, side < 0 ? .39 : .254, side < 0 ? "jewel" : "plasma");
			relic.rotation.z = .29 * side;
		}
	}
	const cx = [], cy = [], cs = [], sn = [];
	const pan = (j, x, y, z = 0) => [
		cx[j] + x * cs[j] - y * sn[j],
		cy[j] + x * sn[j] + y * cs[j],
		z
	];
	const charge = batch(jewelGeometry, "plasma", 96, body);
	if (tribute) charge.begin();
	else coins.begin();
	return (p, t, kit) => {
		const { ribbon, flare, arc, stroke, sub } = kit;
		const turn = tribute ? ease$2(p, .189, .819) : ease$2(p, .31, .63);
		const swing = Math.max(0, p - (tribute ? .71 : .63));
		const angle = (tribute ? 1 : -1) * (.288 - .596 * turn + .117 * sin$5(42 * swing) * Math.exp(-9 * swing));
		body.rotation.y = .27 * sin$5(t * .86);
		const c = cos$4(body.rotation.y), s = sin$5(body.rotation.y);
		const world = ([x, y, z]) => [
			x * c + z * s,
			y,
			z * c - x * s
		];
		beam.rotation.z = angle;
		flecks.begin();
		if (tribute) coins.begin();
		else charge.begin();
		for (let j = 0; j < 2; j++) {
			const side = j ? 1 : -1, bowl = bowls[j];
			bowl.rotation.z = -angle + .047 * sin$5(t * 4.28 + side) + side * .063 * sin$5(23 * swing) * Math.exp(-9 * swing);
			const sway = angle + bowl.rotation.z;
			cx[j] = side * 2.12 * cos$4(angle) - .13 * sin$5(angle);
			cy[j] = 3.46 + side * 2.12 * sin$5(angle) + .13 * cos$4(angle);
			cs[j] = cos$4(sway);
			sn[j] = sin$5(sway);
			const light = world(pan(j, 0, -1.15));
			glow.add(...light, 1.14, 1.14);
			for (let i = 0; i < 3; i++) {
				const a = i * tau$12 / 3 + PI$5 * .5, x = cos$4(a), z = sin$5(a);
				for (let k = 1; k <= 15; k++) {
					const f = k / 15;
					flecks.add(...pan(j, .82 * f * x, -1.52 * f, .82 * f * z), .037, .061, .035, 0, t + i);
				}
			}
			const ringPhase = ease$2(p, .23 + .24 * j, .43 + .24 * j);
			arc([
				light[0],
				.133,
				light[2]
			], .56 + ringPhase, 0, tau$12, {
				width: .067,
				brightness: .79 * sin$5(PI$5 * ringPhase),
				tilt: PI$5 / 2
			});
			if (tribute) continue;
			const rise = ease$2(p, .17, .63);
			for (let i = 0; i < 4; i++) {
				const at = (f) => {
					const a = t * (j ? 2.36 : -.79) + i * PI$5 * .5 + f * 3.4;
					const d = (j ? .33 : .54) * sin$5(PI$5 * f);
					return world(pan(j, d * cos$4(a), -1.71 + f * (j ? .47 + rise * 1.77 : 1.07), d * sin$5(a)));
				};
				ribbon(at, j ? .077 + .092 * rise : .069, 2.52, t + i);
			}
			if (j) {
				for (let i = 0; i < 84; i++) {
					const f = (t * .77 + i * .618) % 1, a = i * 2.43 + f * 3.6;
					const d = .33 * (1 - f), w = .066 * sin$5(PI$5 * f);
					charge.add(...pan(j, d * cos$4(a), -1.59 + f * 2.13 * rise, d * sin$5(a)), w, w * 3.4, w, 0, a, .13 * sin$5(i));
				}
				flare(light, 1.03 + rise * .83, .88);
				const apex = world(pan(j, 0, -1.24 + rise * 1.77));
				stroke(23, .084 * rise, .76, (f) => sub(apex, -apex[0] * f, .88 * sin$5(PI$5 * f) + (3.46 - apex[1]) * f, -apex[2] * f));
			}
		}
		if (tribute) for (let i = 0; i < 19; i++) {
			const start = .08 + .029 * i, f = ease$2(p, start, start + .281);
			const x = (i % 3 - 1) * .233, z = .24 * sin$5(i * 12.32), row = Math.floor(i / 3);
			const from = pan(0, x, -1.72 + .049 * (6 - row), z), to = pan(1, x, -1.72 + .049 * row, z);
			const path = (g) => [
				from[0] + g * (to[0] - from[0]),
				from[1] + g * (to[1] - from[1]) + sin$5(PI$5 * g) * (2.21 + .53 * sin$5(i * 31)),
				z + .33 * sin$5(PI$5 * g)
			];
			const pos = path(f);
			coins.add(...pos, .147, .049, .147, .21 * sin$5(f * PI$5) + 4 * PI$5 * f, i, 3 * PI$5 * f);
			const tail = Math.max(0, f - .24);
			if (f > 0 && f < 1) stroke(17, .047 * sin$5(f * PI$5), .89, (x) => world(path(f * (1 - x) + tail * x)), .88);
			flare(world(to), .61, Math.exp(-((p - start - .281) ** 2) * 3151));
		}
	};
}
function reliquary(root, r) {
	const { mesh, batch, fine, start, shade, glow } = sculpt(root, r);
	const mode = r.reliquaryMode;
	const cup = mode === "cup" || mode === "cup-star", star = mode === "cup-star", tribute = mode === "tribute";
	const body = group(root), count = fine ? 64 : 32;
	const shapes = metalwork(mesh, count);
	const { turn, rim } = shapes;
	const sparks = batch(roughBody(0, r.id), "light", fine ? 320 : 100);
	const flecks = batch(roughBody(0, r.seed), "bronze", 150, body);
	const base = turn(body, [
		[0, 0],
		[.86, 0],
		[.89, .07],
		[.83, .13],
		[.73, .14],
		[.68, .22],
		[.36, .34],
		[.24, .42],
		[.15, .62],
		[.1, 1.08],
		[.17, 1.18],
		[.29, 1.27]
	]);
	rim(body, .145, .755, .022, "light");
	rim(body, .33, .41, .054);
	const build = {
		...shapes,
		body,
		base,
		mesh,
		batch,
		flecks,
		glow,
		fine,
		count
	};
	const pose = cup ? goblet(build, star) : balance(build, tribute);
	return (t, wx, wz, kit) => {
		const p = t / r.duration;
		start(t, p);
		sparks.begin();
		pose(p, t, kit);
		shade.add(.08, .046, 0, 3.32, 2.47, 1, -PI$5 / 2);
		if (!cup) for (const d of [-1, 1]) shade.add(2 * d, .04, 0, 2.6, 1.94, 1, -PI$5 / 2);
		const n = Math.min(fine ? 285 : 75, Math.round(185 * r.density));
		for (let i = 0; i < n; i++) {
			const u = (t * (.22 + .087 * cos$4(i)) + i * .618) % 1;
			const a = i * 17.53 + u * (1.14 + sin$5(i)), rad = (cup ? .96 : 1.84) + .4 * sin$5(i * 4.15 + u * 6) + u * .8;
			const w = (.012 + .009 * sin$5(73 * i)) * sin$5(PI$5 * u);
			sparks.add(rad * cos$4(a) + wx * .063 * u, .14 + 4.43 * u, rad * sin$5(a) + wz * .07 * u, w, w * (2.4 + sin$5(i)), w, u, i, a * .15);
		}
	};
}
//#endregion
//#region src/packs/vault/prismGeometry.js
const { sin: S$7, cos: C$7, PI: pi$7 } = Math, tau$11 = 2 * pi$7;
function prismGeometry(lod, detail) {
	const pos = [], param = [], edge = [];
	function vertex(p, type, x, y) {
		pos.push(p[0], p[1], p[2]);
		param.push(type, p[3] ?? 0, p[4] ?? 0);
		edge.push(x, y);
	}
	function tri(a, b, c, type = 0) {
		vertex(a, type, 0, 0);
		vertex(b, type, 1, 0);
		vertex(c, type, 0, 1);
	}
	function quad(a, b, c, d, type = 0) {
		tri(a, b, c, type);
		tri(c, d, a, type);
	}
	const radial = (angle, radius, height, u = 0, v = 0) => [
		radius * C$7(angle),
		height,
		radius * S$7(angle),
		u,
		v
	];
	function circle(N, fn) {
		for (let i = 0; i < N; i++) fn(i * tau$11 / N, (i + 1) * tau$11 / N, i);
	}
	circle(10, (a, b, i) => {
		const y = .18;
		const l = radial(a, .88, y), r = radial(b, .88, y);
		tri([
			0,
			-1.62,
			0
		], l, r);
		const m = radial(a + .1 * pi$7, .64, .82);
		const j = radial(a, .39, 1.22), k = radial(b, .39, 1.22);
		tri(l, r, m);
		tri(l, m, radial(a - .1 * pi$7, .64, .82));
		tri(j, m, k);
		tri(j, radial(a - .1 * pi$7, .64, .82), m);
		tri(j, k, [
			0,
			1.72,
			0
		]);
	});
	function band(y, radius, height, tilt, { type = 1, span = tau$11, start = 0 } = {}) {
		const count = Math.ceil([
			96,
			72,
			48,
			36
		][lod] * span / tau$11);
		const cs = C$7(tilt), sn = S$7(tilt);
		const section = (angle) => {
			const c = C$7(angle), s = S$7(angle);
			const at = (x, offset, row) => {
				const a = y + height * offset;
				return [
					c * x,
					a * cs - x * s * sn,
					a * sn + x * s * cs,
					angle,
					row / 3
				];
			};
			const rim = radius + height * .13;
			return [
				at(radius, -.5, 0),
				at(rim, -.35, 1),
				at(rim, .35, 2),
				at(radius, .5, 3)
			];
		};
		let prev = section(start);
		for (let i = 1; i <= count; i++) {
			const next = section(start + span * i / count);
			for (let j = 0; j < 3; j++) quad(prev[j], next[j], next[j + 1], prev[j + 1], type);
			prev = next;
		}
	}
	band(.22, .965, .16, 0);
	band(.313, .966, .032, 0, { type: 2 });
	band(.123, .966, .032, 0, { type: 2 });
	band(.07, .908, .063, 0);
	circle(10, (a, b, i) => {
		const tall = i % 2 === 0;
		const root = radial(a, .97, .18), peak = radial(a, tall ? 1.13 : 1, tall ? .99 : .67);
		const ridge = radial(a, 1.093, .393), left = radial(a - .131, .968, .34), right = radial(a + .131, .968, .34);
		for (const q of [right, left]) {
			tri(root, ridge, q, 1);
			tri(q, ridge, peak, 1);
		}
		tri(left, right, radial(a, .953, -.15), 1);
		for (let j = 0; j < 4; j++) {
			const A = a + j * .5 * pi$7, B = A + .5 * pi$7, y = peak[1];
			const at = (q) => [
				peak[0] + .069 * C$7(q),
				y,
				peak[2] + .069 * S$7(q)
			];
			tri(at(A), at(B), [
				peak[0],
				y + .13,
				peak[2]
			], 3);
			tri(at(A), at(B), [
				peak[0],
				y - .09,
				peak[2]
			], 3);
		}
		const crest = (s, d) => radial(a + (b - a) * s, .98 + .021 * S$7(pi$7 * s), .335 + .29 * (1 - S$7(pi$7 * s)) + d);
		const N = detail ? 12 : 6;
		for (let j = 0; j < N; j++) quad(crest(j / N, 0), crest(j / N, .036), crest((j + 1) / N, .036), crest((j + 1) / N, 0), 2);
		if (tall) {
			const p = radial(a, .552, -.65);
			for (const sign of [-1, 1]) {
				const bend = radial(a + .13 * sign, .834, -.19);
				tri(root, bend, radial(a, .916, -.22), 1);
				tri(p, bend, radial(a, .916, -.22), 1);
			}
		}
	});
	for (let i = 0; i < 2; i++) {
		const tilt = i ? .94 : -.94, start = i ? pi$7 * .14 : pi$7 * 1.06;
		band(.01, 1.55, .064, tilt, {
			type: 4,
			span: pi$7 * 1.59,
			start
		});
		if (detail) band(.01, 1.62, .023, tilt, {
			type: 4,
			span: pi$7 * 1.47,
			start: start + .12
		});
	}
	const jewel = new T.BufferGeometry();
	jewel.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
	jewel.setAttribute("finish", new T.Float32BufferAttribute(param, 3));
	jewel.setAttribute("edge", new T.Float32BufferAttribute(edge, 2));
	return jewel;
}
//#endregion
//#region src/packs/vault/prismShaders.js
const base = `
    uniform vec3 ink,amethyst,honey;
    uniform vec2 wind;
    uniform float t,life,h,lock,power,flare,openFan,burst,styleId,lod,noiseLevel;
    const float TAU=6.28318530718;
    const vec3 ice=vec3(.21,.89,1.);
    const vec3 gold=vec3(1.,.51,.115);
    ${cloud2d}
    ${polar$1}
    vec3 palette(float i){
      vec3 c=i<.5?vec3(.96,.034,.174):i<1.5?vec3(1.,.284,.036):i<2.5?vec3(1.,.76,.132):
        i<3.5?vec3(.009,.96,.43):i<4.5?vec3(.008,.388,1.):vec3(.391,.042,1.);
      return mix(c,mix(amethyst,honey,.27),.15)+.09*ink;
    }
    vec3 grade(vec3 col){
      if(styleId==1.)return mix(col,vec3(dot(col,vec3(.25,.65,.1))),.29)*.81;
      if(styleId==2.)return col*1.14;
      if(styleId==3.)return floor(col*6.+.34)/6.;
      return col;
    }
  `;
const fan = `
    float unfold(float id){
      float delay=.084*abs(id-2.5);
      return smoothstep(1.86+delay,2.52+delay,t);
    }
    float released(float id){
      float delay=.061*abs(id-2.5);
      float p=sat((t-3.23-delay)/.58);
      return p*p;
    }
    vec3 blade(float id,float f,float x){
      float side=id<3.?-1.:1.;
      float row=abs(id-2.5)-.5;
      float g=unfold(id),fly=released(id);
      float angle=(.91-.525*row)*g+.72*(1.-g)+.034*sin(t*3.+row*2.);
      float bow=sin(3.14159*f);
      float width=(.19+.078*bow)*smoothstep(.0,.11,f)*(1.-pow(f,2.25));
      float dist=.78+(2.98+.27*row)*f*g+6.6*fly;
      float y=.17*row-.14-.51*bow*g+width*x;
      float z=1.-abs(x);
      float bevel=.17*z+.04*smoothstep(.72,.79,abs(x))-.058*smoothstep(.8,1.,abs(x));
      float depth=.38-.35*row+sin(f*3.14)*.23+.46*f*g+1.79*fly;
      vec2 xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*vec2(dist,y);
      return vec3(side*xy.x,h+.22+xy.y,depth+bevel*sin(f*3.14159));
    }
  `;
const tracing = `
    vec3 sky(vec3 d){
      float y=d.y*.5+.5;
      float goldCut=exp(-abs(.56*d.x+d.y+.27)*36.);
      float stripe=exp(-abs(.94*d.z+.41*d.y-.21)*14.);
      float skylight=pow(sat(dot(normalize(vec3(-.64,.74,-.31)),d)),19.);
      return mix(ink*.28,amethyst*.62,y*y)+ice*(stripe*.87+skylight*1.3)+honey*goldCut;
    }
    // Intersect a decagonal bicone analytically. The exit and reflected
    // directions sample a studio light field at three wavelengths.
    vec3 trace(vec3 v,vec3 n){
      vec3 p=q*.978;
      vec3 d=refract(-v,n,.613);
      vec3 color=vec3(0.);
      float amount=.79;
      for(int pass=0;pass<3;pass++){
        if(pass>0&&lod>1.)break;
        float dist=20.;
        vec3 hit=vec3(0.,1.,0.);
        for(int i=0;i<10;i++){
          float a=(float(i)+.5)*.62831853;
          vec3 plane=vec3(cos(a),-.465,sin(a));
          float denominator=dot(plane,d);
          if(denominator>.0001){
            float stepLen=(.755-dot(plane,p))/denominator;
            if(stepLen>.0001&&stepLen<dist){dist=stepLen;hit=plane;}
          }
          plane.y=.477;
          denominator=dot(plane,d);
          if(denominator>.0001){
            float stepLen=(.952-dot(plane,p))/denominator;
            if(stepLen>.0001&&stepLen<dist){dist=stepLen;hit=plane;}
          }
        }
        hit=normalize(hit);
        dist=min(dist,2.1);
        p+=d*dist;
        float caustic=exp(-7.*length(p.xz-.11*polar(p.y*4.+t)));
        vec3 exitRay=reflect(d,hit);
        vec3 split=vec3(sky(exitRay+.054*hit).r,sky(exitRay).g,sky(exitRay-.068*hit).b);
        vec3 refraction=refract(d,-hit,1.61);
        if(dot(refraction,refraction)>.1)split+=sky(refraction)*.51;
        color+=amount*(split+caustic*mix(ice,honey,.51)*power*2.7)*exp(-vec3(.32,.44,.11)*dist);
        amount*=.47;
        p*=.991;
        d=exitRay;
      }
      return color;
    }
`.trim();
function shader(name, order, vertex, fragment, solid = false) {
	return {
		name,
		order,
		vertex: base + vertex,
		fragment: base + fragment,
		solid
	};
}
const crystal = shader("Lapped crystal and filigree", 6, `
    attribute vec3 finish;attribute vec2 edge;
    varying vec3 q,eye,coords;
    varying vec2 bary;
    void main(){
      vec3 p=position;
      if(finish.x>.5){
        float a=finish.x>3.5?-1.31*t+.023*sin(3.*t):-.37*t;
        p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
        p*=1.+(1.-lock)*.17;
        if(finish.x<3.5)p.y+=.67*(1.-lock);
      }
      coords=finish;
      bary=edge;
      q=p;
      vec4 v=modelViewMatrix*vec4(p,1.);
      eye=normalize(-v.xyz)*mat3(modelViewMatrix);
      gl_Position=projectionMatrix*v;
    }
  `, `
    varying vec3 q,eye,coords;
    varying vec2 bary;
    ${tracing}
    void main(){
      vec3 n=normalize(cross(dFdx(q),dFdy(q)));
      vec3 v=normalize(eye);
      if(dot(n,v)<0.)n=-n;
      vec3 refl=reflect(-v,n),L=normalize(vec3(-.58,.81,.39));
      float fres=pow(1.-sat(dot(v,n)),3.);
      float hot=pow(sat(dot(refl,L)),45.);
      float border=min(min(bary.x,bary.y),1.-bary.x-bary.y);
      float rim=1.-smoothstep(.0,max(.001,1.1*fwidth(border)),border);
      vec3 col;
      if(coords.x<.5){
        vec3 interior=trace(v,n);
        float beam=exp(-abs(q.x)*9.)*exp(-q.z*q.z*.8);
        float f=1.-smoothstep(.47,1.47,abs(q.y));
        col=mix(ink*.41+interior*(.39+.61*power),sky(refl),.083+.49*fres);
        col+=mix(ice,amethyst,.61)*(.079+fres*.32+beam*power*f*.51)+honey*(hot+rim*.21);
        vec2 prismUV=vec2(q.x*.74+q.z,q.y)+refl.xy*.57;
        float vein=abs(sin(17.*prismUV.x+11.*prismUV.y+3.*cloud(prismUV*6.+.26*t)));
        float facet=pow(sat(.48+.52*sin(5.*refl.x+2.6*refl.y+1.1*t)),3.);
        col*=.38+.59*facet;
        col+=mix(ice,honey,facet)*pow(1.-vein,13.)*.32*power;
        float aurora=exp(-abs(q.y-.49*q.x+.33+.12*sin(t*4.))*16.);
        col+=mix(amethyst,ice,facet)*aurora*power*.46;
        col+=pow(sat(dot(v,normalize(vec3(.17,-q.y,.61)))),22.)*power*ice*.23;
        if(styleId==3.)col=mix(col,ink,.68*rim);
      }else if(coords.x>2.5&&coords.x<3.5){
        col=ice*(.37+fres+.39*power)+amethyst*.69+hot;
      }else{
        float row=coords.z;
        float groove=abs(fract(coords.y*10.1859)-.5);
        float etch=1.-smoothstep(.018,.074,abs(groove-.32*abs(row-.51)*2.));
        float bar=pow(sat(.5+.5*cos(refl.x*12.+refl.z*7.-t*.71)),7.);
        float bright=pow(sat(refl.y*.5+.5),2.);
        vec3 alloy=mix(gold,honey,.16);
        col=alloy*(.23+.46*sat(dot(n,L))+.52*bright+bar*.36)+vec3(1.,.76,.45)*(hot+fres*.22);
        if(coords.x>1.5)col+=gold*.33;
        if(coords.x<1.5&&row>.29&&row<.71)col*=1.-.77*etch;
      }
      col+=flare*.19*mix(ice,honey,.41);
      gl_FragColor=vec4(grade(col),life);
    }
  `, true);
const blades = shader("Spectral fluted blades", 7, fan + `
    attribute float layer;
    varying vec4 data;
    varying vec3 view;
    void main(){
      float f=uv.x,s=position.y,g=unfold(layer);
      vec3 p=blade(layer,f,s);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      view=mv.xyz;
      data=vec4(f,s,layer,g*(1.-smoothstep(.58,1.,released(layer))));
      gl_Position=projectionMatrix*mv;
    }
  `, `
    varying vec4 data;varying vec3 view;
    void main(){
      float f=data.x,s=data.y,x=abs(s);
      if(data.w<.008)discard;
      vec3 n=normalize(cross(dFdx(view),dFdy(view)));
      vec3 v=normalize(-view);
      vec3 reflection=reflect(-v,n);
      float angle=reflection.y*.78+reflection.x;
      float caustic=pow(abs(sin(angle*3.9-2.1*f+t*.82)),9.);
      float fres=pow(1.-abs(dot(n,v)),2.);
      float edge=smoothstep(.81,.9,x);
      float cut=smoothstep(.51,.68,x)*(1.-smoothstep(.79,.82,x));
      float wave=sin(f*57.+4.*sin(4.2*f-2.4*t)+7.*s);
      float catchLight=pow(sat(.48+.52*wave),7.);
      float spine=exp(-19.*x);
      vec3 dye=palette(data.z);
      float v0=.087+.65*sat(.5+.5*angle)+.59*caustic+.37*catchLight;
      vec3 col=dye*(v0+fres*.54+edge*.43);
      col+=mix(dye,vec3(1.),.37)*(spine*.92+edge*1.07+cut*.53+.21*caustic);
      float guard=abs(f-.16-.057*x);
      float stripe=exp(-182.*guard)+exp(-183.*abs(guard-.031));
      float engraving=exp(-42.*abs(x-.24*abs(sin(f*52.))))*step(f,.52);
      col+=gold*(stripe+engraving*.74);
      gl_FragColor=vec4(grade(col),data.w*life*(.81+.16*x));
    }
  `, true);
const sheets = shader("Dispersed light sheets", 9, fan + `
    attribute float layer;
    varying vec4 line;
    void main(){
      float id=mod(layer,6.),row=floor(layer/6.);
      float f=uv.x,g=unfold(id);
      float width=row<.5?.71:row<1.5?.108:.053;
      float offset=row<.5?0.:row<1.5?.31:-.29;
      vec3 p=blade(id,f,0.);
      vec2 d=(mat3(modelViewMatrix)*(blade(id,f+.003,0.)-p)).xy;
      d/=max(.001,length(d));
      vec4 mv=modelViewMatrix*vec4(p,1.);
      float spread=sin(f*3.14159);
      float size=length(modelViewMatrix[0].xyz);
      float s=position.y;
      mv.xy+=vec2(-d.y,d.x)*(width*s+offset+.054*sin(11.*f+t*4.+id))*size*spread;
      line=vec4(f,s,layer,g*(1.-released(id)));
      gl_Position=projectionMatrix*mv;
    }
  `, `
    varying vec4 line;
    void main(){
      float id=mod(line.z,6.),row=floor(line.z/6.);
      float blend=pow(max(0.,1.-abs(line.y)),2.);
      float fog=cloud(vec2(line.x*8.-t*2.,line.y*3.+t));
      float a=blend*line.w*sin(line.x*3.14159)*(.25+.55*fog);
      vec3 c=palette(id);
      if(row>.5)c=mix(c,vec3(1.),.24)*1.3;
      gl_FragColor=vec4(grade(c),a*life);
    }
  `);
const beam = shader("Light column", 8, `
    attribute float layer;
    varying vec4 beam;
    void main(){
      float f=uv.x,s=position.y;
      float angle=layer*1.963+f*7.-t*4.31;
      float drift=.19*smoothstep(.27,1.,f)+.12*sin(f*3.14159);
      float k=mod(layer,3.);
      float coating=layer<.5?.69:layer<1.5?.135:.031;
      vec3 p=vec3(0.,.081+f*(h-.55)*smoothstep(.38,1.26,t),.0);
      if(layer>1.5)p.xz+=polar(angle)*drift*(.46+.41*k);
      if(layer>6.5){
        float id=layer-7.,side=id<3.?-1.:1.;
        float row=abs(id-2.5)-.5;
        p=vec3(side*(.55+f*.79),h-.29+f*(1.46-row*.43),.42);
        coating=.076;
      }
      vec4 mv=modelViewMatrix*vec4(p,1.);
      mv.x+=s*coating*length(modelViewMatrix[0].xyz);
      gl_Position=projectionMatrix*mv;
      beam=vec4(f,s,layer,coating);
    }
  `, `
    varying vec4 beam;
    void main(){
      float f=beam.x,s=beam.y;
      float gas=cloud(vec2(7.*s+sin(t*3.),f*17.-t*6.));
      float d=abs(s);
      float a=pow(max(0.,1.-d),2.);
      vec3 c=mix(amethyst,ice,.41);
      float amount=smoothstep(.2,1.1,t)*(1.-smoothstep(3.52,4.07,t));
      if(beam.z<.5){a*=.54*gas;}
      else if(beam.z<1.5)c=mix(honey,ice,.42)*2.1;
      else if(beam.z<6.5)c=mix(honey,ice,gas);
      else{c=palette(beam.z-7.);amount=openFan*(1.-smoothstep(3.26,3.55,t));a*=sin(f*3.14159);}
      gl_FragColor=vec4(grade(c),life*a*amount*(.68+gas*.32));
    }
  `);
const aperture = shader("Aperture haze", 10, `
    attribute float layer;
    varying vec3 q;
    void main(){
      vec3 p=vec3(0.,h,-.65);
      vec2 extent=vec2(2.93,2.72);
      if(layer==1.){p=vec3(0.,h-1.42,.51);extent=vec2(1.41);}
      if(layer==2.){p=vec3(0.,h+.22,1.06);extent=vec2(2.56,.087);}
      if(layer==3.){p=vec3(0.,h+1.37,.32);extent=vec2(.78);}
      if(layer==4.){p=vec3(0.,.17,.52);extent=vec2(1.48,.24);}
      if(layer==5.){p=vec3(0.,h,.84);extent=vec2(.97+burst*3.69);}
      vec4 mv=modelViewMatrix*vec4(p,1.);
      mv.xy+=position.xy*extent*length(modelViewMatrix[0].xyz);
      q=vec3(position.xy,layer);
      gl_Position=projectionMatrix*mv;
    }
  `, `
    varying vec3 q;
    void main(){
      float d=length(q.xy),a=atan(q.y,q.x+.00001);
      if(d>1.) discard;
      float v=pow(max(0.,1.-d),2.);
      vec3 col=amethyst;
      if(q.z<.5){
        float shaft=cloud(vec2(cos(a),sin(a))*4.+t*.73);
        col=mix(ice,amethyst,.77)*(.51+shaft*.63);
        v+=exp(-abs(d-.74)*84.)*.36*lock;
        v+=exp(-abs(d-.78)*166.)*.54*lock*pow(abs(sin(a*32.-t)),5.);
      }else if(q.z<1.5){
        col=mix(ice,honey,.56);
        v*=power*(.51+1.13*exp(-d*11.))+flare;
      }else if(q.z<2.5){
        col=honey;
        v*=.28*lock+flare*.65;
      }else if(q.z<3.5){
        col=ice;
        v*=.37+flare;
      }else if(q.z<4.5){
        col=mix(ice,amethyst,.72);
        v*=.84;
      }else{
        col=mix(ice,amethyst,.55);
        v=exp(-abs(d-.91)*31.)*burst*(1.-burst)*2.6+v*flare*.38;
      }
      gl_FragColor=vec4(grade(col),v*life);
    }
  `);
const focus = shader("Focal plane", 4, `
    varying vec2 q;
    void main(){
      q=position.xy;
      vec3 p=vec3(q.x*3.1,.088,q.y*3.1);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `, `
    varying vec2 q;
    void main(){
      float r=length(q),a=atan(q.y,q.x+.00001);
      float d=r*(1.46-.49*lock);
      float ring=exp(-abs(d-.54)*152.)+exp(-abs(d-.48)*166.);
      float writing=pow(abs(sin(a*32.-t)),8.)*exp(-abs(d-.51)*94.);
      float wake=exp(-abs(r-.92*burst)*72.)*(1.-burst);
      float alpha=ring*.68+writing+.41*exp(-r*4.2)+wake;
      gl_FragColor=vec4(grade(mix(amethyst,honey,.57)),alpha*life);
    }
  `);
const dust = shader("Prismatic dust", 11, fan + `
    attribute vec4 particle;
    varying vec4 mist;
    varying vec3 color;
    void main(){
      vec4 v=particle;
      float age=fract(v.x+t*(.16+.26*v.z));
      float a=v.y*TAU+t*.74;
      vec3 p,vel;
      float strength=sin(age*3.14159);
      float size=.003+pow(v.z,3.)*.017;
      float glow=0.;
      color=mix(ice,honey,v.w);
      if(v.w<.33){
        float rad=(.47+2.42*v.x)*(.68+.33*sin(age*3.14159));
        p=vec3(rad*cos(a),age*4.67,rad*sin(a));
        vel=vec3(-sin(a),1.4,cos(a));
        glow=step(.93,v.z);
      }else if(v.w<.71){
        float id=floor(v.y*6.);
        p=blade(id,age,(v.x-.5)*3.1);
        p+=vec3(cos(a),sin(a),v.z)*(.12+.46*v.z);
        vel=p-vec3(0.,h,0.);
        strength*=unfold(id)*(1.-released(id));
        color=palette(id)*1.69;
      }else{
        float impact=v.x>.42?3.9:1.26;
        age=sat((t-impact-.15*v.z)/(1.31+v.z*.24));
        vec3 dir=vec3(cos(a),sin(a),v.z-.56);
        float speed=1.61+v.y*2.9;
        p=vec3(0.,h,0.)+dir*(.66+age*speed);
        p.y+=1.36*age-3.91*age*age;
        vel=dir*speed+vec3(0.,1.36-7.82*age,0.);
        strength=smoothstep(.0,.08,age)*(1.-smoothstep(.2,1.,age));
        size*=1.51;
      }
      p.xz+=wind*.19*age*age+noiseLevel*.096*sin(vec2(v.y,v.z)*57.+t*3.);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec2 d=(mat3(modelViewMatrix)*vel).xy;d/=max(.001,length(d));
      float scale=length(modelViewMatrix[0].xyz);
      mv.xy+=(d*position.x*mix(2.24,1.,glow)+vec2(-d.y,d.x)*position.y)*size*scale*(1.+3.*glow);
      gl_Position=projectionMatrix*mv;
      mist=vec4(position.xy,strength*smoothstep(.0,.21,p.y),glow);
    }
  `, `
    varying vec4 mist;varying vec3 color;
    void main(){
      float d=length(mist.xy);
      if(d>1.)discard;
      float ray=min(abs(mist.x),abs(mist.y));
      float a=mix(exp(-3.2*d*d),exp(-5.*d)+exp(-23.*ray-2.7*d),mist.w);
      gl_FragColor=vec4(grade(color)*1.94,a*mist.z*life);
    }
  `);
//#endregion
//#region src/packs/vault/royalPrism.js
function grid(count, segX = 1, segY = 1) {
	return instancedPlane({
		count,
		segX,
		segY,
		attributes: { layer: [Float32Array.from({ length: count }, (_, i) => i), 1] }
	});
}
function royalPrism(group, r) {
	const { sin: S, cos: C, PI: pi } = Math, tau = 2 * pi;
	const lod = T.MathUtils.clamp(r.lod | 0, 0, 3), detail = lod < 2;
	const mode = {
		natural: 1,
		stylized: 2,
		toon: 3
	}[r.style] || 0;
	const U = (value) => ({ value }), [ink, amethyst, honey] = r.colors.map((c) => new T.Color(c));
	const uniforms = {
		ink: U(ink),
		amethyst: U(amethyst),
		honey: U(honey),
		t: U(0),
		life: U(0),
		h: U(2.45),
		lock: U(0),
		power: U(0),
		flare: U(0),
		openFan: U(0),
		burst: U(0),
		styleId: U(mode),
		lod: U(lod),
		wind: U(new T.Vector2()),
		noiseLevel: U(r.turbulence ?? 1)
	};
	function draw(geometry, { name, vertex, fragment, order, solid }) {
		const material = fxMaterial({
			uniforms,
			side: T.DoubleSide,
			transparent: true,
			forceSinglePass: true,
			depthWrite: solid,
			blending: solid ? T.NormalBlending : T.AdditiveBlending,
			chunks: ["sat", "hash21_a"],
			vertex,
			fragment
		});
		const mesh = new T.Mesh(geometry, material);
		mesh.name = "Royal prism / " + name;
		mesh.renderOrder = order;
		mesh.frustumCulled = false;
		group.add(mesh);
		return mesh;
	}
	const main = draw(prismGeometry(lod, detail), crystal);
	draw(grid(6, [
		40,
		34,
		26,
		18
	][lod], detail ? 16 : 8), blades);
	draw(grid(18, [
		44,
		36,
		22,
		18
	][lod]), sheets);
	draw(grid(13, detail ? 52 : 24), beam);
	draw(grid(6), aperture);
	draw(new T.PlaneGeometry(2, 2), focus);
	const amount = Math.max(54, Math.round((r.density ?? 1) * [
		1250,
		919,
		566,
		324
	][lod]));
	const dust$2 = grid(amount);
	const rng = lcg(r.seed ?? 2733);
	dust$2.setAttribute("particle", new T.InstancedBufferAttribute(Float32Array.from({ length: 4 * amount }, rng), 4));
	draw(dust$2, dust);
	const smooth = T.MathUtils.smoothstep;
	const ground = [
		0,
		.12,
		0
	], bursts = [[1.26, 1.37], [3.9, 2.33]];
	return (time, wx = 0, wz = 0, kit) => {
		const t = time * 5.2 / (r.duration || 5.2);
		const phase = (a, b) => smooth(t, a, b);
		const g = phase(.02, .84), tail = phase(4.21, 5.13), contact = phase(1.16, 1.42), power = contact * (1 - phase(3.88, 4.52));
		const h = 1.16 + 1.24 * g + .109 * S(t * 2.24) + .19 * contact - .66 * tail;
		const flash = (x, d) => Math.exp(-((t - x) ** 2) / (d * d));
		const size = .13 + .87 * g - .76 * tail + .072 * flash(1.37, .19);
		uniforms.wind.value.set(wx, wz);
		uniforms.life.value = phase(.01, .4) * (1 - phase(4.38, 5.19));
		uniforms.t.value = t;
		uniforms.h.value = h;
		uniforms.lock.value = phase(.81, 1.72);
		uniforms.power.value = power;
		uniforms.openFan.value = phase(1.69, 2.4);
		uniforms.burst.value = phase(3.88, 4.98);
		uniforms.flare.value = flash(1.26, .15) + .37 * flash(1.72, .1) + .67 * flash(3.9, .18);
		const { arc, hor, flare, ribbon, seed } = kit;
		const air = phase(.63, 1.26) * (1 - phase(1.98, 2.77));
		const after = phase(3.9, 4.76), source = [
			0,
			h,
			0
		];
		const rise = .107 * air, spread = .19 * S(after * pi);
		if (rise > 1e-4 || spread > 1e-4) for (let i = 0; i < 6; i++) {
			const a = i * tau / 6 + seed * .12 + .51 * t;
			if (rise > 1e-4) ribbon((f) => hor(ground, (1 - f) * 1.36 + .39, a + f * 4.18, f * h), rise, 3.56, t + i);
			if (spread > 1e-4) ribbon((f) => hor(source, .39 + f * 3.91 * after, a + .31 * f, S(f * 4 + i) * after * 1.3), spread, 2.8, t + i);
		}
		for (const [stamp, amount] of bursts) {
			const f = phase(stamp, stamp + .87);
			flare(source, 2.43, flash(stamp, .13));
			arc([
				0,
				.14,
				0
			], .62 + amount * f, 0, tau, {
				width: .126,
				brightness: S(f * pi),
				tilt: pi / 2
			});
		}
		main.position.y = h;
		main.rotation.set(.078 * C(t * 2.3), t * .72 + g * 1.41 + phase(3.4, 4.91) * 1.82, .095 * S(t * 1.89));
		main.scale.setScalar(size);
	};
}
//#endregion
//#region src/packs/vault/geometry.js
const { sin: sin$4, cos: cos$3, abs, PI: PI$4, max: max$6, hypot: hypot$1 } = Math, tau$10 = 2 * PI$4;
function stripSegment(indices, point, end = false) {
	const at = point * 6, left = point * 2;
	indices[at] = left;
	indices[at + 1] = indices[at + 4] = end ? left : left + 1;
	indices[at + 2] = indices[at + 3] = end ? left : left + 2;
	indices[at + 5] = end ? left : left + 3;
}
function geometry(kit, buffers, loop) {
	const { k, sub, lerp, steps } = kit;
	const { capacity, triCap, positions, offset, amount, indices, verts, types, upload } = buffers;
	let points = 0, vertices = 0, firstChanged = capacity, lastChanged = -1;
	function begin() {
		points = vertices = 0;
		firstChanged = capacity;
		lastChanged = -1;
	}
	function finish() {
		upload(points, vertices, firstChanged, lastChanged);
	}
	function stroke(n, width, brightness, sample, taper = 0) {
		if (abs(brightness) < .002 || width <= 1e-5) return;
		if (points + n + 2 >= capacity) throw Error("Vault stroke budget exceeded: " + k);
		let back = sample(0), p = back;
		for (let i = 0; i <= n; i++) {
			const end = i === n, next = end ? p : sample((i + 1) / n), j = points * 6, l = points * 8, s = i / n;
			const scale = width * (1 - taper + taper * 4 * s * (1 - s));
			positions[j] = positions[j + 3] = p[0];
			positions[j + 1] = positions[j + 4] = p[1];
			positions[j + 2] = positions[j + 5] = p[2];
			offset[j] = offset[j + 3] = next[0] - back[0];
			offset[j + 1] = offset[j + 4] = next[1] - back[1];
			offset[j + 2] = offset[j + 5] = next[2] - back[2];
			amount[l] = -1;
			amount[l + 1] = -scale;
			amount[l + 4] = 1;
			amount[l + 5] = scale;
			amount[l + 2] = amount[l + 6] = s;
			amount[l + 3] = amount[l + 7] = brightness;
			if (indices[j + 1] !== points * 2 + (end ? 0 : 1)) {
				stripSegment(indices, points, end);
				if (points < firstChanged) firstChanged = points;
				lastChanged = points;
			}
			points++;
			back = p;
			p = next;
		}
	}
	function vertex(x, y, z, tone) {
		const j = vertices * 3, l = vertices * 2;
		verts[j] = x;
		verts[j + 1] = y;
		verts[j + 2] = z;
		types[l] = tone;
		types[l + 1] = 1;
		vertices++;
	}
	const fits = (count) => vertices + count <= triCap;
	function tri(a, b, c, tone) {
		if (!fits(3)) throw Error("Vault mesh budget exceeded: " + k);
		vertex(a[0], a[1], a[2], tone);
		vertex(b[0], b[1], b[2], tone);
		vertex(c[0], c[1], c[2], tone);
	}
	function tube(a, b, w0, w1, { tone = .7, edges = 5, twist = 0 } = {}) {
		if (w0 + w1 < 2e-4) return;
		if (!fits(edges * 6)) throw Error("Vault mesh budget exceeded: " + k);
		let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
		const d = hypot$1(dx, dy, dz);
		if (d < 1e-4) return;
		dx /= d;
		dy /= d;
		dz /= d;
		const l = hypot$1(dx, dy);
		const vx = l > .001 ? -dy / l : 1, vy = l > .001 ? dx / l : 0;
		const bx = -dz * vy, by = dz * vx, bz = dx * vy - dy * vx;
		let x, y, z;
		function section(angle) {
			const c = cos$3(angle), s = sin$4(angle);
			x = vx * c + bx * s;
			y = vy * c + by * s;
			z = bz * s;
		}
		section(twist);
		for (let i = 0; i < edges; i++) {
			const ax = a[0] + w0 * x, ay = a[1] + w0 * y, az = a[2] + w0 * z;
			vertex(ax, ay, az, tone);
			vertex(b[0] + w1 * x, b[1] + w1 * y, b[2] + w1 * z, tone);
			section(twist + (i + 1) * tau$10 / edges);
			const ex = b[0] + w1 * x, ey = b[1] + w1 * y, ez = b[2] + w1 * z;
			vertex(ex, ey, ez, tone);
			vertex(ex, ey, ez, tone);
			vertex(a[0] + w0 * x, a[1] + w0 * y, a[2] + w0 * z, tone);
			vertex(ax, ay, az, tone);
		}
	}
	const line = (a, b, width = .034, brightness = .83) => stroke(1, width, brightness, (v) => v ? b : a);
	function arc(p, radius, start = 0, length = tau$10, { width = .035, brightness = .8, tilt = 0, taper = 0 } = {}) {
		const cy = cos$3(tilt), cz = sin$4(tilt);
		stroke(max$6(6, Math.ceil(steps * abs(length) / tau$10)), width, brightness, (v) => {
			const a = start + v * length, y = radius * sin$4(a);
			return sub(p, radius * cos$3(a), y * cy, y * cz);
		}, taper);
	}
	function flare(p, radius, brightness = 1) {
		stroke(1, radius, -brightness, (v) => sub(p, 0, (v * 2 - 1) * radius));
	}
	function gem(p, radius, bright = 1) {
		flare(p, radius * 4, .94 * bright);
		solid(sub(p, 0, -radius * 1.34), sub(p, 0, radius * 1.34), .013, .018, radius, bright);
	}
	function solid(a, b, wa, wb, width, tone = .7) {
		const c = lerp(a, b, .44), twist = loop ? kit.t : kit.t * .61;
		tube(a, c, wa, width, {
			tone,
			edges: 6,
			twist
		});
		tube(c, b, width, wb, {
			tone: tone * .94,
			edges: 6,
			twist
		});
	}
	function spike(a, b, w = .14, tone = .76) {
		tube(a, b, w, .001, {
			tone,
			twist: kit.t
		});
		line(a, b, w * .55, .36);
	}
	return {
		begin,
		finish,
		stroke,
		line,
		arc,
		flare,
		gem,
		tube,
		spike,
		solid,
		tri,
		fits
	};
}
//#endregion
//#region src/packs/vault/surfaceShaders.js
const head = `
    uniform vec3 low,gold,shine,spark;
    uniform vec2 force;
    uniform float now,age,strength,periodic,phase,life,noise,mode;
    vec3 tint(float v){return mix(mix(low,gold,smoothstep(.01,.57,v)),shine,smoothstep(.47,1.12,v));}
  `;
function pass(name, order, vertex, fragment, add = false) {
	return {
		name,
		order,
		vertex: head + vertex,
		fragment: head + fragment,
		add
	};
}
const filigree = pass("filigree", 8, `
    attribute vec3 tangent3; attribute vec4 amount; varying vec4 style;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      vec2 dir=(mat3(modelViewMatrix)*tangent3).xy;
      vec2 normal=vec2(-dir.y,dir.x)/max(.00001,length(dir));
      bool flare=amount.w<0.;
      float width=amount.y*(flare?1.:(mode==3.?1.18:mode==2.?1.48:mode==1.?.64:1.));
      mv.xy+=normal*width*length(modelViewMatrix[0].xyz);
      style=amount;
      gl_Position=projectionMatrix*mv;
    }
  `, `
    varying vec4 style;
    void main(){
      float d=abs(style.x),s=style.z,f=style.w;
      float wiggle=.5+.5*sin(s*36.-now*4.+3.*sin(s*16.+now*3.));
      float ripple=.5+.5*sin(s*161.+now*10.)*noise;
      float w=clamp(d+.076*wiggle+.047*ripple,.0,1.);
      float intensity=exp(-5.3*w*w);
      float a=pow(max(0.,1.-d),1.2);
      float v=.58+intensity*.39+.13*wiggle;
      vec3 col=tint(v)*(1.26+intensity*1.63);
      if(mode==0.){col+=shine*exp(-d*39.)*2.14; a*=.75+.23*ripple;}
      if(mode==1.){col=mix(low,col,.48);a*=.64+.32*wiggle;}
      if(mode==2.){a*=.73+.27*cos(d*14.+s*7.);col+=tint(.46)*.51;}
      if(mode==3.){a=step(d,.53);col=mix(gold,shine,step(d,.17));}
      if(f<0.){
        float rad=length(vec2(style.x,2.*s-1.));
        a=pow(max(0.,1.-rad),3.)+.18*exp(-abs(2.*s-1.)*80.-abs(style.x)*3.2);
        col=mix(gold,shine,exp(-8.*rad))*(.47+2.7*exp(-rad*14.));
        if(mode==3.)a=floor(a*4.)*.25;
      }
      a*=abs(f)*life*.88;
      if(a<.002) discard;
      gl_FragColor=vec4(col,min(1.,a));
    }
  `, true);
const relief = pass("relief", 5, `
    attribute vec2 shading; varying vec3 local,view; varying vec2 tone;
    void main(){local=position;vec4 p=modelViewMatrix*vec4(position,1.);view=p.xyz;tone=shading;gl_Position=projectionMatrix*p;}
  `, `
    varying vec3 local,view;varying vec2 tone;
    void main(){
      float a=tone.y*life;
      if(a<.012)discard;
      vec3 n=normalize(cross(dFdx(view),dFdy(view))+vec3(0.,0.,.0000001));
      vec3 v=normalize(-view),l=normalize(vec3(-.53,.81,.65));
      float rim=pow(1.-sat(dot(v,n)),2.);
      float hot=pow(sat(dot(reflect(-l,n),v)),44.);
      if(tone.x<0.){
        float polish=-tone.x;
        vec3 steel=mix(vec3(.09,.134,.18),shine*.48+vec3(.39,.425,.51),polish);
        vec3 reflection=reflect(-v,n);
        float sky=smoothstep(-.31,.53,reflection.y);
        float band=pow(abs(sin(reflection.x*4.+reflection.y*1.6+now*.5)),17.);
        float pattern=sin(local.y*52.+8.*sin(local.x*6.+local.y*4.)+sin(local.x*31.+local.z*5.));
        vec3 col=steel*(.11+sky*.27+polish*.21+polish*band*.5+.019*pattern)+hot*shine+rim*gold*.24;
        col=mix(col,low,.11);
        if(mode==3.)col=floor(col*8.)/8.;
        gl_FragColor=vec4(col,a);
        return;
      }
      vec3 col;
      float broad=pow(sat(dot(normalize(v+l),n)),14.);
      float engrave=smoothstep(.88,.96,sin(local.y*97.+sin(local.x*32.)+9.*local.z));
      // Faceted enamel and relief pick up a moving strip of sky and the
      // light from the actual collision. The back face stays in shadow.
      vec3 r=reflect(-v,n);
      float strip=pow(sat(.5+.5*cos(r.x*5.+r.y*8.+.33*sin(now))),14.);
      float pointLight=exp(-length(local-spark)*1.44)*strength*exp(-abs(age)*5.);
      if(tone.x>1.){
        float glass=pow(sat(.5+.5*sin(r.x*6.-r.y*3.+tone.x*7.+local.y*1.6)),4.);
        col=mix(low*.27,gold,.19+.48*glass+.23*rim);
        col+=shine*(.82*strip+.36*rim+hot+.17*broad)+gold*pointLight;
        if(tone.x>1.8){
          float ridge=sin(14.*local.y+7.*local.x+3.*sin(4.*local.z+now));
          col+=gold*(.18+smoothstep(.82,.99,ridge)*.29)+shine*(.33*rim+.18*strip);
          a*=.54+.29*rim;
        }
      }else{
        float br=.19+.26*dot(n,l)+tone.x*.5+.14*broad;
        if(mode==3.)br=floor(br*3.)/3.;
        col=tint(br)*(.36+.83*tone.x)+shine*(hot*1.8+broad*.2+rim*.27);
        if(mode==0.)col+=gold*(engrave*.05+rim*.16);
        if(mode!=3.){
          float reflection=.11+.69*smoothstep(-.46,.83,r.y)+.41*strip;
          vec3 alloy=mix(low*.28,gold*.59,clamp(tone.x,.0,1.));
          col=mix(col*.5,alloy*reflection,.53)+shine*(.39*strip+.074*broad+.23*rim+.93*hot);
          col+=gold*(.27*rim+.081*engrave+pointLight)+shine*.12*pointLight;
        }
      }
      if(mode==1.)col*=.72+.1*engrave;
      if(mode==2.)col=mix(col,tint(tone.x),.43);
      if(mode==3.)col=mix(col,low*.15,step(.49,rim));
      gl_FragColor=vec4(col*.74,a);
    }
  `);
const shadow = pass("projected shadow", 2, `
      varying float shade;
      void main(){
        float height=max(0.,position.y);
        vec2 p=position.xz+height*vec2(.31,-.23);
        shade=.21*exp(-height*.64);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,.083,p.y,1.);
      }
    `, `
      varying float shade;
      void main(){gl_FragColor=vec4(.001,.002,.006,life*shade);}
    `);
const sparks = pass("sparks", 11, `
    attribute vec4 props;
    varying vec2 coord;varying vec2 light;
    void main(){
      float x=props.x,y=props.y,z=props.z,w=props.w;
      float eventAge=age;float particleAge=fract(x+mix(now*(.16+.29*z),phase*(1.+floor(z*2.)),periodic));
      vec3 p,vel;
      float a=6.283*y+particleAge*(1.9+z)+now*mix(.4,1.,periodic);
      float rad=(.33+1.97*w)*(.7+.43*sin(particleAge*3.14));
      float f=sin(particleAge*3.14159);
      float width=.004+.018*pow(w,3.);
      if(z<.71&&strength>.01){
        particleAge=sat((eventAge-.081*x)/(.74+.47*z));
        a=6.2831853*y;
        vec3 axis=vec3(cos(a),sin(a),z*2.-.56);
        float speed=(.91+2.88*w)*strength;
        p=spark+axis*speed*particleAge+vec3(0.,2.31*particleAge-3.98*particleAge*particleAge,0.);
        vel=axis*speed+vec3(0.,2.31-7.96*particleAge,0.);
        f=smoothstep(.0,.08,particleAge)*(1.-smoothstep(.15,.98,particleAge));
        p.y=max(.092,p.y);width*=1.33;
      }else{
        p=vec3(rad*cos(a),.12+4.71*particleAge,rad*sin(a))+.36*vec3(spark.x,0.,spark.z);f*=.54;
        vel=vec3(-rad*sin(a),1.7,rad*cos(a));
      }
      p.xz+=force*particleAge*particleAge*.13+noise*.048*vec2(sin(now*4.+y*29.),cos(x*79.+now*5.));
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec2 dir=(mat3(modelViewMatrix)*vel).xy;dir/=max(.01,length(dir));
      mv.xy+=(dir*position.y*(mode==3.?1.4:2.2+x*2.5)+vec2(-dir.y,dir.x)*position.x)*width*length(modelViewMatrix[0].xyz)*(mode==3.?2.:1.);
      gl_Position=projectionMatrix*mv;
      coord=position.xy;light=vec2(f,.36+.67*w);
    }
  `, `
    varying vec2 coord;varying vec2 light;
    void main(){
      float d=abs(coord.x)+coord.y*coord.y;
      float a=mode==3.?step(d,.91):exp(-3.2*d);
      gl_FragColor=vec4(tint(light.y)*3.1,light.x*a*life);
    }
  `, true);
const crust = `
      uniform float shadow;
      float stoneNoise(vec3 p){
        vec3 a=floor(p),b=fract(p);
        b=b*b*(3.-2.*b);
        float n=dot(a,vec3(1.,57.,113.));
        return mix(mix(mix(hash(n),hash(n+1.),b.x),mix(hash(n+57.),hash(n+58.),b.x),b.y),
          mix(mix(hash(n+113.),hash(n+114.),b.x),mix(hash(n+170.),hash(n+171.),b.x),b.y),b.z);
      }
    `;
const globe = pass("globe", 5, `
      varying vec3 local,eye,normalV;
      void main(){
        local=position;normalV=normalMatrix*normal;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        eye=-mv.xyz;gl_Position=projectionMatrix*mv;
      }
    `, crust + `
      varying vec3 local,eye,normalV;
      void main(){
        vec3 p=normalize(local),n=normalize(normalV),v=normalize(eye);
        float cloud=stoneNoise(p*3.4)+.48*stoneNoise(p*8.6)+.28*stoneNoise(p*19.4);
        float strata=stoneNoise(p*38.1)+.57*stoneNoise(p*88.3);
        float scar=pow(1.-abs(sin(cloud*13.+p.y*6.)),4.)*strata;
        vec2 rough=vec2(dFdx(strata),dFdy(strata));
        vec3 dent=normalize(n+vec3(rough*(shadow>.5?.76:.17),0.));
        float angle=sat(dot(v,n));
        float edge=pow(1.-angle,3.);
        vec3 L=normalize(vec3(-.92,.36,-.31+.8*(1.-shadow)));
        float light=sat(dot(dent,L));
        float rim=sat(dot(n,normalize(vec3(-.95,.23,-.33))));
        vec3 color;
        if(shadow>.5){
          float ridge=pow(rim,2.4);
          vec3 surface=vec3(.004,.003,.008)+mix(low,gold,.12)*(.03+.19*light)*cloud;
          surface+=low*.21*scar+vec3(.073,.021,.024)*strata*light;
          color=surface+gold*(.18*ridge+edge*(.47+rim))*(.44+cloud*.62);
          color+=shine*pow(1.-angle,8.)*(.25+.64*ridge);
          color+=gold*scar*pow(light,4.)*.52;
        }else{
          float sheen=pow(sat(dot(normalize(v+L),dent)),45.);
          color=mix(low,gold,.17+.36*light+.19*cloud);
          color+=shine*(sheen+.28*edge)+gold*(.06*scar+.38*edge);
        }
        if(mode==3.)color=floor(color*9.)/9.;
        if(mode==1.)color*=.76;
        if(mode==2.)color+=gold*.33*edge;
        gl_FragColor=vec4(color,life);
      }
    `);
const halo = pass("halo", 4, `
      varying vec2 uv0;
      void main(){
        uv0=position.xy;
        vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
        mv.xy+=uv0*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*mv;
      }
    `, crust + `
      varying vec2 uv0;
      void main(){
        vec2 u=uv0;
        float r=length(u),a=atan(u.y,u.x+.00001);
        vec3 q=vec3(u/max(.001,r),now*.43);
        float shape=stoneNoise(q*3.4)+.53*stoneNoise(q*7.77)+.31*stoneNoise(q*19.9);
        float sun=stoneNoise(vec3(u*8.7,now*.44))+.41*stoneNoise(vec3(u*22.,now*.91));
        float radius=.529+.006*shape;
        float d=r-radius;
        float halo=exp(-abs(d)*9.)*pow(max(0.,shape),2.);
        float threads=pow(abs(sin(72.*a+shape*17.+now)),9.)*halo;
        float upper=exp(-abs(d)*68.)+exp(-abs(d-.048*shape)*116.)*.59;
        vec3 c=gold*(halo*.54+threads*.32+upper*.92)+shine*exp(-abs(d)*149.)*1.41;
        c+=mix(low,gold,sun)*(.6+sun)*(1.-smoothstep(-.02,.0,d));
        c+=gold*exp(-abs(u.y+.072)*57.)*exp(-abs(d)*5.)*.46;
        float opacity=(1.-smoothstep(.76,1.,r))*life;
        if(mode==3.)c=floor(c*6.)/6.;
        if(mode==1.)c*=.75;
        gl_FragColor=vec4(c,opacity);
      }
    `, true);
//#endregion
//#region src/packs/vault/response.js
function wake(group, uni) {
	Object.assign(uni, {
		age: { value: -1 },
		strength: { value: 0 },
		radius: { value: 1 },
		grain: { value: 0 }
	});
	const mat = fxMaterial({
		uniforms: uni,
		transparent: true,
		side: T.DoubleSide,
		forceSinglePass: true,
		depthWrite: false,
		fragmentChunks: ["hash21_sin"],
		vertex: `
      varying vec2 ground;
      void main(){
        ground=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,.078,position.y,1.);
      }`,
		fragment: `
      uniform vec3 spark,low,gold,shine;
      uniform float now,phase,age,strength,life,radius,grain;
      varying vec2 ground;
      ${dust$1}
      void main(){
        vec2 p=ground-spark.xz;
        float r=length(p),a=atan(p.y,p.x+.00001);
        float n=dust(p*3.+grain)*.65+dust(p*8.)*.26+dust(p*24.)*.09;
        float z=clamp(age,0.,1.4);
        float wave=(1.-exp(-3.3*z))*radius*1.72;
        float dist=r+.23*(n-.5)+.086*sin(a*7.+grain)+.04*sin(17.*a+z*4.)-wave;
        float far=1.-smoothstep(.21,1.3,z);
        float roll=exp(-abs(dist)*6.)*(.25+.75*n);
        float edge=exp(-abs(dist)*31.)*smoothstep(.23,.72,n);
        float pressure=strength*smoothstep(.0,.038,z)*far;
        float rays=pow(abs(sin(a*19.+grain+3.*n)),6.)*exp(-abs(dist+.33)*2.1);
        float bounce=exp(-r*r*.74)*(.3+.23*sin(now*2.)+.54*n);
        float shade=exp(-dot(ground,ground)*.29)*.64;
        vec3 col=low*.027+gold*bounce*.42;
        col+=pressure*(gold*(1.22*roll+rays)+shine*edge);
        float alpha=shade+.28*bounce+pressure*(roll+edge+rays);
        gl_FragColor=vec4(col,life*min(.92,alpha)*(1.-smoothstep(4.8,6.,length(ground))));
      }`
	});
	const floor = new T.Mesh(new T.PlaneGeometry(12, 12), mat);
	floor.name = "Vault · ground response";
	floor.frustumCulled = false;
	floor.renderOrder = 1;
	group.add(floor);
}
function recoil({ uni, random, sub, hor, polar, flare, stroke, line, tube, each, detail, k }, at, age, rad, type) {
	const cut = type === "cut", heavy = type === "quake" || type === "blast";
	const water = type === "splash" || type === "wave";
	const power = heavy ? 1.26 : water ? .91 : cut ? .83 : .68;
	uni.spark.value.set(...at);
	uni.age.value = age;
	uni.strength.value = power;
	uni.radius.value = rad;
	if (age < 0 || age > 1.5) return;
	const { min, max, sin, cos, exp, PI } = Math;
	const ramp = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
	const hit = exp(-age * 6.4), spread = 1 - exp(-age * 4.31), fade = 1 - ramp(age, .14, 1.13);
	const phi = (random(83) - .5) * .81;
	flare(at, rad * (1.32 + spread) * power, 1.75 * hit);
	for (const s of [-1, 1]) {
		const a = phi + (s < 0 ? PI : 0);
		stroke(9, .16 * hit, 1.16, (f) => polar(at, rad * f * (.4 + 1.23 * spread), a), .93);
	}
	if (!fade) return;
	each(detail ? 31 : 15, (a, i) => {
		const lane = random(i * 3), roll = random(i + 113);
		const duration = .39 + roll * .71;
		const f = min(1, max(0, (age - .096 * lane) / duration));
		if (!f || f === 1) return;
		const angle = cut ? phi + PI * (i % 2) + .84 * (lane - .5) : a + .32 * lane;
		const distance = rad * (.59 + 1.41 * lane) * power;
		const lift = .18 + roll * roll * (water ? 2.16 : heavy ? 1.94 : .87);
		const path = (x) => {
			const r = distance * x;
			const p = cut ? polar(at, r, angle, .91 * x * (roll - .5)) : hor(at, r, angle + .13 * x);
			p[1] = max(.085, p[1] + 4 * x * (1 - x) * lift - at[1] * x * x);
			return p;
		};
		const p = path(f);
		line(path(max(0, f - .06)), p, .025 + roll * .04, fade * (1 - f) * 1.48);
		if (i % 3 === 0) flare(p, .24 * (1 - f), .82);
		if (heavy || water) {
			const size = (.021 + lane * .067) * (1 - ramp(f, .7, 1));
			tube(p, sub(p, size * cos(f * 21), size * (.84 + sin(f * 27)), size), size, size * .37, {
				tone: water ? 1.45 : .34,
				edges: 5,
				twist: f * 17
			});
		}
	});
	for (let i = 0; i < 5; i++) {
		const a = 1.257 * i + phi, offset = random(i + 79), amp = rad * spread;
		stroke(22, (.13 + .14 * offset) * fade, .87 * fade, (x) => {
			const f = a + x * (.62 + offset * .71);
			const r = amp * (1 + .18 * offset + .053 * sin(13 * f + k + .8 * age));
			return cut ? polar(at, r, f, .43 * sin(f * 2)) : hor(at, r, f, .28 * sin(3 * f) * spread + .24 * fade);
		}, .97);
	}
}
//#endregion
//#region src/packs/vault/surfaces.js
const orbitalSet = /* @__PURE__ */ new Set([
	34,
	70,
	71,
	72,
	75,
	78,
	97
]);
function surfaces(group, r) {
	const { sin: S, min, max } = Math, tau = 2 * Math.PI;
	const k = r.variant ?? 0, film = r.style === "cinematic", ink = r.style === "toon", paint = r.style === "stylized", real = r.style === "natural";
	const lod = max(0, min(3, r.lod | 0)), steps = [
		52,
		38,
		26,
		18
	][lod], detail = lod < 2;
	const density = r.density ?? 1, U = (x) => ({ value: x });
	const [base, mid, tip] = r.colors.map((c) => new T.Color(c));
	const uni = {
		low: U(base),
		gold: U(mid),
		shine: U(tip),
		now: U(0),
		periodic: U(r.loop ? 1 : 0),
		phase: U(0),
		life: U(1),
		spark: U(new T.Vector3()),
		force: U(new T.Vector2()),
		noise: U(r.turbulence ?? 1),
		mode: U(ink ? 3 : paint ? 2 : real ? 1 : 0)
	};
	const lunar = k === 72, orbital = orbitalSet.has(k);
	if (orbital) uni.shadow = U(lunar ? 1 : 0);
	wake(group, uni);
	function draw(geometry, { name, order, vertex, fragment, add }) {
		const material = fxMaterial({
			uniforms: uni,
			transparent: true,
			side: T.DoubleSide,
			forceSinglePass: true,
			depthWrite: order === 5,
			blending: add ? T.AdditiveBlending : T.NormalBlending,
			chunks: ["sat", "hash11_vault"],
			vertex,
			fragment
		});
		const mesh = new T.Mesh(geometry, material);
		mesh.name = "Vault · " + name;
		mesh.renderOrder = order;
		mesh.frustumCulled = false;
		group.add(mesh);
		return mesh;
	}
	const lines = new T.BufferGeometry(), stone = new T.BufferGeometry();
	const capacity = [
		8704,
		7168,
		6144,
		5632
	][lod];
	const triCap = (k === 48 ? [
		65536,
		51072,
		26880,
		20736
	] : [
		45312,
		38912,
		26368,
		23808
	])[lod];
	const positions = new Float32Array(capacity * 6), offset = new Float32Array(capacity * 6), amount = new Float32Array(capacity * 8), indices = new Uint16Array(capacity * 6);
	const verts = new Float32Array(triCap * 3), types = new Float32Array(triCap * 2);
	function dyn(g, key, arr, n) {
		g.setAttribute(key, new T.BufferAttribute(arr, n).setUsage(T.DynamicDrawUsage));
	}
	dyn(lines, "position", positions, 3);
	dyn(lines, "tangent3", offset, 3);
	dyn(lines, "amount", amount, 4);
	dyn(stone, "position", verts, 3);
	dyn(stone, "shading", types, 2);
	for (let i = 0; i < capacity; i++) stripSegment(indices, i);
	lines.setIndex(new T.BufferAttribute(indices, 1).setUsage(T.DynamicDrawUsage));
	const rays = draw(lines, filigree);
	const relics = draw(stone, relief);
	if (detail) draw(stone, shadow);
	const n = Math.max(42, Math.round((film ? 418 : ink ? 117 : 243) * density));
	const rng = lcg(r.seed ?? 2701);
	draw(instancedPlane({
		count: n,
		attributes: { props: [Float32Array.from({ length: 4 * n }, rng), 4] }
	}), sparks);
	let orb, corona;
	if (orbital) {
		orb = draw(new T.SphereGeometry(1, [
			80,
			56,
			40,
			28
		][lod], [
			48,
			36,
			26,
			18
		][lod]), globe);
		if (lunar) corona = draw(new T.PlaneGeometry(2, 2), halo);
	}
	function globe$1(p, R) {
		orb.position.set(...p);
		orb.scale.setScalar(R);
		orb.rotation.y = r.loop ? tau * uni.phase.value : uni.now.value * .26;
		orb.rotation.z = .21 * S(uni.now.value);
	}
	const strokes = Object.values(lines.attributes), triangles = Object.values(stone.attributes);
	function upload(points, vertices, firstChanged, lastChanged) {
		lines.setDrawRange(0, points * 6);
		stone.setDrawRange(0, vertices);
		if (lastChanged >= firstChanged) {
			const start = firstChanged * 6, end = (lastChanged + 1) * 6;
			const pending = lines.index.updateRanges[0];
			if (pending) {
				const stop = max(end, pending.start + pending.count);
				pending.start = min(start, pending.start);
				pending.count = stop - pending.start;
			} else lines.index.addUpdateRange(start, end - start);
			lines.index.needsUpdate = true;
		}
		refresh(strokes, points * 2);
		refresh(triangles, vertices);
		rays.visible = points > 0;
		relics.visible = vertices > 0;
	}
	return {
		uni,
		steps,
		detail,
		globe: globe$1,
		corona,
		capacity,
		triCap,
		lines,
		stone,
		positions,
		offset,
		amount,
		indices,
		verts,
		types,
		upload
	};
}
function refresh(attributes, count) {
	if (count === 0) return;
	for (const attr of attributes) {
		const range = attr.updateRanges[0];
		if (range) range.count = count * attr.itemSize;
		else attr.addUpdateRange(0, count * attr.itemSize);
		attr.needsUpdate = true;
	}
}
//#endregion
//#region src/packs/vault/ornaments.js
function ornaments({ sub, lerp, polar, hor, line, arc, stroke, flare, gem, tube, spike, rail, plate, hoop, leaf, crystal, ribbon, each, sides, random, detail, steps }) {
	const { sin: S, cos: C, PI: pi, min, max } = Math, tau = 2 * pi;
	function seal(p, R, a = 0, tilt = 0) {
		if (R < .012) return;
		const at = (r, q, d = 0) => sub(p, r * C(q), r * S(q) * C(tilt) - d * S(tilt), r * S(q) * S(tilt) + d * C(tilt));
		hoop(p, R, .047 * R, {
			start: a,
			length: tau,
			tilt,
			tone: .47
		});
		arc(p, R * .797, a, tau, {
			width: .023,
			brightness: .82,
			tilt
		});
		each(R < .55 ? 6 : 12, (q, i) => {
			const x = q + a;
			const inner = at(.85 * R, x);
			line(inner, at(.98 * R, x), .026, .87);
			line(inner, at(.91 * R, x + .083), .014, .82);
			if (i % 2 === 0) {
				line(at(R * .765, x), at(R * .765, x + tau / 3), .016, .63);
				gem(at(.939 * R, x, .071 * R), R * .049, .84);
				if (R > .62) arc(p, 1.08 * R, x - .36, .72, {
					width: .046,
					brightness: .82,
					tilt,
					taper: .91
				});
			}
			if (detail && R > .65) for (let j = 1; j <= 4; j++) line(at(.89 * R, x + j * .104), at((.956 - .04 * (j % 2)) * R, x + j * .104), .016, .7);
		});
		flare(p, R * .97, .32);
	}
	function gear(p, R, a, n = 16) {
		if (R < .02) return;
		hoop(p, R * .795, R * .083, {
			start: 0,
			length: tau,
			tilt: 0,
			tone: .47
		});
		hoop(p, R * .578, R * .033, {
			start: 0,
			length: tau,
			tilt: 0,
			tone: .71
		});
		const face = sub(p, 0, 0, .096 * R);
		arc(face, R * .759, 0, tau, {
			width: .026,
			brightness: .77
		});
		each(n, (z, i) => {
			const f = z + a;
			tube(polar(p, R * .801, f), polar(p, R * .986, f), R * 1.72 / n, R * 1.17 / n, {
				tone: .51,
				edges: 5,
				twist: pi * .21
			});
			if (i % 2 === 0) {
				rail((x) => polar(p, R * (.14 + .62 * x), f + .37 * S(pi * x)), .037 * R, .58, 9, 4);
				line(polar(face, .63 * R, f), polar(face, .829 * R, f), .029, .83);
				gem(polar(face, R * .68, f), .04 * R);
			}
		});
		tube(sub(p, 0, 0, -.17), sub(p, 0, 0, .19), .25 * R, .19 * R, {
			tone: .42,
			edges: 12
		});
		crystal(sub(p, 0, 0, .19), R * .174, a, 1.06, 8);
	}
	function chain(a, b, bend = .44, s = .125, time = 0, n = 22) {
		const at = (v) => sub(lerp(a, b, v), 0, -S(v * pi) * bend, .18 * S(v * pi * 2 + time) * S(pi * v));
		stroke(n, .13, .14, at);
		for (let i = 0; i < n; i++) {
			const p = at(i / n), d = at((i + 1) / n), z = lerp(p, d, .5);
			const angle = Math.atan2(d[1] - p[1], d[0] - p[0]);
			const path = (f) => {
				const w = s * S(f * tau) * (i % 2 ? .42 : .74), v = C(tau * f);
				return sub(polar(lerp(p, d, .5 + .51 * v), s * .35 * v, angle), -S(angle) * w, C(angle) * w, s * S(f * tau) * (i % 2 ? .88 : .21));
			};
			rail(path, s * .204, .59, detail ? 10 : 7, 4);
			if (detail) stroke(8, s * .159, .79, (f) => sub(path(f), 0, 0, s * .18));
			if (i % 5 === 0) flare(z, .19, .49);
		}
	}
	function bolt(a, b, w = .06, time = 0) {
		if (w < .001) return;
		const path = (f) => {
			const s = S(f * pi);
			return sub(lerp(a, b, f), s * (.22 * S(f * 37 + time * 11) + .089 * S(f * 138 - time * 17)), s * .14 * C(f * 67 - time * 13), s * .17 * S(f * 57 + time * 6));
		};
		stroke(47, w * 3.14, .32, path, .69);
		stroke(47, w, 1.18, path, .47);
		for (let i = 0; i < 5; i++) {
			const f = .15 + .128 * i;
			stroke(10, .47 * w, .63, (x) => sub(path(f + x * .21), x * (random(i + 44) - .5) * 1.37, .11 * S(x * 7) * x, .43 * x), .94);
		}
		flare(b, 6 * w);
	}
	function eye(p, R, g, t = 0) {
		const c = sub(p, .26 * R * g * S(t * 2), 0, .23);
		sides((i) => {
			const at = (f) => sub(p, (f - .5) * R * 2, i * R * .55 * g * S(pi * f), .14 * S(pi * f));
			rail(at, R * .044, .62, steps);
			stroke(steps, R * .051, .94, (f) => sub(at(f), 0, 0, .05), .78);
			each(11, (_, j, f) => {
				if (j > 0) leaf(at(f), sub(at(f), (f - .5) * .51, i * R * (.15 + .19 * S(f * pi)), .08), .049 * R, {
					bend: i * .079,
					roll: .32,
					tone: .71
				});
			});
		});
		hoop(c, .405 * R * g, .051 * R * g, {
			start: 0,
			length: tau,
			tilt: 0,
			tone: .84
		});
		each(24, (a, i) => line(polar(c, .19 * R * g, a), polar(c, (.31 + .079 * random(i)) * R * g, a + .19), .039, .92));
		crystal(c, R * .187 * g, t * .25, 1.56);
		flare(sub(c, 0, 0, .21), .81 * R * g, .98);
	}
	function crown(p, R, g, t = 0) {
		if (R < .02) return;
		for (const y of [
			-.16,
			0,
			.13
		]) hoop(sub(p, 0, R * y), R, R * (y === 0 ? .12 : .049), {
			start: 0,
			length: tau,
			tilt: pi / 2,
			tone: .67
		});
		each(10, (a, i) => {
			const v = a + .34 * t, z = hor(p, R, v), H = (.56 + .64 * g) * (i % 2 ? .61 : 1) * R;
			const tip = hor(p, R * (1.55 - .61 * g), v, H);
			leaf(z, tip, R * .23, {
				bend: .061 * R,
				roll: -v + pi / 2,
				tone: .86
			});
			crystal(tip, R * .079, 0, 1.24);
			rail((f) => hor(p, R * (1 + .14 * S(pi * f)), v + tau / 10 * f, .23 * R + .18 * R * C(tau * f)), R * .042, .57, 9);
			gem(hor(p, 1.14 * R, v, .046 * R), R * .089);
		});
	}
	function hammer(p, a, R = 1) {
		const at = (x, y) => sub(p, R * (x * C(a) - y * S(a)), R * (x * S(a) + y * C(a)));
		tube(at(0, -1.82), p, .078 * R, .126 * R, {
			tone: .29,
			edges: 9
		});
		for (let j = 0; j < 8; j++) tube(at(0, -1.72 + j * .16), at(0, -1.67 + j * .16), .123 * R, .12 * R, {
			tone: .76,
			edges: 9
		});
		plate(p, .73 * R, .343 * R, a, .26);
		sides((i) => {
			plate(at(.65 * i, 0), .132 * R, .41 * R, a, .72);
			plate(at(.41 * i, 0), .039 * R, .371 * R, a, .78);
		});
		crystal(sub(p, 0, 0, .33 * R), .183 * R, a);
	}
	function timepiece(c, R, a) {
		gear(c, R, a * .5, 24);
		hoop(c, .996 * R, .031 * R);
		const dial = sub(c, 0, 0, .17);
		each(60, (z, i) => {
			const major = i % 5 === 0;
			line(polar(dial, R * .95, z), polar(dial, R * (major ? .793 : .91), z), major ? .046 : .018, major ? 1.12 : .59);
			if (major) gem(polar(dial, R * .745, z), .034 * R);
		});
		for (const [angle, d] of [[-2 * a, .77], [-a, .52]]) leaf(dial, polar(dial, R * d, angle), .062 * R, {
			bend: 0,
			roll: .13,
			tone: .88
		});
		flare(dial, R * .79, .42);
	}
	function curtain(left, bottom, height, width, phase) {
		const at = (f, g) => [
			left + f * width + .13 * f * S(phase + g * 7),
			bottom + height * g - .36 * f * f,
			.46 * f * C(f * 8 + phase + g * 4)
		];
		for (let i = 0; i < 13; i++) {
			const f = i / 12;
			stroke(23, .026, i % 3 ? .64 : 1, (g) => at(f, g), .22);
			if (i !== 12) ribbon((g) => at(f + .04, g), .1, 1.62, phase + f * 2, .48, 18);
		}
	}
	return {
		seal,
		gear,
		chain,
		bolt,
		eye,
		crown,
		hammer,
		timepiece,
		curtain
	};
}
//#endregion
//#region src/packs/vault/sweeps.js
const { sin: sin$3, cos: cos$2, PI: PI$3, max: max$5, min: min$4, hypot } = Math, tau$9 = 2 * PI$3;
const Z = [
	0,
	0,
	1
];
const Y = [
	0,
	1,
	0
];
const bankAxis = [
	.03,
	0,
	1
];
function cross(a, b, out = []) {
	out[0] = a[1] * b[2] - a[2] * b[1];
	out[1] = a[2] * b[0] - a[0] * b[2];
	out[2] = a[0] * b[1] - a[1] * b[0];
	return out;
}
function normalize(v) {
	const n = hypot(v[0], v[1], v[2]) || 1;
	v[0] /= n;
	v[1] /= n;
	v[2] /= n;
	return v;
}
function direction(a, b, out = []) {
	out[0] = b[0] - a[0];
	out[1] = b[1] - a[1];
	out[2] = b[2] - a[2];
	return normalize(out);
}
function profile(edges) {
	return Array.from({ length: edges }, (_, j) => {
		const a = tau$9 * j / edges;
		return {
			cosine: cos$2(a),
			sine: sin$3(a)
		};
	});
}
const square = profile(4);
const hexagon = profile(6);
function sweeps({ line, stroke, sub, lerp, detail, steps }, quad) {
	const move = (p, v, d) => sub(p, d * v[0], d * v[1], d * v[2]);
	const rows = [[], []], side = [], normal = [], tangent = [];
	function rail(path, width, tone = .62, n = detail ? 22 : 13, edges = detail ? 6 : 4, axis = Z) {
		if (width <= 2e-4) return;
		const shape = edges === 4 ? square : edges === 6 ? hexagon : profile(edges);
		let back = path(0), p = back;
		for (let i = 0; i <= n; i++) {
			const front = i === n ? p : path((i + 1) / n);
			direction(back, front, tangent);
			cross(tangent, axis, side);
			if (hypot(side[0], side[1], side[2]) < 1e-5) cross(tangent, Y, side);
			normalize(side);
			axis = normalize(cross(side, tangent, normal));
			const section = rows[i % 2], prev = rows[1 - i % 2];
			for (let j = 0; j < edges; j++) {
				const point = section[j] ??= [], x = width * shape[j].cosine, y = width * shape[j].sine;
				point[0] = p[0] + x * side[0] + y * axis[0];
				point[1] = p[1] + x * side[1] + y * axis[1];
				point[2] = p[2] + x * side[2] + y * axis[2];
			}
			if (i) for (let j = 0; j < edges; j++) {
				const l = (j + 1) % edges;
				quad(prev[j], prev[l], section[l], section[j], tone);
			}
			back = p;
			p = front;
		}
	}
	function hoop(p, R, width, { start = 0, length = tau$9, tilt = 0, tone = .65 } = {}) {
		if (R < .002 || Math.abs(length) < .002) return;
		const cy = cos$2(tilt), cz = sin$3(tilt);
		const path = (f) => {
			const a = start + length * f, y = R * sin$3(a);
			return sub(p, R * cos$2(a), y * cy, y * cz);
		};
		rail(path, width, tone, max$5(5, Math.ceil(steps * Math.abs(length) / tau$9)), detail ? 6 : 4, [
			0,
			-cz,
			cy
		]);
		stroke(steps, .33 * width, .68, (f) => sub(path(f), 0, -width * cz, width * cy));
	}
	function leaf(a, b, width, { bend = 0, roll = 0, tone = .69, vein = true } = {}) {
		if (width < 5e-4) return;
		const v = direction(a, b);
		let l = normalize(cross(v, Math.abs(v[2]) > .94 ? Y : Z));
		const up = cross(l, v), n = move(l, l, cos$2(roll) - 1);
		l = move(n, up, sin$3(roll));
		const z = cross(l, v);
		let prev;
		const samples = detail ? 10 : 6;
		for (let i = 0; i <= samples; i++) {
			const f = i / samples, g = sin$3(PI$3 * f), w = width * g * (.63 + .67 * f);
			const p = move(lerp(a, b, f), l, bend * g);
			const edge = move(p, z, -w * .23);
			const row = [
				move(edge, l, -w),
				move(p, z, w * .45),
				move(edge, l, w)
			];
			if (prev) {
				quad(prev[0], row[0], row[1], prev[1], tone * .74);
				quad(prev[1], row[1], row[2], prev[2], tone);
				quad(prev[0], prev[2], row[2], row[0], tone * .46);
				if (vein) line(prev[1], row[1], min$4(.024, width * .23), .83);
			}
			prev = row;
		}
	}
	function ribbon(path, width, twist, phase, light = .8, n = steps) {
		if (width <= 1e-4 || light <= .001) return;
		let prev, back = path(0), p = back;
		const bank = (f) => phase + twist * f + .17 * sin$3(8 * f + phase);
		for (let i = 0; i <= n; i++) {
			const f = i / n, front = i === n ? p : path((i + 1) / n);
			direction(back, front, tangent);
			const v = normalize(cross(tangent, bankAxis, side));
			const z = cross(v, tangent, normal), ang = bank(f);
			const w = width * Math.sqrt(max$5(0, 4 * f * (1 - f))) * (.92 + .079 * sin$3(f * 19 + phase));
			const edge = move(move([
				0,
				0,
				0
			], v, w * cos$2(ang)), z, w * sin$3(ang));
			const row = [
				move(p, edge, -1),
				move(p, z, w * .38),
				move(p, edge, 1)
			];
			if (prev) {
				quad(prev[0], prev[1], row[1], row[0], 1.86);
				quad(prev[1], prev[2], row[2], row[1], 2.08);
				line(row[2], prev[2], min$4(.047, width * .28), light);
				line(row[0], prev[0], min$4(.028, width * .15), light * .61);
			}
			prev = row;
			back = p;
			p = front;
		}
		stroke(n, width * .43, light * .65, path, .94);
	}
	return {
		rail,
		hoop,
		leaf,
		ribbon
	};
}
//#endregion
//#region src/packs/vault/forge.js
const { sin: sin$2, cos: cos$1, PI: PI$2, max: max$4, min: min$3 } = Math, tau$8 = 2 * PI$2;
function forge(kit) {
	const { tri, line, tube, gem, flare, stroke, sub, lerp, polar, hor, each, detail, random } = kit;
	const quad = (first, second, third, fourth, metal) => {
		tri(first, second, third, metal);
		tri(first, third, fourth, metal);
	};
	function plate(p, w, h, a = 0, tone = .48, depth = min$3(.32, h * .67)) {
		if (min$3(w, h, depth) < .001) return;
		const cs = cos$1(a), sn = sin$2(a);
		const point = (x, y, z) => sub(p, x * cs - y * sn, x * sn + y * cs, z);
		const ring = (x, y, z) => {
			const d = min$3(x, y) * .29;
			return [
				point(-x + d, -y, z),
				point(x - d, -y, z),
				point(x, -y + d, z),
				point(x, y - d, z),
				point(x - d, y, z),
				point(-x + d, y, z),
				point(-x, y - d, z),
				point(-x, -y + d, z)
			];
		};
		const edge = min$3(.08, w * .18, h * .26);
		const rim = ring(w, h, depth * .69), rear = ring(w, h, -depth), face = ring(w - edge, h - edge, depth);
		const frontCenter = point(0, 0, depth + .009), backCenter = point(0, 0, -depth);
		for (let i = 0; i < 8; i++) {
			const j = (i + 1) % 8;
			quad(rear[i], rear[j], rim[j], rim[i], tone * .72);
			quad(rim[i], rim[j], face[j], face[i], .82);
			tri(face[i], face[j], frontCenter, tone);
			tri(rear[j], rear[i], backCenter, tone * .55);
		}
		if (w > .23 && h > .052) for (const sign of [-1, 1]) {
			const y = sign * (h - edge) * .74;
			line(point(-w * .8, y, depth + .012), point(w * .8, y, depth + .012), min$3(.022, .11 * h), .7);
		}
	}
	function crystal(p, R, angle = 0, aspect = 1, facets = 6) {
		if (R < .002) return;
		const tip = polar(p, R * 1.25 * aspect, angle + PI$2 / 2), base = polar(p, -R * aspect, angle + PI$2 / 2);
		const rim = (a) => polar(p, .71 * R * cos$1(a), angle, .71 * R * sin$2(a));
		each(facets, (a, i) => {
			const x = rim(a), y = rim(a + tau$8 / facets);
			tri(x, y, tip, 1.22 + .33 * random(i));
			tri(y, x, base, 1.08 + .31 * random(i + 1));
			if (i % 2 === 0) line(x, tip, min$3(.035, .12 * R), .72);
		});
		flare(tip, .56 * R, .84);
	}
	function bloom(p, R, rot, n = 9, unfold = 1) {
		each(n, (a, i) => {
			const reach = R * (.83 + .24 * random(i)), curl = .59 + .59 * random(i + 33);
			const point = (f, x) => {
				const v = a + rot + .53 * curl * f + 1.79 * x * unfold * sin$2(PI$2 * f * .81) / n;
				const rise = .57 * cos$1(a * 3 + rot) * f + f * (1 - unfold) + .39 * sin$2(PI$2 * f) + .17 * x * x * f - .18 * f ** 4;
				return polar(p, reach * f * (1 - .19 * x * x), v, R * rise);
			};
			const m = detail ? 13 : 7;
			const row = (f) => [
				point(f, -1),
				point(f, -.5),
				point(f, 0),
				point(f, .5),
				point(f, 1)
			];
			let prev = row(0);
			for (let j = 0; j < m; j++) {
				const f = j / m, next = row((j + 1) / m);
				for (let l = 0; l < 4; l++) {
					const x = l * .5 - 1, tone = .41 + .28 * (1 - x * x) + .27 * f;
					quad(prev[l], next[l], next[l + 1], prev[l + 1], tone);
				}
				line(prev[0], next[0], .027 * R, .87);
				line(prev[4], next[4], .021 * R, .63);
				line(prev[2], next[2], .019 * R, .84);
				prev = next;
			}
			flare(prev[2], .19 * R, .71);
		});
		gem(sub(p, 0, 0, .24 * R), .19 * R);
	}
	function feather(root, tip, width, bend, side, phase) {
		if (width < .001) return;
		const spine = (f) => {
			const g = sin$2(PI$2 * f);
			return sub(lerp(root, tip, f), -side * bend * g * .26, -bend * g, .29 * g + .08 * g * sin$2(phase + f * 7));
		};
		const edge = (f, i, p) => {
			const w = width * Math.pow(max$4(0, sin$2(PI$2 * f)), .64) * (.8 + .24 * f);
			return sub(p, -side * i * w * .32, i * w, -w * (.41 + .34 * i));
		};
		const n = detail ? 20 : 9;
		const spinePoints = [], left = [], right = [];
		for (let i = 0; i <= n; i++) {
			const f = i / n, p = spine(f);
			spinePoints.push(p);
			left.push(edge(f, -1, p));
			right.push(edge(f, 1, p));
			if (!i) continue;
			const prev = i - 1;
			quad(spinePoints[prev], left[prev], left[i], p, .79);
			quad(spinePoints[prev], right[prev], right[i], p, .47);
			if (detail && prev > 1 && prev < n - 2) {
				const barb = spine(prev / n - .074);
				line(barb, left[i], .011, .51);
				line(barb, right[i], .011, .51);
			}
		}
		stroke(n, width * .16, .98, (f) => spinePoints[Math.round(f * n)], .77);
		stroke(n, width * .21, .92, (f) => right[Math.round(f * n)], .81);
	}
	function column(p, r, h, turn = 0) {
		if (h < .02) return;
		const at = (y) => sub(p, 0, y * h);
		tube(p, at(1), r, r * .83, {
			tone: .32,
			edges: 10,
			twist: turn
		});
		for (const f of [
			.06,
			.19,
			.84,
			.97
		]) tube(at(f - .026), at(f + .026), r * 1.26, r * 1.26, {
			tone: .78,
			edges: 10,
			twist: turn
		});
		each(5, (a) => line(hor(at(.1), r, a + turn), hor(at(.91), r * .87, a + turn), r * .09, .62));
		crystal(at(1.02), r * .87, 0, 1.48);
	}
	return {
		...sweeps(kit, quad),
		plate,
		crystal,
		bloom,
		column,
		quad,
		feather
	};
}
//#endregion
//#region src/packs/vault/props.js
const { sin: S$6, cos: C$6, PI: pi$6 } = Math, tau$7 = 2 * pi$6;
function props(kit) {
	Object.assign(kit, forge(kit));
	Object.assign(kit, ornaments(kit));
	const { k, sub, polar, each, sides, detail, arc, flare, gem, tube, spike, tri, fits, line, plate, hoop, leaf } = kit;
	const ring = (p, R, a = 0) => {
		arc(p, R, 0, tau$7, {
			width: .11,
			brightness: .41,
			tilt: pi$6 / 2
		});
		arc(p, R * .88, a, 5.1, {
			width: .035,
			brightness: .9,
			tilt: pi$6 / 2
		});
		if (R > .2) hoop(p, .973 * R, .026 * R, {
			start: 0,
			length: tau$7,
			tilt: pi$6 / 2
		});
	};
	function sword(p, a, R = 1) {
		const { t } = kit;
		const sign = k % 3, tw = .25 * S$6(t * 1.77 + k), cs = C$6(a), sn = S$6(a), ct = C$6(tw), st = S$6(tw);
		const loc = (x, y, z = 0) => {
			const dx = x * ct - z * st;
			return sub(p, R * (dx * cs - y * sn), R * (dx * sn + y * cs), R * (x * st + z * ct));
		};
		const scale = sign === 2 ? 1.13 : sign === 1 ? .93 : 1;
		const section = [
			[
				-1,
				0,
				.98
			],
			[
				-.76,
				.66,
				.63
			],
			[
				-.38,
				.86,
				.92
			],
			[
				-.27,
				.52,
				.09
			],
			[
				.27,
				.52,
				.78
			],
			[
				.38,
				.86,
				.36
			],
			[
				.76,
				.66,
				.99
			],
			[1, 0]
		];
		const body = [
			[-.95, .148],
			[-.76, .242],
			[-.56, .216],
			[-.49, sign === 1 ? .155 : .196],
			[.97, .153],
			[1.44, .119],
			[1.78, 0]
		];
		sides((side) => {
			let ring;
			for (const [y, width] of body) {
				const next = section.map(([x, z]) => loc(x * scale * width, y, z * width * .42 * side));
				if (ring) for (let j = 0; j < 7 && fits(6); j++) {
					const finish = -section[j][2];
					tri(ring[j], next[j], next[j + 1], finish);
					tri(next[j + 1], ring[j + 1], ring[j], finish);
				}
				ring = next;
			}
			const A = loc(.59 * side, -.66), B = loc(.42 * side, -.87), D = loc(.29 * side, -.92);
			tube(loc(0, -.96), D, .137 * R, .102 * R, {
				tone: .49,
				edges: 6
			});
			tube(D, B, .106 * R, .071 * R, {
				tone: .72,
				edges: 6
			});
			tube(B, A, .103 * R, 0, {
				tone: .79,
				edges: 5
			});
			tube(D, loc(.32 * side, -.63), .081 * R, .009 * R, {
				tone: .82,
				edges: 4
			});
			tube(B, loc(.51 * side, -1.07), .073 * R, .001 * R, {
				tone: .62,
				edges: 5
			});
			line(loc(.13 * side, -.96, .14), loc(.39 * side, -.89, .09), .018 * R, .93);
			gem(loc(.41 * side, -.86, .079), .044 * R, .8);
			for (let j = 0; j < 4; j++) {
				const d = body[j + 2], e = body[j + 3];
				line(loc(d[1] * scale * side, d[0]), loc(e[1] * scale * side, e[0]), .016 * R, .55);
			}
			if (detail) for (let j = 0; j < 7; j++) {
				const y = -1.57 + j * .079;
				line(loc(-.056, y, .049 * side), loc(.056, y + .059, .05 * side), R * .012, .57);
			}
		});
		tube(loc(0, -1.69), loc(0, -.96), .065 * R, .086 * R, {
			tone: -.15,
			edges: 8
		});
		for (const y of [
			-1.63,
			-1.56,
			-1.15,
			-1.08
		]) tube(loc(0, y), loc(0, y + .031), .09 * R, .09 * R, {
			tone: .61,
			edges: 9
		});
		tube(loc(0, -1.89), loc(0, -1.73), .001 * R, .13 * R, {
			tone: .55,
			edges: 6
		});
		tube(loc(0, -1.73), loc(0, -1.62), .13 * R, .053 * R, {
			tone: .81,
			edges: 6
		});
		tube(loc(0, -1.16), loc(0, -.92), 0, .211 * R, {
			tone: .44,
			edges: 6
		});
		tube(loc(0, -.92), loc(0, -.53), .211 * R, .002 * R, {
			tone: .68,
			edges: 6
		});
		gem(loc(0, -1.74, .117), .054 * R);
		gem(loc(0, -.91, .198), .108 * R);
		const etched = (x, y) => loc(x * scale, y, .047 - y * .011);
		line(etched(0, .39), loc(0, 1.58, .027), .021 * R, .6);
		if (detail) for (let j = 0; j < 6; j++) {
			const y = -.52 + .148 * j, s = j % 2 ? 1 : -1;
			line(etched(0, y), etched(.035 * s, y + .047), .015 * R, .9);
			line(etched(.035 * s, y + .047), etched(0, y + .109), .014 * R, .9);
			line(etched(-.033 * s, y + .089), etched(.028 * s, y + .037), .013 * R, .9);
		}
		flare(loc(0, 1.78), .32 * R, .52 + .34 * S$6(t * 5));
	}
	function anchor(p, R) {
		tube(sub(p, 0, -.8 * R), sub(p, 0, .78 * R), .12 * R, .06 * R, { tone: .68 });
		plate(sub(p, 0, .4 * R), R * .42, .068 * R);
		arc(sub(p, 0, R), R * .18, 0, tau$7, {
			width: .056,
			brightness: 1
		});
		sides((i) => {
			const a = sub(p, 0, -.76 * R), b = sub(p, .64 * i * R, -.4 * R);
			tube(a, b, .13 * R, .06 * R, { tone: .75 });
			spike(sub(b, -.18 * R * i, -.07 * R), sub(b, .057 * i * R, .24 * R), .135 * R);
		});
	}
	function tablet(p, R, a) {
		plate(p, R, .54 * R, a, .34);
		for (let i = 0; i < 5; i++) {
			const c = sub(p, -.12 * S$6(a) * (i - 2), .12 * C$6(a) * (i - 2), .41 * R);
			line(polar(c, -R * .78, a), polar(c, R * (.55 + .18 * S$6(i)), a), .023);
		}
	}
	const low = [
		0,
		.41,
		0
	], up = [
		0,
		4.84,
		0
	], left = [
		-2.32,
		2.5,
		0
	], right = [
		2.32,
		2.5,
		0
	];
	const pin = (p, R) => {
		gem(p, R);
		line(sub(p, -R * 2), sub(p, R * 2), R * .14, 1.08);
	};
	const star = (p, R, a) => each(5, (z) => leaf(p, polar(p, R, z + a), R * .164, {
		bend: .08 * R,
		roll: .36,
		tone: .91
	}));
	const pedestal = (R, y) => {
		const p = [
			0,
			y,
			0
		];
		tube(p, sub(p, 0, .19), R, R * .91, {
			tone: .38,
			edges: 16
		});
		tube(sub(p, 0, .19), sub(p, 0, .2), R * .91, 0, {
			tone: .27,
			edges: 16
		});
		ring(sub(p, 0, .21), R * .86, kit.t);
	};
	return {
		ring,
		sword,
		anchor,
		tablet,
		pin,
		star,
		pedestal,
		low,
		up,
		left,
		right
	};
}
//#endregion
//#region src/packs/vault/relics.js
const { sin: S$5, cos: C$5, PI: pi$5, max: max$3, exp: exp$2 } = Math, tau$6 = 2 * pi$5;
function crownOfTheOath({ sub, lerp, sides, low, pulse, crystal, seal, chain, crown, t, w, a, b, c, kick }) {
	const center = [
		0,
		.74 + 1.94 * a - .18 * b + .12 * kick,
		0
	];
	const R = .64 + .71 * a;
	seal(low, 1.98, -w, pi$5 / 2);
	crown(center, R, b, t);
	sides((i) => {
		const p = lerp(sub(center, i * R, 0, 0), [
			i * 2.56,
			.39,
			.2
		], c);
		chain([
			i * 2.89,
			.25,
			-.72
		], p, .12 + .38 * b, .093, t, 15);
		crystal(p, .16, i * .29);
	});
	pulse(center);
}
function crossedFetters({ sub, sides, o, pulse, hoop, crystal, seal, chain, t, w, v, b, kick }) {
	sides((i) => {
		const p = [
			-3.1 * i,
			.59,
			-.34
		], q = [
			(2.07 + b) * i,
			3.8 + .67 * b,
			.45
		];
		chain(p, q, 1.42 * (1 - b) + .09 + .13 * kick, .173, t, 29);
		for (const end of [p, q]) {
			hoop(end, .31, .069, {
				start: .4,
				length: 5.25,
				tilt: .39 * i
			});
			crystal(sub(end, 0, .24), .146);
		}
	});
	seal(o, 1.57 - .54 * b + .17 * kick, .41 * w);
	crystal(o, .87 - .32 * b, .31 * v);
	pulse(o);
}
function truceKnot({ sub, sides, o, flare, pulse, crystal, ribbon, seal, w, v, z, b, c }) {
	sides((i) => {
		const p = [
			i * (1.93 - .54 * b + .49 * c),
			2.48,
			.33 * i * v
		];
		crystal(p, .76, i * .29 * z);
		seal(p, 1.01, w * i, .39 * i);
		ribbon((f) => [
			i * (2.37 * S$5(pi$5 * f) + 1.42 * c),
			2.51 + S$5(tau$6 * f) * 1.51 * (1 - .32 * b),
			i * .72 * C$5(tau$6 * f) + .19 * v
		], .24 - .12 * c, 4.7 * i, w + i);
		flare(sub(p, 0, .84), .55);
	});
	pulse(o);
}
function lightningCatcher({ sub, sides, u, ring, anchor, low, pulse, pivot, chain, bolt, t, h, w, v, z, a, b, c, kick }) {
	const p = [
		.33 * v,
		1.19 + 2.32 * a - .46 * b - .88 * c + .14 * kick,
		.26 * z
	];
	anchor(p, 1.01);
	chain(low, sub(p, 0, -.7), .12, .129, t, 13);
	const charge = u(h, .21, pivot) * (1 - u(h, .49, .79));
	sides((i) => bolt(sub(p, i * (1.74 + .31 * S$5(t)), 2.35), sub(p, 0, 1), .115 * charge, t + i));
	bolt(p, low, .146 * charge, t);
	ring(low, .58 + 1.71 * c, w);
	pulse(low, 2);
}
function priceOfFreedom({ sub, each, o, u, pulse, plate, hoop, crystal, ribbon, chain, t, h }) {
	each(3, (_, i) => {
		const x = (i - 1) * 1.92, f = u(h, .31 + .15 * i, .44 + .15 * i);
		const p = [
			x,
			2.52 + .21 * S$5(t + i) - 1.81 * f,
			0
		];
		chain([
			x,
			5.05,
			0
		], sub(p, .31 * f, .57), .22, .11, t, 14);
		plate(p, .59, .5, .18 * f);
		hoop(sub(p, .49 * f, .48), .43, .083, {
			start: -.12 + f,
			length: pi$5 * 1.17,
			tilt: .54 * f
		});
		crystal(sub(p, 0, 0, .37), .19 + .13 * f);
		ribbon((x) => sub(p, .49 * S$5(x * 7 + t + i) * x, 3.54 * x * f, .37 * C$5(x * 6 + t)), .31 * f, 3.2, t + i);
	});
	pulse(o);
}
function tideHunter({ sub, each, sides, left, pulse, leaf, ribbon, chain, t, w, v, z, b, c }) {
	const p = [
		-2.65 + 5.14 * b - 4.23 * c,
		2.38 + .53 * v,
		.36 * z
	];
	chain(left, p, .44 + .38 * z, .111, t, 19);
	sides((i) => leaf(p, sub(p, .91, .39 * i), .146, {
		bend: .23 * i,
		roll: .26,
		tone: .81
	}));
	each(3, (_, i) => ribbon((f) => [
		6.9 * f - 3.45,
		1.03 + .41 * i + (.36 + .61 * b) * S$5(7 * f + w + i),
		i * .42 - .66 + .34 * C$5(w + 5 * f)
	], .41, 2.63, t + i));
	pulse([
		2.62,
		2.15,
		0
	], 1.61);
}
function verdantYoke({ hor, each, sides, u, ring, low, pulse, rail, leaf, bloom, chain, t, h, w, b }) {
	chain([
		-2,
		.55,
		.13
	], [
		2,
		.55,
		.13
	], -.82, .13, t, 19);
	ring(low, 1.92, w);
	sides((i) => {
		const at = (f) => hor(low, .57 + .31 * S$5(pi$5 * f), i * (f * 6.28 + w), 3.22 * b * f);
		rail(at, .096 * b, .42);
		each(7, (ang, j, f) => leaf(at(f), hor(at(f), 1.01 * b, ang + w, .47 * b), .24 * b, {
			bend: .3 * b,
			roll: ang
		}));
	});
	bloom([
		0,
		.52 + 3.19 * b,
		0
	], .24 + 1.17 * u(h, .36, .78), w, 11, b);
	pulse([
		0,
		3.69,
		0
	]);
}
function exileCrossing({ sub, each, sides, stroke, flare, pin, plate, crystal, ribbon, column, chain, t, w, v, z }) {
	const bridge = (f) => [
		-2.91 + 5.82 * f,
		3.29 - S$5(pi$5 * f) * (1.23 + .32 * v),
		.34 * S$5(5 * f + w)
	];
	sides((i) => {
		column([
			i * 2.91,
			.1,
			0
		], .24, 3.64 + .16 * v);
		chain([
			-2.91,
			3.29,
			.56 * i
		], [
			2.91,
			3.29,
			.56 * i
		], 1.23 + .32 * v, .143, t, 24);
	});
	each(15, (_, i) => plate(bridge(i / 14), .205, .113, .2 * S$5(i + w), .48, .49));
	const trail = (f) => sub(bridge(.5 + .5 * C$5(w - f * 1.38)), 0, .39);
	pin(trail(0), .29);
	ribbon(trail, .211, 2.72, t);
	flare(trail(0), 1.69, 1.53);
	sides((i) => {
		stroke(41, .044, .88, (f) => sub(bridge(f), 0, .19, .41 * i));
		const lantern = sub(bridge(i > 0 ? 1 : 0), 0, .67);
		crystal(lantern, .31, .14 * v);
		flare(lantern, 1.31, .45 + .64 * (1 + i * z) * .5);
	});
}
function threadOfFate({ sub, lerp, sides, stroke, left, pulse, hoop, leaf, ribbon, t, w, b, c }) {
	const point = (f) => [
		-2.51 + 5.02 * f,
		2.49 - .33 * C$5(9 * tau$6 * f),
		.32 * S$5(9 * tau$6 * f)
	];
	sides((i) => ribbon((f) => [
		5.46 * f - 2.73,
		2.47 + i * (.29 - .18 * c) + .09 * S$5(f * 9 + t),
		.09 * i
	], .18, 2.71, w));
	stroke(113, .043, 1, (f) => point(f * b));
	const p = point(b);
	leaf(sub(p, .68, 1.96), p, .087, {
		bend: .013,
		roll: .15,
		tone: .87
	});
	const loop = sub(p, .68, 1.96);
	hoop(loop, .145, .028);
	ribbon((f) => sub(lerp(loop, left, f), 0, .41 * S$5(f * 9 + w) * S$5(f * pi$5), .64 * S$5(f * pi$5)), .079, 3, t);
	pulse(p);
}
function venomLink({ seed, hor, each, stroke, pin, low, pulse, rail, leaf, b, c }) {
	const route = (f) => hor(low, 1.91 - f * .98, f * 14 + seed, 1.44 * f);
	rail(route, .119, .45, 72);
	stroke(86, .11, 1, (f) => route(f * b));
	pin(route(b), .26);
	each(13, (a) => {
		leaf(hor(low, 2.21, a), hor(low, 2.71 - 2.24 * c, a + .34, 1.02 + 2.26 * c), .25, {
			bend: -.47,
			roll: a,
			tone: .89
		});
	});
	pulse(route(1));
}
function atlasOfNight({ sub, polar, each, sides, line, tablet, pin, pulse, plate, hoop, ribbon, seal, t, w, v, b }) {
	sides((i) => {
		const page = [
			i * .91,
			1.41,
			0
		];
		tablet(page, 1.06, i * (.56 - .34 * b));
		for (let j = 0; j < 4; j++) plate(sub(page, 0, .32 + j * .041, .12), .943, .046, i * (.62 - .36 * b + .057 * j), .65);
		ribbon((f) => [
			i * (1.62 * f + .19 * S$5(6 * f + w)),
			1.78 + 1.74 * f * b,
			.47 * S$5(f * 5 + t)
		], .103 * b, 3, w);
	});
	const map = [
		0,
		1.67 + 1.59 * b,
		0
	];
	each(9, (a, i) => {
		const at = (x) => polar(map, b * (1.11 + .47 * S$5(5 * x)), x, .4 * C$5(3 * x + t));
		const f = a + .52 * t;
		pin(at(f), .113 * b);
		line(at(f), at(f + tau$6 / 9), .026 * b);
	});
	hoop(map, 1.88 * b, .051, {
		start: 0,
		length: tau$6,
		tilt: .46 * v
	});
	seal(map, .63 * b, -w, .31);
	pulse(map);
}
function reliquaryHeart({ sub, polar, each, o, stroke, flare, pulse, rail, plate, leaf, crystal, h, w, v }) {
	const beat = exp$2(-((h - .292) ** 2) * 284) + exp$2(-((h - .68) ** 2) * 271);
	const path = (f) => {
		const x = f * tau$6, m = .066 + .024 * beat;
		return sub(o, 16 * m * S$5(x) ** 3, m * (13 * C$5(x) - 5 * C$5(2 * x) - 2 * C$5(3 * x) - C$5(4 * x)), .16 * C$5(x * 3));
	};
	each(12, (g, i) => {
		const x = g + .24 * v;
		const p = polar(o, 1.43 + .51 * beat, x, .29 * C$5(g * 3 + w));
		plate(p, .398, .181, x + pi$5 / 2 + .92 * beat);
		leaf(p, polar(o, 2 + .53 * beat, x + .32), .127, {
			bend: .16,
			roll: x
		});
		crystal(sub(p, 0, 0, .18), .097, x);
	});
	rail(path, .101, .84, 52);
	stroke(55, .13, 1, path);
	crystal(o, .45 + .25 * beat, .28 * v);
	flare(o, 2.18, beat);
	pulse(o);
}
function windLantern({ sub, hor, lerp, each, line, arc, flare, gem, rail, hoop, crystal, ribbon, cycle, chain, t, h, v, z }) {
	const p = [
		1.36 * v,
		2.43 + v * v * .41,
		.36 * z
	], target = [
		p[0] + v * 1.44,
		.15,
		.29 * z
	];
	chain([
		0,
		5.46,
		0
	], sub(p, 0, .81), .14, .095, t, 13);
	crystal(p, .77, .31 * v, 1.08, 9);
	for (const i of [-1, 1]) hoop(sub(p, 0, i * .53), .53, .084, {
		start: 0,
		length: tau$6,
		tilt: pi$5 / 2
	});
	each(6, (q) => rail((f) => hor(p, .52 + .19 * S$5(pi$5 * f), q, -.53 + 1.06 * f), .046, .56, 10));
	each(9, (a, i) => {
		const onFloor = hor(target, 1.21, a);
		line(p, onFloor, .21, .11);
		ribbon((f) => lerp(p, onFloor, f), .21, 1.6, t + a, .11, 19);
		const mote = cycle(h * 3 + i * .618);
		gem(lerp(p, onFloor, mote), .071 * S$5(pi$5 * mote));
	});
	flare(p, 1.33);
	flare(target, 1.59, .48);
	arc(target, 1.27, 0, tau$6, {
		width: .071,
		brightness: .66,
		tilt: pi$5 / 2
	});
}
function mirrorOfSilence({ random, polar, lerp, each, o, line, tri, u, sword, pulse, pivot, hoop, crystal, h, v, b, c }) {
	sword([
		0,
		2.54,
		-1.45 + 1.45 * b + .91 * c
	], pi$5 + .31 * v, 1.14);
	hoop(o, 2.02, .126);
	each(14, (f, i) => {
		const g = u(h, pivot, pivot + .18 + .176 * random(i));
		const p = polar(o, 1.51 + 1.1 * g, f + g * .24, (.3 + random(i)) * g);
		const center = lerp(o, p, g);
		tri(center, polar(p, .58, f + pi$5 / 2 + g), polar(p, -.58, f + pi$5 / 2 + g), 1.23 + .34 * random(i));
		line(center, p, .021, .64);
		crystal(p, .139 + g * .061, f + g * 3);
	});
	pulse(o);
}
function oracleBreath({ hor, each, tube, u, pedestal, low, pulse, hoop, ribbon, eye, t, h, w, b }) {
	pedestal(.92, .12);
	const bowl = [
		0,
		1.46,
		0
	];
	tube(low, bowl, .18, .61, {
		tone: .41,
		edges: 14
	});
	hoop(bowl, .68, .079, {
		start: 0,
		length: tau$6,
		tilt: pi$5 / 2
	});
	each(5, (a, i) => ribbon((f) => hor(bowl, .49 + .26 * f * S$5(w + f * 7), a + t + 5 * f, 2.14 * b * f), .19 * b, 3.51, t + i));
	eye([
		0,
		3.63,
		0
	], 1.83, u(h, .28, .61), t);
	pulse([
		0,
		3.63,
		0
	]);
}
function victorsTorch({ hor, each, arc, tube, u, low, pulse, pivot, ribbon, t, h }) {
	const run = u(h, .09, .68);
	const p = hor(low, 1.89, tau$6 * run, 1.16);
	tube(low, p, .08, .159, {
		tone: .59,
		edges: 9
	});
	each(6, (a, i) => ribbon((f) => hor(p, .33 * (1 - f), a + f * 6 - t * 2, 1.46 * f), .142, 3, t + i));
	arc(low, 1.91, 0, tau$6 * run, {
		width: .14,
		brightness: 1,
		tilt: pi$5 / 2
	});
	each(21, (a, i, f) => {
		const heat = u(run, f, f + .08);
		ribbon((x) => hor(low, 1.93 + .18 * S$5(6 * x + t * 3), a + x * .27, x * (.76 + .31 * S$5(4 * t + i)) * heat), .16 * heat, 2, t + i);
	});
	pulse(hor(low, 1.9, tau$6 * u(pivot, .09, .68)));
}
function bellOfReprisal({ hor, each, arc, gem, tube, u, up, pulse, hoop, leaf, w, lag }) {
	const y = [
		1.94,
		2.02,
		2.16,
		2.35,
		3.46,
		3.98,
		4.27,
		4.36
	], r = [
		1.43,
		1.44,
		1.29,
		1.16,
		1.02,
		.83,
		.47,
		.12
	];
	for (let i = 1; i < y.length; i++) tube([
		0,
		y[i - 1],
		0
	], [
		0,
		y[i],
		0
	], r[i - 1], r[i], {
		tone: .53,
		edges: 26
	});
	for (const i of [
		1,
		3,
		5,
		6
	]) hoop([
		0,
		y[i],
		0
	], r[i], .063, {
		start: 0,
		length: tau$6,
		tilt: pi$5 / 2
	});
	each(12, (a) => leaf(hor([
		0,
		2.34,
		0
	], 1.17, a), hor([
		0,
		3.78,
		0
	], .94, a), .146, {
		bend: .19,
		roll: a
	}));
	const end = [
		1.13 * S$5(w) * exp$2(-max$3(0, lag) * 5),
		1.82,
		0
	];
	tube(up, end, .062, .088, { tone: .36 });
	gem(end, .32);
	each(5, (_, i) => {
		const f = u(lag, .052 * i, .59 + .052 * i);
		arc([
			0,
			1.89 - 1.74 * f,
			0
		], 1.27 + 2.26 * f, 0, tau$6, {
			width: .09,
			brightness: S$5(pi$5 * f),
			tilt: pi$5 / 2
		});
	});
	pulse([
		1.13,
		1.92,
		0
	]);
}
function usurpersStamp({ sub, tube, u, pedestal, pulse, plate, hoop, seal, gear, h, w, b, c, kick }) {
	const p = [
		0,
		3.71 - 2.83 * b + 1.35 * c + .16 * kick,
		0
	];
	pedestal(1.98, .14);
	hoop(sub(p, 0, .94), .96, .171);
	gear(p, .71, w * .4);
	plate(p, 1.16, .33);
	tube(sub(p, 0, -.31), sub(p, 0, -.54), .9, 1.17, {
		tone: .46,
		edges: 14
	});
	seal([
		0,
		.389,
		0
	], 1.74 * u(h, .48, .67), .32 * w, pi$5 / 2);
	pulse([
		0,
		.38,
		0
	], 1.97);
}
function rebirthSeed({ hor, each, sides, pulse, rail, leaf, crystal, bloom, t, b, c }) {
	sides((i) => {
		crystal([
			i * (.43 + .94 * b),
			1.34 - .28 * b,
			0
		], .83, -i * .63 * b);
		const path = (f) => [
			i * S$5(f * 6) * .46,
			1.22 + 2.91 * f * b,
			.23 * C$5(f * 7)
		];
		rail(path, .086 * b, .51);
		each(7, (a, j, f) => leaf(path(f), hor(path(f), 1.07 * b, a, .51 * b), .21 * b, {
			bend: .29 * b,
			roll: a
		}));
	});
	bloom([
		0,
		1.22 + b * 2.91,
		0
	], .16 + 1.03 * c, .37 * t);
	pulse([
		0,
		1.41,
		0
	]);
}
const relics = {
	0: crownOfTheOath,
	1: crossedFetters,
	2: truceKnot,
	3: lightningCatcher,
	4: priceOfFreedom,
	5: tideHunter,
	6: verdantYoke,
	7: exileCrossing,
	8: threadOfFate,
	9: venomLink,
	11: atlasOfNight,
	12: reliquaryHeart,
	13: windLantern,
	14: mirrorOfSilence,
	15: oracleBreath,
	16: victorsTorch,
	17: bellOfReprisal,
	18: usurpersStamp,
	19: rebirthSeed
};
//#endregion
//#region src/packs/vault/mechanisms.js
const { sin: S$4, cos: C$4, abs: A$3, PI: pi$4 } = Math, tau$5 = 2 * pi$4;
function imperialClock({ sub, polar, o, arc, leaf, seal, gear, timepiece, w }) {
	timepiece(o, 2.27, -w);
	for (const i of [-1, 1]) gear(sub(o, i * 1.04, -.46, -.22), .571, i * w * 2, 12);
	leaf(sub(o, 0, 0, .25), polar(o, 1.56, 6 * w, .25), .061, {
		bend: .12,
		roll: .15
	});
	arc(o, 2.44, w, 5.74, {
		width: .073,
		brightness: .95,
		tilt: 0,
		taper: .65
	});
	seal(sub(o, 0, 0, .31), .48, -w, .28);
}
function invertedHourglass({ sub, each, o, tube, pin, cycle, pulse, plate, h, b }) {
	const angle = pi$4 * b;
	const at = (y, x = 0, z = 0) => sub(o, x * C$4(angle) - y * S$4(angle), y * C$4(angle) + x * S$4(angle), z);
	for (const i of [-1, 1]) {
		const p = at(1.86 * i);
		plate(p, 1.13, .124, angle, .51, .51);
		for (const z of [-1, 1]) tube(at(-1.85, .89 * i, .31 * z), at(1.85, .89 * i, .31 * z), .084, .086, {
			tone: .51,
			edges: 8
		});
		const neck = at(i * .17);
		tube(p, at(i * 1.32), .73, .67, {
			tone: 1.34,
			edges: 14
		});
		tube(at(i * 1.32), neck, .67, .085, {
			tone: 1.51,
			edges: 14
		});
		tube(neck, o, .085, .081, {
			tone: .79,
			edges: 9
		});
	}
	each(85, (a, i, f) => {
		const y = 1.69 - 3.38 * cycle(f + h * 2.7), d = .23 * y * y;
		pin(at(y, .72 * d * C$4(a), .18 + .43 * A$3(y) + .07 * S$4(a)), .041 * S$4(pi$4 * cycle(f + h * 2.7)));
	});
	pulse(o);
}
function stolenSeconds({ sub, polar, lerp, each, o, gem, u, pulse, plate, hoop, leaf, crystal, ribbon, t, h, v }) {
	hoop(o, 2.19, .079);
	leaf(o, polar(o, 2.12, 2.1 * t), .14, {
		bend: .11,
		roll: .08,
		tone: .91
	});
	each(12, (f, i, g) => {
		const x = u(h, .1 + g * .51, .42 + g * .43), p = polar(o, 1.89 - 1.42 * x, f + x * 4 + v * .28, .51 * x * S$4(f + t));
		const tip = polar(o, .34, f + 3 * x);
		plate(p, .151, .208, f + x, .57);
		gem(sub(p, 0, 0, .19), .067);
		ribbon((l) => sub(lerp(p, tip, l), .29 * S$4(pi$4 * l) * C$4(f), .29 * S$4(pi$4 * l) * S$4(f), .36 * S$4(pi$4 * l)), .118 * x, 2.31, t + f);
	});
	crystal(o, .43, -t);
	pulse(o);
}
function frozenHour({ random, sub, each, o, line, arc, u, low, pulse, crystal, timepiece, h, c }) {
	const stop = u(h, .06, .33), drop = u(h, .61, .81);
	timepiece(o, 1.53, pi$4 * (stop + drop));
	each(26, (a, i, f) => {
		const y = 1.31 + random(i) * 2.59;
		const p = [
			(f - .49) * 6.21,
			5.16 - (5.16 - y) * stop - (y - .37) * drop,
			1.37 * S$4(a * 4)
		];
		crystal(p, .12 + .17 * random(i + 61), a + stop * 2 + drop * 4, 1.49);
		line(p, sub(p, 0, .39 * S$4(pi$4 * drop)), .067);
		if (i % 4 === 0) arc([
			p[0],
			.14,
			p[2]
		], .78 * c, 0, tau$5, {
			width: .041,
			brightness: 1 - c,
			tilt: pi$4 / 2
		});
	});
	pulse(low, 2.2);
}
function fragileEquilibrium({ polar, each, line, flare, tube, plate, hoop, crystal, ribbon, w }) {
	plate([
		0,
		4.91,
		0
	], 2.65, .132);
	each(9, (_, i, f) => {
		const p = [
			(f - .45) * 5.11,
			4.89,
			.81 * S$4(3 * f)
		], len = 2.2 + 1.79 * f;
		const at = (x) => polar(p, len, -pi$4 * .5 + .61 * S$4((w - x) * (2 + i)), .39 * C$4((w - x) * (2 + i)));
		const n = at(0);
		tube(p, n, .019, .019, {
			tone: .69,
			edges: 6
		});
		line(p, n, .022);
		hoop(p, .116, .032);
		crystal(n, .29 + .067 * S$4(i * 3), .19 * S$4(w));
		flare(n, 1.07);
		ribbon((f) => at(.19 * f), .094, 1.2, i + w);
	});
}
function echoOfACut({ polar, o, flare, u, sword, pulse, pivot, ribbon, t, h }) {
	const angle = (f) => -1.64 + 2.86 * (u(f, .061, .49) - u(f, .49, .87));
	for (let i = 5; i >= 0; i--) {
		const start = h - .024 * i, x = angle(start);
		const path = (g) => polar(o, 2.02 + .061 * i, angle(start - .23 * g), .081 * i - .44 * g);
		if (!i) sword(o, x - pi$4 / 2, 1.17);
		ribbon(path, .32 - .038 * i, 2.54, t + .17 * i, .91 - .12 * i);
		flare(path(0), .57, .96 - .11 * i);
	}
	pulse(polar(o, 2.02, angle(pivot)));
}
function recoilSpark({ sub, polar, lerp, sides, o, pin, pulse, leaf, ribbon, bolt, timepiece, t, w, a, b, c }) {
	sides((i) => {
		const p = [
			i * 1.74,
			2.51,
			0
		];
		timepiece(p, 1.31, w * i);
		const d = sub(p, -3.48 * b * i, i * .36 * S$4(pi$4 * b), .33);
		leaf(d, polar(d, 1.14, w * 2), .093, {
			bend: 0,
			roll: .21
		});
		pin(d, .17);
		ribbon((f) => sub(lerp(p, d, f), 0, i * .47 * S$4(pi$4 * f), .26 * S$4(6 * f)), .15 * S$4(pi$4 * b), 2, w);
	});
	bolt([
		-1.74,
		2.51,
		0
	], [
		1.74,
		2.51,
		0
	], .093 * a * (1 - c), t);
	pulse(o);
}
function eternalRatchet({ random, polar, each, line, flare, u, pin, cycle, plate, leaf, gear, chain, t, h, w }) {
	const jump = Math.floor(h * 12) + u(cycle(h * 12), .45, .82);
	gear([
		-.88,
		2.43,
		0
	], 1.61, jump * tau$5 / 24, 24);
	gear([
		1.62,
		2.43,
		0
	], 1.06, pi$4 / 16 - jump * tau$5 / 16, 16);
	const pawl = [
		-.88 + .24 * C$4(w * 12),
		4.12 + .32 * (.5 + .5 * S$4(w * 12)),
		0
	];
	plate([
		-.88,
		5.04,
		0
	], 1.07, .154);
	leaf([
		-.88,
		5.07,
		0
	], pawl, .25, {
		bend: .18,
		roll: 0,
		tone: .61
	});
	pin(pawl, .14);
	const spark = .5 - .5 * S$4(w * 12);
	flare(pawl, 1.31, .94 * spark);
	each(9, (a, i) => line(pawl, polar(pawl, spark * (.37 + .39 * random(i)), a), .054, spark));
	chain([
		2.31,
		4.99,
		-.17
	], [
		2.28,
		3.21,
		-.19
	], .19, .093, t, 11);
}
function memoryReplay({ polar, each, arc, hoop, crystal, ribbon, seal, chain, t, w }) {
	const at = (f) => polar([
		0,
		4.58,
		0
	], 2.51, -pi$4 / 2 + .92 * S$4(w * 2 - f * 1.3), .54 * C$4(w * 2 - f * 1.3));
	chain([
		0,
		4.58,
		0
	], at(0), .12, .084, t, 14);
	each(10, (_, i, f) => {
		const p = at(f);
		arc(p, .92, 0, tau$5, {
			width: .079,
			brightness: 1 - .94 * f,
			tilt: .38 * C$4(t + f)
		});
		if (!i) {
			hoop(p, .88, .082);
			crystal(p, .54, w);
			seal(p, .66, -w);
		}
	});
	ribbon(at, .21, 4.1, w);
}
function meridian({ sub, polar, hor, lerp, each, line, flare, gem, pedestal, pulse, leaf, ribbon, seal, t, w, b }) {
	const center = [
		0,
		1.37,
		0
	];
	pedestal(1.83, .17);
	seal(center, 2.17, w, 1.18);
	leaf(center, [
		.32,
		2.85,
		.44
	], .33, {
		bend: .16,
		roll: .28
	});
	const source = polar(center, 3.98, .36 + 1.22 * b);
	ribbon((f) => sub(lerp(source, center, f), .19 * S$4(pi$4 * f), 0, .41 * S$4(pi$4 * f)), .239, 2.57, t);
	line(source, center, .116, .93);
	flare(source, .96);
	each(13, (a, i) => gem(hor(center, 2.13, a), .077));
	pulse(center);
}
function vaultLock({ sub, polar, sides, o, line, low, up, pulse, plate, hoop, leaf, gear, w, a, b, c }) {
	sides((i) => {
		const p = [
			i * (1.22 + 1.72 * c),
			2.43,
			-.36
		];
		plate(p, 2.23, 1.18, pi$4 / 2, .27);
		for (const y of [
			-1.52,
			0,
			1.52
		]) plate(sub(p, 0, y, .27), 1.16, .114);
		for (const x of [-.93, .93]) plate(sub(p, x, 0, .33), 2.09, .084, pi$4 / 2);
	});
	gear(o, 1.52 * (1 - .82 * c), w);
	hoop(o, 1.78 * (1 - .82 * c), .095);
	const base = [
		0,
		2.41,
		1.63 - .93 * a
	];
	hoop(polar(base, 1.08, pi$4 / 2 + pi$4 * b), .464, .107, {
		start: 0,
		length: tau$5,
		tilt: .24 * w
	});
	plate(base, 1.04, .086, pi$4 / 2 + pi$4 * b);
	leaf(polar(base, -.99, pi$4 / 2 + pi$4 * b), polar(base, -1.13, pi$4 / 2 + pi$4 * b + .41), .13);
	line(low, up, .23 * c);
	pulse(o);
}
function treasureFromAsh({ sub, hor, lerp, each, sides, pulse, plate, crystal, ribbon, gear, t, w, b, c }) {
	const box = [
		0,
		1.08,
		0
	], lid = [
		-1.34 + 1.34 * C$4(b * 1.74),
		1.73 + 1.34 * S$4(b * 1.74),
		0
	];
	plate(box, 1.49, .62, 0, .33, .79);
	plate(lid, 1.5, .183, b * 1.74, .43, .83);
	sides((i) => plate(sub(box, i * 1.09, 0, .81), .61, .12, pi$4 / 2));
	gear(sub(box, 0, 0, .86), .47, -w, 10);
	const p = [
		0,
		1.19 + 2.37 * c + .49 * S$4(pi$4 * c),
		0
	];
	crystal(p, .79, w * .27, 1.34, 9);
	each(4, (a, i) => ribbon((f) => hor(lerp(box, p, f), .79 * S$4(pi$4 * f), a + t + 5 * f), .16 * c, 4, t + i));
	pulse(sub(box, 0, .64));
}
function pearlOfTheDeep({ hor, each, flare, globe, low, hoop, leaf, ribbon, w, v }) {
	const y = 3.31 + .46 * v;
	each(14, (a, i, f) => {
		const x = (f - .46) * 2;
		leaf(low, [
			2.46 * x,
			1.25 + 1.27 * C$4(x * 1.58),
			-1.34 + .63 * x * x
		], .42, {
			bend: x * .31,
			roll: x,
			tone: 1.3 + .14 * S$4(a)
		});
		leaf(low, [
			2.46 * x,
			.41 + .23 * C$4(x * 2),
			1.47 - .71 * x * x
		], .36, {
			bend: x * .21,
			roll: -x,
			tone: 1.31
		});
	});
	each(5, (a, i) => ribbon((f) => hor(low, .39 + .26 * S$4(f * 9 + w), a + w + f * 5, (y - .52) * f), .19, 3.79, w + i));
	globe([
		0,
		y,
		0
	], .84);
	hoop([
		0,
		y,
		0
	], 1.09, .035, {
		start: 0,
		length: tau$5,
		tilt: 1.18 + v * .37
	});
	flare([
		0,
		y,
		.77
	], .84);
}
function conductorsArch({ polar, each, sides, floor, u, low, pulse, rail, crystal, column, bolt, t, h, b, c }) {
	const base = [
		0,
		1.13,
		0
	], at = (f) => polar(base, 2.21, pi$4 * f);
	rail(at, .153, .49, 36);
	sides((i) => column([
		2.21 * i,
		.1,
		0
	], .192, 1.07));
	each(12, (_, i, f) => {
		const p = at(f);
		crystal(p, .166, pi$4 * f - pi$4 / 2);
		bolt(p, at(f + 1 / 12), .095 * u(b, f, f + .08) * (1 - c), i + t);
	});
	bolt(at(.5), floor, .167 * u(h, .39, .45) * (1 - u(h, .51, .81)), t);
	pulse(low, 2.22);
}
function stoneCurtain({ sub, hor, each, sides, o, line, u, low, up, pulse, plate, crystal, ribbon, t, h, b }) {
	sides((i) => each(5, (_, n, f) => {
		const open = u(h, .16 + f * .08, .48 + f * .17);
		const p = [
			i * (.35 + f * 3.47 + open * 1.54),
			2.37 + .18 * S$4(n + t),
			-.41 * n
		];
		plate(p, 2.32, .37, pi$4 / 2, .31);
		for (const j of [
			-1,
			0,
			1
		]) crystal(sub(p, 0, j * 1.32, .38), .21, 0, 1.76);
	}));
	each(4, (a, i) => ribbon((f) => hor(low, (.92 - .55 * f) * b, a + t + f * 5, f * 4.62), .26 * b, 3, t + i));
	line(low, up, .25 * b, .93);
	pulse(o);
}
function mintSurge({ random, sub, hor, each, sides, o, arc, tube, pulse, crystal, hammer, t, b, c }) {
	sides((i) => hammer([
		i * (2.94 - 2.46 * b + 1.51 * c),
		2.38,
		0
	], i * pi$4 / 2, 1.12));
	crystal(o, .42 * (1 - c), t);
	each(21, (a, i) => {
		const x = c * (.48 + .52 * random(i)), p = hor(o, x * 3.36, a, 1.52 * S$4(x * pi$4) - 1.86 * c);
		tube(p, sub(p, 0, .089 * c), .19 * c, .19 * c, {
			tone: .82,
			edges: 10
		});
		arc(p, .163 * c, 0, tau$5, {
			width: .036,
			brightness: .87,
			tilt: pi$4 / 2
		});
	});
	pulse(o, 1.97);
}
function hornOfPlenty({ sub, hor, each, flare, gem, cycle, low, pulse, rail, hoop, leaf, ribbon, t, h, a, b }) {
	const horn = (f) => [
		1.49 - 2.83 * f,
		4.11 - 1.02 * f + .29 * S$4(f * pi$4),
		.51 * f
	];
	each(15, (_, i, f) => hoop(horn(f), .12 + .82 * f, .103, {
		start: 0,
		length: tau$5,
		tilt: pi$4 * .321,
		tone: .61
	}));
	rail(horn, .173, .51);
	each(5, (a, i) => {
		const path = (f) => hor(horn(f), .12 + .78 * f, 6.1 * f + a, .39 * f * S$4(6 * f + a));
		rail(path, .049, .65);
		leaf(path(.83), sub(path(1), .29 * C$4(a), -.46, .36 * S$4(a)), .154, {
			bend: .18,
			roll: a
		});
	});
	const stream = (f) => hor([
		-1.26 + f * 3.1,
		3.1 - f * f * 2.83,
		0
	], .49, t + f * 7);
	ribbon(stream, .237, 4.2, t);
	flare(stream(1), 1.17, b);
	each(31, (_, i, f) => {
		const q = cycle(f + h * 1.33), p = hor([
			-1.32 + q * 3.1,
			3.1 - q * q * 2.8,
			0
		], .63, t + q * 7);
		const size = S$4(pi$4 * q) * a;
		leaf(p, hor(p, .46 * size, i + t, .41 * size), .158 * size, {
			bend: .13,
			roll: i
		});
		gem(p, .093 * size);
	});
	pulse(low);
}
function frostCasket({ sub, hor, lerp, each, o, u, pin, plate, leaf, crystal, ribbon, t, h, c }) {
	each(12, (a, i, f) => {
		const move = u(h, .12 + .26 * f, .43 + .28 * f);
		const p = lerp(hor(o, 1.29, a), [
			(f - .49) * 5.6,
			.34 + 3.63 * f,
			.1
		], move);
		plate(p, .55, .185, (1 - move) * pi$4 / 2, .44, .49);
		crystal(sub(p, 0, 0, .53), .124, a);
		leaf(p, sub(p, .17, .81 * (1 - move), .13), .174 * (1 - move), {
			bend: .1,
			roll: a
		});
	});
	const tip = (f) => [
		-2.73 + 5.23 * f,
		.73 + 3.62 * f + .16 * S$4(f * 24 * pi$4),
		.28
	];
	pin(tip(c), .27);
	ribbon((f) => tip(c * f), .18 * c, 5, t);
}
const mechanisms = {
	20: imperialClock,
	21: invertedHourglass,
	22: stolenSeconds,
	23: frozenHour,
	24: fragileEquilibrium,
	25: echoOfACut,
	26: recoilSpark,
	27: eternalRatchet,
	28: memoryReplay,
	29: meridian,
	30: vaultLock,
	33: treasureFromAsh,
	34: pearlOfTheDeep,
	35: conductorsArch,
	36: stoneCurtain,
	37: mintSurge,
	38: hornOfPlenty,
	39: frostCasket
};
//#endregion
//#region src/packs/vault/arsenal.js
const { sin: S$3, cos: C$3, abs: A$2, PI: pi$3 } = Math, tau$4 = 2 * pi$3;
function phantomForge({ sub, sword, pedestal, pulse, plate, leaf, ribbon, hammer, t, b, c, kick }) {
	const center = [
		-.27,
		1.51,
		0
	];
	pedestal(1.47, .11);
	plate([
		0,
		.81,
		0
	], .86, .52, 0, .32, .52);
	plate([
		0,
		1.22,
		0
	], 1.61, .154);
	leaf([
		1.51,
		1.17,
		0
	], [
		2.38,
		1.31,
		0
	], .23);
	const head = (f) => [
		-1.28 + f,
		4.34 - 2.42 * f,
		.15 * S$3(f * pi$3)
	];
	const strike = b - .74 * c - .031 * kick;
	hammer(head(strike), .63 * (1 - b) - .53 * c);
	sword([
		0,
		1.51 + c * 1.52,
		0
	], pi$3 * .5 * (1 - c), 1.04);
	ribbon((f) => sub(head(strike * (1 - f * .62)), .51, 0, 0), .25 * (1 - c), 1.81, t);
	pulse(center, 1.94);
}
function cometEdge({ sub, each, gem, tube, pulse, rail, leaf, ribbon, t, b, c }) {
	const at = (f) => [
		-2.84 + 3.53 * f,
		4.83 - 4.21 * f + .96 * S$3(f * pi$3),
		.43 * S$3(f * pi$3)
	];
	const p = at(b), angle = 9.42 * b + .34 * c;
	const loc = (x, y) => sub(p, x * C$3(angle) - y * S$3(angle), x * S$3(angle) + y * C$3(angle));
	tube(loc(0, -1.69), loc(0, .39), .082, .141, {
		tone: .49,
		edges: 9
	});
	for (const i of [-1, 1]) {
		const axe = (f) => loc(i * (.73 + .54 * S$3(f * pi$3)), (f - .5) * 1.74);
		rail(axe, .096, .92);
		each(9, (_, j, f) => leaf(p, axe(f), .188, {
			bend: .094 * i,
			roll: .39 * i,
			tone: .72
		}));
	}
	gem(sub(p, 0, 0, .23), .21);
	ribbon((x) => at(b * (1 - .64 * x)), .39 * (1 - c), 4, t);
	pulse(at(1), 2.51);
}
function bowOfSevenWinds({ sub, each, sides, line, gem, tube, u, pulse, rail, leaf, crystal, ribbon, t, h, c }) {
	const draw = u(h, .14, .53), loose = u(h, .53, .594);
	const fly = u(h, .53, .78), flex = draw - loose + .18 * S$3(51 * (h - .53)) * u(h, .53, .59) * (1 - u(h, .59, .78));
	const grip = [
		-1.81,
		2.52,
		0
	], nock = [
		-2.31 - .82 * flex,
		2.52,
		0
	];
	sides((i) => {
		const limb = (f) => sub(grip, -(.5 + .73 * flex) * f * f + .31 * S$3(pi$3 * f), i * (2.14 - .31 * flex) * f, .17 * S$3(pi$3 * f));
		rail(limb, .084, .79);
		leaf(limb(.03), limb(.77), .158, {
			bend: -.23 * i,
			roll: .21,
			tone: .76
		});
		leaf(limb(.81), sub(limb(1), .29, i * .27), .111, { bend: -.1 * i });
		line(limb(1), nock, .032, .88);
		gem(limb(1), .086);
	});
	const tip = [
		-2.31 - .82 * draw + 5.69 * fly,
		2.52,
		0
	];
	const end = sub(tip, 1.24);
	tube(tip, end, .043, .036, {
		tone: .68,
		edges: 8
	});
	leaf(sub(end, -.32), end, .109, {
		bend: 0,
		roll: 0,
		tone: .87
	});
	each(7, (ang, i) => ribbon((f) => [
		tip[0] - f * (.36 + 3.46 * fly),
		2.52 + .46 * f * S$3(ang + 6 * f - t),
		.46 * f * C$3(ang + 6 * f - t)
	], .061 * draw * (1 - c), 3, t + i));
	const target = (f) => sub([
		3.8,
		2.52,
		0
	], .37 * C$3(f * tau$4), (.87 + .39 * c) * S$3(f * tau$4), .91 * C$3(f * tau$4));
	rail(target, .077, .68, 39);
	each(9, (_, i, f) => crystal(target(f), .113, 1.26));
	pulse(end, 1.66);
}
function oathLance({ sub, hor, lerp, each, tube, ring, low, pulse, rail, leaf, w, b, c }) {
	ring(low, 1.91, w);
	const p = [
		-.28 + 1.84 * b,
		3.7 - 1.68 * b,
		0
	];
	const impact = [
		1.56,
		2.02,
		0
	];
	tube(sub(p, -3.21, 2.43), p, .074, .114, {
		tone: .52,
		edges: 8
	});
	leaf(sub(p, -.64, .52), p, .251, {
		bend: .06,
		roll: .24,
		tone: .87
	});
	each(14, (a) => {
		const tip = hor(impact, 1.49 - 1.31 * b, a + .28, .57 * c);
		const root = hor(low, 1.77, a);
		rail((f) => sub(lerp(root, tip, f), .47 * C$3(a) * S$3(pi$3 * f), 0, .41 * S$3(a) * S$3(pi$3 * f)), .073, .47);
		leaf(lerp(root, tip, .71), tip, .143, {
			bend: .29,
			roll: a
		});
	});
	pulse(impact);
}
function eclipseBuckler({ sub, polar, lerp, o, line, arc, pulse, ribbon, seal, gear, t, w, b, c }) {
	gear(o, 1.84, w);
	seal(sub(o, 0, 0, .23), 1.46, -w);
	const impact = sub(o, 0, 0, .38);
	const source = [
		-3.52,
		5.11,
		.82
	];
	line(source, lerp(source, impact, b), .154, 1);
	ribbon((f) => polar(impact, .14 + c * f * 3.06, -.61 + 1.64 * f, .88 * f), .31 * c, 2.11, t);
	arc(impact, 1.71 + c, .22, 2.65 * c, {
		width: .28,
		brightness: .96,
		tilt: .46,
		taper: .91
	});
	pulse(impact);
}
function trialOfSteel({ sub, hor, each, sides, u, sword, pulse, hoop, crystal, ribbon, t, h, w, c, kick }) {
	const turn = u(h, .18, .51), strike = u(h, .49, .67);
	sword([
		0,
		3.28 - .72 * strike + .18 * kick,
		0
	], pi$3 + (1 - turn) * pi$3 / 2, 1.22);
	sides((i) => {
		const at = [
			i * .82 * c,
			.389,
			0
		];
		hoop(at, 1.94, .057, {
			start: pi$3 / 2 + (i < 0 ? 0 : pi$3),
			length: pi$3,
			tilt: pi$3 / 2,
			tone: .79
		});
		each(9, (a, j, f) => crystal(hor(at, 1.91, (f - .5) * pi$3 + (i < 0 ? pi$3 : 0)), .091));
		ribbon((f) => sub(at, i * f * 2.9 * c, .26 * S$3(pi$3 * f), .16 * S$3(f * 9)), .164 * c, 1.67, t);
	});
	const path = (f) => [
		2.17 * S$3(pi$3 * (1 - f) / 2),
		3.28 - 2.17 * C$3(pi$3 * (1 - f) / 2) - .72 * strike,
		0
	];
	ribbon((f) => path(turn * (1 - f * .6)), .27 * (1 - strike), 2, w);
	pulse([
		0,
		.389,
		0
	], 2.41);
}
function scytheOfOblivion({ sub, sides, tube, pulse, rail, leaf, ribbon, curtain, t, w, b, c }) {
	sides((i) => curtain(i * (.14 + .91 * c), .62, 3.93, 2.61 * i, w));
	const at = (f) => [
		-2.61 + 5.22 * f,
		2.94 - 1.01 * f,
		.56 * S$3(f * pi$3)
	];
	const blade = at(.5 * (b + c));
	tube(sub(blade, -.82, -1.72), sub(blade, .23, .78), .083, .095, {
		tone: .46,
		edges: 9
	});
	const edge = (f) => sub(blade, 1.59 * f, .78 - 1.27 * f * f);
	rail(edge, .092, .73);
	leaf(edge(0), edge(1), .173, {
		bend: -.34,
		roll: .4
	});
	ribbon((f) => at(.5 * (b + c) * (1 - f)), .38, 3, t);
	pulse(at(.5));
}
function abyssalTrident({ sub, each, tube, u, low, pulse, hoop, leaf, ribbon, t, h, w, b }) {
	const shaft = [
		0,
		.18 + 2.67 * b,
		0
	];
	tube(low, shaft, .13, .087, {
		tone: .58,
		edges: 9
	});
	hoop(shaft, .59, .099);
	for (const i of [
		-1,
		0,
		1
	]) {
		const head = sub(shaft, i * .72, .31);
		leaf(shaft, head, .138, { bend: .26 * i });
		leaf(head, sub(head, i * .18, 1.48 - .34 * A$2(i)), .162, {
			bend: -i * .34,
			roll: .16
		});
		const jump = u(h, .18 + .12 * (i + 1), .49 + .12 * (i + 1));
		each(3, (_, n) => ribbon((f) => [
			(f - .5) * 6.11,
			.46 + (.74 + i * .33) * S$3(7 * f + w + i) + jump * (1.56 + .71 * i) + .11 * n,
			.57 * i + .41 * C$3(f * 6 + t + n * .4)
		], .33 * jump, 3.82, t + n * .37));
	}
	pulse(low, 2.1);
}
function galeWhip({ sub, each, pulse, pivot, rail, hoop, bolt, t, h, w, b, c }) {
	const path = (f) => [
		5.71 * f - 2.93,
		1.61 + 1.57 * f * S$3(6.7 * f - 12 * h) + 1.08 * b,
		.56 * S$3(7 * f - w)
	];
	rail(path, .067, .71, 59);
	each(31, (a, i, f) => hoop(path(f), .119, .032, {
		start: a,
		length: tau$4,
		tilt: a + .31 * t
	}));
	const end = path(1);
	each(6, (a, i) => bolt(end, sub(end, .89 * C$3(a), 1.71 * S$3(a), .51 * S$3(3 * a)), .071 * b * (1 - c), t + i));
	pulse([
		2.78,
		1.61 + 1.57 * S$3(6.7 - 12 * pivot) + 1.08,
		0
	]);
}
function partingDaggers({ sub, polar, sides, sword, pulse, ribbon, t, b, c }) {
	sides((i) => {
		const axis = [
			i * (2.23 * (1 - b) + .34 * c),
			2.18 + .61 * S$3(pi$3 * b),
			.19 * i
		];
		const angle = i * (.17 + 1.16 * b - .81 * c);
		sword(sub(axis, -.79 * S$3(angle), .79 * C$3(angle)), angle, .81);
		ribbon((f) => polar(axis, 1.96, angle + pi$3 / 2 + i * f * 1.72, .61 * f), .191, 3.3 * i, t);
	});
	pulse([
		0,
		2.18,
		0
	], 2.03);
}
function bastionMaze({ sub, hor, each, floor, flare, low, pulse, plate, crystal, ribbon, column, w, b }) {
	const track = (f) => hor(low, .51 + 2.59 * f, f * (tau$4 * 1.68 + 2.71 * b), .24);
	each(29, (a, i, f) => {
		const p = track(f), lift = .31 + .76 * (1 - f) + .21 * S$3(a * 4 + w);
		plate(sub(p, 0, .46 * lift), lift, .196, pi$3 / 2 + .24 * S$3(a * 3 + w));
		crystal(sub(p, 0, 1.43 * lift), .086);
	});
	const route = (f) => sub(track(f), 0, 1.79 - 1.11 * f);
	ribbon((f) => route(f * b), .176, 4, w);
	flare(route(b), 1.14, 1.33);
	each(6, (a, i) => {
		column(hor(floor, 2.93, a + .37 * b), .21, .43 + 1.07 * b);
	});
	column(floor, .41, 1.83 * b);
	pulse(low);
}
function triangularSnare({ sub, polar, lerp, each, o, pulse, hoop, crystal, ribbon, chain, t, w, v, b }) {
	crystal(o, .87, .31 * v);
	each(3, (a) => {
		const point = (f) => polar(o, 2.51 - .93 * b, f + w * .21, .44 * S$3(3 * a + t));
		const p = point(a), q = point(a + tau$4 / 3);
		chain(p, o, .76 * (1 - b), .127, t, 11);
		ribbon((f) => sub(lerp(p, q, f), 0, .49 * S$3(pi$3 * f) * (1 - b), .37 * S$3(pi$3 * f)), .197, 2, t + a);
		crystal(p, .366, a + t);
		hoop(p, .57, .046, {
			start: 0,
			length: tau$4,
			tilt: .46 * C$3(a + w)
		});
	});
	pulse(o);
}
function gateBeneathTheWave({ each, sides, ring, pin, pulse, crystal, ribbon, t, w, v, b }) {
	sides((i) => {
		each(6, (ang, n, f) => {
			const at = (q) => [
				i * (2.19 + .23 * S$3(q * pi$3 * 2 + t + f) - q * q * 2.19 * b),
				.12 + q * (2.17 + 2.12 * b),
				f - .42 + .29 * S$3(7 * q + t)
			];
			ribbon(at, .288 + .073 * S$3(ang), 4.12, t + ang);
			pin(at(.69 + .26 * S$3(t + ang)), .076);
		});
		ring([
			2.15 * i,
			.12,
			0
		], .84, w);
	});
	crystal([
		0,
		4.29,
		0
	], .37 * b, .21 * v);
	pulse([
		0,
		4.29,
		0
	]);
}
function galleryOfMirrors({ sub, hor, lerp, each, o, line, flare, gem, tri, pin, cycle, hoop, column, t, h, w }) {
	const panel = (f) => hor(o, 2.61, f + w * .54);
	const idx = Math.floor(5 * h), prop = cycle(h * 5);
	each(5, (a, i) => {
		const p = panel(a);
		const tilt = .41 * S$3(t + a);
		const surface = (f) => sub(p, .81 * C$3(f), .81 * S$3(f) * C$3(tilt), .81 * S$3(f) * S$3(tilt));
		hoop(p, .87, .094, {
			start: 0,
			length: tau$4,
			tilt
		});
		each(12, (g, j) => {
			tri(sub(p, 0, 0, -.116), surface(g), surface(g + tau$4 / 12), 1.18 + .07 * S$3(j));
			if (j % 2 === 0) gem(surface(g), .073);
		});
		column([
			p[0],
			.14,
			p[2]
		], .098, 1.51);
	});
	const point = (f) => sub(panel(f * tau$4 / 5), 0, 0, .16);
	const light = lerp(point(idx), point(idx + 1), prop);
	line(point(idx), point(idx + 1), .084, S$3(pi$3 * prop));
	pin(light, .34);
	flare(light, 1.98, 1.31);
}
function inductionCage({ sub, hor, each, o, low, up, pulse, hoop, crystal, column, bolt, t, b }) {
	each(12, (a, i) => {
		const p = hor(low, 1.93 - b * 1.14, a + t * .38);
		column(p, .104, 3.81, a);
		if (i % 3 === 0) bolt(sub(p, 0, 1.52), o, .074, t + i);
	});
	for (const y of [.37, 4.19]) hoop([
		0,
		y,
		0
	], 1.94 - b * 1.14, .085, {
		start: 0,
		length: tau$4,
		tilt: pi$3 / 2
	});
	bolt(up, low, .11, t);
	crystal(o, .77 - .39 * b, t);
	pulse(o);
}
function templeRoots({ sub, hor, each, floor, up, rail, leaf, bloom, column, t, w, v }) {
	each(5, (a) => {
		const p = hor(floor, 1.83, a), y = 3.78 + .27 * v;
		column(p, .201, y);
		const root = (f) => hor(p, .27 + .21 * (1 - f), a + f * 14 + t, y * f);
		rail(root, .073, .61, 36);
		each(9, (z, i, f) => leaf(root(f), hor(root(f), .44, z + w, .28), .117, {
			bend: .12,
			roll: z
		}));
		leaf(sub(p, 0, y), sub(up, 0, .27 * v), .171, {
			bend: .37,
			roll: a
		});
	});
	bloom(sub(up, 0, .27 * v), 1.27, t, 8);
}
function shadowCauseway({ sub, each, flare, u, pin, plate, ribbon, column, t, h }) {
	const track = (f) => [
		(f - .5) * 6.13,
		2.13 + S$3(f * 6) * .56,
		.81 * C$3(f * 7)
	];
	each(15, (_, i) => {
		const f = i / 14, n = u(h, .73 * f - .12, .73 * f + .17);
		const p = track(f);
		plate(sub(p, 0, -.72 - (1 - n) * 1.3), .244, .173 * n, .26 * (1 - n), .54, .48);
		if (i % 3 === 0) column([
			p[0],
			.17,
			p[2]
		], .14, (p[1] - .94) * n);
	});
	const f = u(h, .05, .91);
	pin(track(f), .34);
	flare(track(f), 1.61, .91);
	ribbon((x) => track(f * (1 - .41 * x)), .26, 4, t);
}
function ironPortcullis({ sub, each, sides, tube, pulse, plate, leaf, crystal, column, b, kick }) {
	sides((i) => column([
		2.61 * i,
		.16,
		0
	], .281, 4.41));
	each(11, (_, i) => {
		const p = [
			(i - 5) * .417,
			.13 + 2.53 * (1 - b) + .22 * A$2(kick),
			0
		];
		tube(p, sub(p, 0, 3.41), .067, .091, {
			tone: .47,
			edges: 8
		});
		leaf(sub(p, 0, .61), p, .185, {
			bend: .021,
			roll: .22
		});
		crystal(sub(p, 0, 3.53), .14);
	});
	for (let i = 0; i < 4; i++) plate([
		0,
		.86 + .79 * i + 2.53 * (1 - b) + .22 * A$2(kick),
		0
	], 2.42, .09);
	pulse([
		0,
		.13,
		0
	], 2.17);
}
function stairwayOfWind({ sub, hor, lerp, each, low, plate, crystal, ribbon, t, w, b }) {
	each(14, (a, i, f) => {
		const p = lerp([
			(f - .5) * 5.92,
			.17 + 2.64 * f,
			0
		], hor(low, 1.84, a + w, 4.33 * f), b);
		plate(p, .45, .153, t * f * b, .47, .29);
		crystal(sub(p, 0, .21), .132, a);
	});
	each(3, (a) => ribbon((f) => hor(low, 1.87, a + tau$4 * f + w, 4.34 * f * b), .242 * b, 3, t + a));
}
function towerOfSpheres({ hor, each, floor, gem, cycle, low, hoop, ribbon, column, h, w, v }) {
	column(floor, .46, 4.73);
	each(3, (a) => {
		const path = (g) => hor(low, 1.57 + .27 * v, a + g * 10 + w, 4.16 * g);
		ribbon(path, .166, 5, w + a);
		each(10, (_, i, f) => {
			const g = cycle(f + h);
			gem(path(g), .183 * S$3(pi$3 * g));
		});
	});
	for (const y of [.47, 4.59]) hoop([
		0,
		y,
		0
	], 1.54 + .27 * v, .089, {
		start: 0,
		length: tau$4,
		tilt: pi$3 / 2
	});
}
const arsenal = {
	40: phantomForge,
	41: cometEdge,
	42: bowOfSevenWinds,
	43: oathLance,
	44: eclipseBuckler,
	45: trialOfSteel,
	46: scytheOfOblivion,
	47: abyssalTrident,
	48: galeWhip,
	49: partingDaggers,
	50: bastionMaze,
	51: triangularSnare,
	52: gateBeneathTheWave,
	53: galleryOfMirrors,
	54: inductionCage,
	55: templeRoots,
	56: shadowCauseway,
	57: ironPortcullis,
	58: stairwayOfWind,
	59: towerOfSpheres
};
//#endregion
//#region src/packs/vault/omens.js
const { sin: S$2, cos: C$2, abs: A$1, PI: pi$2, exp: exp$1 } = Math, tau$3 = 2 * pi$2;
function markOfRebellion({ polar, each, o, line, arc, star, pulse, hoop, crystal, ribbon, t, w, b, c }) {
	each(7, (a, i) => {
		const p = polar(o, 1.51 * c, a + .42, .37 * c * C$2(a * 3));
		hoop(p, 1.81, .139, {
			start: a,
			length: .817,
			tilt: .41 * c,
			tone: .66
		});
		arc(p, 1.57, a, .811, {
			width: .054,
			brightness: 1,
			tilt: .41 * c
		});
		crystal(polar(p, 1.69, a + .39), .144, a);
	});
	star(o, 1.37 * (1 - .83 * c), w * .26);
	const strokePath = (f) => [
		-2.15 + 4.31 * f,
		4.63 - 4.25 * f,
		.37
	];
	const strokeEnd = .5 * b + .5 * c;
	ribbon((f) => strokePath(f * strokeEnd), .19, 1.56, t);
	line(strokePath(0), strokePath(strokeEnd), .098, 1);
	pulse(o);
}
function quillOfTruth({ sub, lerp, each, sides, o, stroke, gem, tube, pulse, plate, leaf, a, b }) {
	const point = (f) => [
		-2.41 + 4.82 * f,
		2.52 + .34 * S$2(f * 18) + .14 * S$2(f * 52),
		.49
	];
	const nib = point(b);
	plate(o, 2.63 * a, .719, 0, .37);
	sides((i) => {
		const p = sub(o, i * 2.52 * a, 0, .27);
		tube(sub(p, 0, -.96), sub(p, 0, .96), .165, .166, {
			tone: .74,
			edges: 12
		});
		gem(sub(p, 0, .96), .139);
	});
	stroke(117, .061, 1, (f) => point(f * b));
	const handle = sub(nib, .99, 1.84, .17);
	tube(nib, handle, .056, .011, {
		tone: .74,
		edges: 7
	});
	sides((i) => each(14, (_, j, f) => {
		const start = lerp(nib, handle, .19 + f * .79);
		const width = S$2(pi$2 * f) * .48;
		leaf(start, sub(start, .26 + i * width, .51 - i * width * .47, .11 * S$2(j)), .092, {
			bend: .082 * i,
			roll: .46 * i
		});
	}));
	pulse(point(1));
}
function wardensLaurel({ sub, polar, each, sides, o, gem, star, pulse, rail, leaf, crystal, t, w, b }) {
	sides((i) => {
		const path = (f) => polar(o, 1.81, -pi$2 * .5 + i * f * 2.89 * b, .37 * S$2(pi$2 * f));
		rail(path, .086 * b, .61, 39);
		each(13, (_, n, f) => {
			const p = path(f), q = path(f + .12);
			for (const d of [-1, 1]) leaf(p, sub(q, .39 * i * d * b, .14 * b, .14 * d * b), .157 * b, {
				bend: .17 * d * b,
				roll: .64 * d
			});
			if (n % 2 === 0) gem(sub(p, 0, 0, .12), .067 * b);
		});
	});
	star(o, 1.08 + .27 * S$2(4 * t), w);
	crystal(o, .43, t * .41);
	pulse(o);
}
function sevenSeals({ polar, each, o, arc, flare, u, star, pulse, hoop, crystal, seal, t, h, w, b }) {
	hoop(o, 1.82, .122);
	arc(o, 1.49, w, tau$3, {
		width: .049,
		brightness: .89
	});
	each(7, (a, i, f) => {
		const x = u(h, .08 + .56 * f, .34 + .56 * f);
		const p = polar(o, 2.98 - 1.16 * x, a + .46 * S$2(pi$2 * x), .71 * S$2(pi$2 * x));
		seal(p, .461, t + i);
		crystal(p, .19, .64 * t);
		flare(p, .71, exp$1(-((h - .34 - .56 * f) ** 2) * 461));
	});
	star(o, 1.39 * b, -w);
	pulse(o);
}
function brokenCovenant({ sub, polar, hor, lerp, each, sides, o, line, u, tablet, low, pulse, crystal, bolt, t, h, b, c }) {
	sides((i) => {
		const p = [
			i * (1.12 + b * .61),
			2.71 - .82 * c,
			.17 * i
		];
		tablet(p, 1.12, i * b * .65);
		const at = (f) => sub(polar(p, (f - .5) * 1.61, .64 * i * b), 0, 0, .53);
		each(8, (a, j, f) => {
			const q = at(f);
			const target = hor(low, 1.4, a);
			const n = u(h, .35 + f * .17, .74 + f * .17);
			const letter = sub(lerp(q, target, n), .34 * S$2(n * 7), .76 * S$2(n * pi$2), 0);
			crystal(letter, .097, a + t);
			line(letter, sub(letter, .066, .24), .036);
		});
	});
	bolt([
		0,
		4.34,
		0
	], low, .11 * b * (1 - c), t);
	pulse(o);
}
function rayOfMercy({ polar, each, line, low, up, pulse, crystal, ribbon, seal, t, b }) {
	each(21, (a, i, f) => {
		const angle = pi$2 * .5 + (f - .48) * 2.71 * (1 - b);
		const path = (g) => polar(low, 4.86 * g, angle + .19 * S$2(g * pi$2) * (1 - b), .79 * S$2(pi$2 * g) * C$2(a));
		ribbon(path, .157 * (1 - .91 * b), 1.6, t + a);
		if (i % 3 === 0) crystal(path(1), .177 * (1 - .81 * b), angle - pi$2 / 2);
	});
	line(low, up, .24 * b, .79);
	seal(low, 1.66, t, pi$2 / 2);
	pulse(low, 2.17);
}
function runicAccord({ sub, polar, lerp, each, sides, o, line, gem, pulse, plate, ribbon, seal, t, w, b }) {
	each(22, (a, i, f) => {
		const p = lerp(polar([
			i % 2 ? 1.54 : -1.54,
			2.43,
			0
		], 1.26, a + t, .54 * C$2(a + t)), polar(o, 1.91, a + .13 * t), b);
		const q = sub(p, 0, .25, .19);
		plate(p, .151, .083, a);
		line(p, q, .038);
		line(q, sub(q, i % 2 ? .13 : -.13, .061), .041);
		gem(q, .049);
	});
	seal(o, .21 + 1.49 * b, t);
	sides((i) => ribbon((f) => polar([
		1.54 * i * (1 - b),
		2.43,
		0
	], 1.31 + .46 * b, t * i + 5.23 * f, .56 * C$2(t + f * 6.28)), .128, 4, w * i));
	pulse(o);
}
function crystalArbiter({ hor, each, o, gem, low, up, hoop, leaf, crystal, eye, t, w, v, z }) {
	crystal([
		0,
		2.47,
		0
	], 2.03, 0, 1.01, 8);
	each(8, (a, i) => {
		const f = a + w, p = hor(o, 1.64, f);
		leaf(i % 2 ? up : low, p, .111, {
			bend: .16,
			roll: f
		});
		gem(p, .091);
	});
	eye([
		0,
		2.52,
		1.68
	], 1.29, .21 + .63 * (1 - exp$1(-((z + 1) ** 2) * 14)), t);
	hoop([
		0,
		2.52,
		1.12
	], 1.72, .056, {
		start: 0,
		length: tau$3,
		tilt: .27 * v
	});
}
function lawOfWeight({ sub, each, line, u, ring, low, pulse, plate, crystal, seal, gear, t, h, w, b, c }) {
	each(9, (a, i, f) => {
		const n = u(h, .03 + .45 * f, .27 + .45 * f);
		const p = [
			(f - .45) * 5.92,
			4.22 - 3.71 * n,
			.48 * C$2(a)
		];
		crystal(p, .441, .31 * S$2(a));
		ring([
			p[0],
			.139,
			p[2]
		], .67 * n, t);
		line(p, sub(p, 0, .76 * S$2(pi$2 * n)), .066);
	});
	plate([
		0,
		.31,
		0
	], 2.96, .14, -.11 + .22 * b);
	const shield = [
		0,
		.68 + c * 1.65,
		.91
	];
	gear(shield, .28 + 1.07 * c, w);
	seal(sub(shield, 0, 0, .19), .97 * c, w);
	pulse(low);
}
function armillarySphere({ sub, polar, each, o, flare, tube, globe, star, hoop, crystal, ribbon, t, w, v }) {
	each(5, (a, i) => {
		const tilt = a + .74 * v, R = 1.44 + i * .221;
		hoop(o, R, .047, {
			start: 0,
			length: tau$3,
			tilt,
			tone: .59
		});
		const at = (f) => sub(o, R * C$2(f), R * S$2(f) * C$2(tilt), R * S$2(f) * S$2(tilt));
		const p = at(w + a);
		crystal(p, .19 + .04 * C$2(i), w + a);
		flare(p, .73);
		ribbon((f) => at(w + a - 1.52 * f), .113, 3, w + a);
	});
	star(o, 1.14 + .073 * v, t);
	tube(polar(o, -2.61, 1.61 + .62 * v), polar(o, 2.61, 1.61 + .62 * v), .049, .057, {
		tone: .69,
		edges: 9
	});
	globe(o, .6);
}
function risingSun({ polar, each, gem, globe, pulse, hoop, leaf, ribbon, t, w, b }) {
	const p = [
		0,
		.24 + 2.33 * b,
		0
	];
	globe(p, 1.06);
	hoop(p, 1.42, .09);
	each(29, (a, i, f) => {
		const angle = pi$2 * f;
		const root = polar(p, 1.41, angle);
		leaf(root, polar(p, 1.62 + (i % 2 ? .78 : 1.26) * b, angle), .085, {
			bend: .15 * S$2(3 * a + w),
			roll: .33,
			tone: .81
		});
		if (i % 3 === 0) gem(root, .089);
	});
	each(4, (a, i) => ribbon((f) => [
		(f - .5) * 7,
		.37 + .12 * S$2(9 * f + t + i),
		1.28 + .32 * i
	], .111, 3, w + i));
	pulse(p);
}
function moonOfDusk({ corona, uni, detail, steps, sub, polar, each, stroke, arc, flare, globe, u, ribbon, t, h, v, wx, wz }) {
	const eclipse = u(h, .06, .47), part = u(h, .65, .95);
	globe([
		.25 - 2.85 * (1 - eclipse) + 2.53 * part,
		2.57 + .064 * v,
		.19
	], 1.65);
	corona.position.set(-.19, 2.51, -.14);
	corona.scale.setScalar(3.21);
	const at = [
		-.19,
		2.51,
		-.14
	];
	each(detail ? 16 : 9, (angle, i) => {
		const drift = .27 * C$2(t * .78 + i);
		const light = .5 + .4 * C$2(angle + pi$2);
		stroke(steps, .067 + .017 * C$2(i), light, (f) => {
			const rise = S$2(pi$2 * f), R = 1.69 + rise * (.086 + .34 * S$2(i * 19 + t * .67) ** 2);
			return sub(polar(at, R, angle + t * .23 + f * (.74 + drift), .14 * rise), wx * .014 * rise, .034 * S$2(13 * f + i), wz * .023 * rise);
		}, .96);
	});
	arc(at, 1.81, pi$2 * .61 + t * .18, 1.93, {
		width: .11,
		brightness: .73,
		tilt: .11,
		taper: .97
	});
	arc(at, 1.87, pi$2 * 1.54 - t * .26, .86, {
		width: .055,
		brightness: .9,
		tilt: -.08,
		taper: .96
	});
	flare(sub(at, -1.69, .13), .79, .89);
	uni.spark.value.set(-1.77, 2.55, -.03);
	each(7, (a, i) => {
		const stream = (f) => polar(at, 1.73 + .43 * S$2(pi$2 * f), a + .37 * t + f * .72, .46 * S$2(t + f * 7));
		ribbon(stream, .13, 4, t + i);
	});
}
function starfallThunder({ lerp, each, floor, line, flare, u, star, low, pulse, bolt, t, h, b, c }) {
	each(15, (_, i, f) => {
		const p = [
			(f - .47) * 5.76,
			3.11 + 2.07 * A$1(f - .47),
			.17
		];
		star(p, .31, .71 + t * .36);
		const q = lerp(p, [
			0,
			3.11,
			0
		], b);
		line(p, q, .04);
		flare(q, .67);
	});
	bolt([
		0,
		3.11,
		0
	], floor, .178 * u(h, .39, .49) * (1 - c), t);
	pulse(low, 2.14);
}
function coldConjunction({ random, sub, polar, hor, each, sides, o, line, u, pulse, crystal, ribbon, t, h, w, b, c }) {
	sides((i) => {
		crystal(polar(o, i * 2.19 * (1 - b), w, .21 * i), .73 * (1 - c), i * w);
		ribbon((f) => polar(o, i * 2.19 * (1 - b * f), w - 1.97 * (1 - f), .31 * i), .241 * (1 - c), 3.7, t);
	});
	each(26, (a, i) => {
		const fall = u(h, .54, .976);
		const q = hor(o, fall * (1.93 + 1.24 * random(i)), a, (1.27 * S$2(a * 3) - .23) * S$2(pi$2 * fall) - 2.34 * fall ** 2);
		crystal(q, .301 * S$2(fall * pi$2), a + fall * 6);
		line(q, sub(q, 0, .39 * S$2(pi$2 * fall), 0), .043, S$2(pi$2 * fall));
	});
	pulse(o, 2.02);
}
function tidalDance({ polar, each, o, globe, anchor, ribbon, t, w }) {
	anchor(o, 1.43);
	globe(polar(o, 2.02, w), .57);
	each(4, (_, i) => {
		ribbon((f) => polar(o, 2.11 - i * .15 + .14 * S$2(f * 9 + t), w - f * 4.21, .41 * S$2(f * 7 + i)), .219, 5, t + i);
		ribbon((f) => [
			(f - .5) * 6.47,
			.35 + .27 * S$2(7 * f + t + i),
			.61 * i
		], .163, 3, t + i);
	});
}
function skySail({ steps, each, sides, stroke, rail, column, quad, t, w, v, wx }) {
	sides((i) => column([
		2.44 * i,
		.17,
		0
	], .144, 4.54));
	const at = (x, y) => [
		(x - .5) * 4.88,
		.59 + y * 3.48 + .38 * S$2(x * pi$2) * v,
		2.21 * S$2(x * pi$2) * S$2(y * pi$2) * S$2(w + .17 * wx) + .12 * S$2(x * 21 + t * 3) * S$2(y * pi$2)
	];
	each(19, (_, i, f) => {
		stroke(steps, .029, .71, (n) => at(n, f));
		stroke(23, .029, .81, (n) => at(f, n));
		for (let j = 0; j < 20; j++) quad(at(f, j / 20), at(f + 1 / 19, j / 20), at(f + 1 / 19, (j + 1) / 20), at(f, (j + 1) / 20), 1.93);
	});
	sides((i) => rail((f) => at(f, i > 0 ? 1 : 0), .067, .6));
}
function meteorHeart({ random, hor, lerp, each, flare, globe, u, pulse, crystal, ribbon, t, h, b, c }) {
	const at = (f) => [
		-2.23 + 2.7 * f,
		5.1 - 4.47 * f,
		.37 * S$2(pi$2 * f)
	];
	const p = at(b);
	globe(p, .79 - .43 * b);
	each(16, (a, i) => {
		const g = u(h, .18 + .14 * random(i), .66);
		const q = hor(p, .91 + 1.87 * g, a + t, .57 * S$2(a * 4) + 2.26 * g - 2.37 * c);
		crystal(q, .41 * (1 - g * .86), a + t);
		ribbon((f) => lerp(q, at(b * (1 - .74 * f)), f), .181 * (1 - c), 5, t + i);
	});
	flare(p, 1.23);
	pulse([
		.47,
		.26,
		0
	], 2.65);
}
function heavensRim({ polar, lerp, each, line, gem, pulse, hoop, crystal, gear, t, w, b }) {
	const p = [
		-1.32 + 2.61 * b,
		4.22 - 3.01 * b,
		0
	];
	line([
		-1.9,
		5.03,
		0
	], [
		2.12,
		.18,
		0
	], .147);
	gear(p, 1.38, t * 1.85);
	hoop(p, 1.83, .057);
	each(12, (a, i) => {
		const q = polar(p, 1.62, a + w);
		crystal(q, .137, a);
		const j = polar(p, 1.62, a + w + tau$3 / 12);
		line(q, j, .023);
		gem(lerp(q, j, .5), .059);
	});
	pulse(p);
}
const omens = {
	61: markOfRebellion,
	62: quillOfTruth,
	63: wardensLaurel,
	64: sevenSeals,
	65: brokenCovenant,
	66: rayOfMercy,
	67: runicAccord,
	68: crystalArbiter,
	69: lawOfWeight,
	70: armillarySphere,
	71: risingSun,
	72: moonOfDusk,
	73: starfallThunder,
	74: coldConjunction,
	75: tidalDance,
	76: skySail,
	78: meteorHeart,
	79: heavensRim
};
//#endregion
//#region src/packs/vault/monuments.js
const { sin: S$1, cos: C$1, abs: A, PI: pi$1 } = Math, tau$2 = 2 * pi$1;
function earthenFangs({ random, hor, lerp, each, floor, spike, pulse, leaf, crystal, ribbon, t, b, c, kick }) {
	each(14, (a, i) => {
		const root = hor(floor, 2.14, a);
		const tip = hor([
			0,
			2.21 * b + .16 * kick,
			0
		], 2.42 - 2.27 * b, a + .18);
		leaf(root, tip, .344, {
			bend: .79 * C$1(a),
			roll: -a + .39,
			tone: 1.22 + .26 * random(i)
		});
		const point = lerp(root, tip, .47);
		spike(point, hor(point, .39, a, .69), .153);
	});
	crystal([
		0,
		2.27,
		0
	], .89 - .51 * c, t * .21);
	each(5, (a, i) => ribbon((f) => hor([
		0,
		2.18,
		0
	], .67 + f * 1.16, a + f * 3 + t, f * 1.83 * c), .17 * c, 2, t + i));
	pulse([
		0,
		2.21,
		0
	]);
}
function northernRampart({ random, sub, each, tube, u, pulse, leaf, crystal, ribbon, t, h, b }) {
	each(18, (a, i, f) => {
		const x = (f - .47) * 5.83, n = u(h, f * .48, .31 + .34 * f);
		const p = [
			x,
			.13 + (2.68 + 1.03 * random(i)) * n,
			.36 * S$1(i)
		];
		const root = [
			x,
			.08,
			p[2]
		];
		tube(root, p, .314 * n, .19 * n, {
			tone: 1.19 + .44 * random(i),
			edges: 6,
			twist: i
		});
		crystal(p, .31 * n, .26 * C$1(i), 1.81);
		leaf(root, sub(p, .49 * S$1(a), -.46 * n, .41), .219 * n, {
			bend: .17,
			roll: a,
			tone: 1.43
		});
	});
	ribbon((f) => [
		-2.8 + 5.66 * f,
		.25 + 2.61 * b + .28 * S$1(f * 7 + t),
		.29
	], .196 * b, 4, t);
	pulse([
		.11,
		2.81,
		0
	]);
}
function scarletWeb({ sub, hor, each, stroke, line, flare, u, pulse, rail, crystal, h, v, kick }) {
	const flight = u(h, .13, .56);
	const stretch = flight + .23 * kick;
	const web = (a, f) => hor([
		0,
		3.54 - 2.38 * stretch * (1 - f * f),
		0
	], 2.86 * f, a);
	each(14, (a) => {
		rail((f) => web(a, f), .025, .61, 17, 4);
		const root = web(a, 1);
		crystal(root, .186, -.38 * C$1(a));
		line(root, sub(root, 0, .81, .21), .034);
	});
	each(9, (_, i, f) => stroke(65, .043, .92, (x) => web(x * tau$2, (f + .07) * (.97 - .053 * S$1(14 * pi$1 * x) ** 2))));
	const p = [
		0,
		5.09 - 3.68 * flight - .53 * kick,
		0
	];
	crystal(p, .427, .24 * v, .93 + .56 * S$1(pi$1 * flight));
	flare(p, .93);
	pulse([
		0,
		1.36,
		0
	]);
}
function smithsClamp({ each, sides, tube, pedestal, pulse, plate, leaf, gear, t, b, kick }) {
	pedestal(2.16, .13);
	plate([
		0,
		1.55,
		0
	], .17, 1.21, .04, .62, .57);
	sides((i) => {
		const n = i * (2.49 - 1.91 * b + .12 * kick);
		plate([
			n,
			1.43,
			0
		], 1.27, .291, pi$1 / 2);
		gear([
			n + i * .46,
			1.59,
			-.34
		], .71, t * i, 12);
		tube([
			n,
			1.46,
			0
		], [
			3.1 * i,
			1.46,
			0
		], .16, .19, {
			tone: .59,
			edges: 9
		});
		each(7, (_, k, f) => leaf([
			n,
			.46 + 2.13 * f,
			0
		], [
			n - .43 * i,
			.53 + 2.13 * f,
			0
		], .131, {
			bend: .031,
			roll: .18
		}));
	});
	pulse([
		0,
		1.39,
		0
	]);
}
function lensTrap({ sub, polar, lerp, each, o, line, flare, tri, cycle, pulse, hoop, crystal, t, h, v, z, b }) {
	const center = [
		2.21 * z,
		2.11 + v,
		.38
	];
	each(5, (a, i) => {
		const p = polar(o, 2.13, a + t, .53 * C$1(2 * a + t));
		hoop(p, .624, .086, {
			start: 0,
			length: tau$2,
			tilt: .46 * S$1(t + a)
		});
		each(10, (g, j) => {
			const at = (f) => sub(p, .57 * C$1(f), .57 * S$1(f) * C$1(.46 * S$1(t + a)), .57 * S$1(f) * S$1(.46 * S$1(t + a)));
			tri(sub(p, 0, 0, .21), at(g), at(g + tau$2 / 10), 1.23 + .21 * S$1(j));
		});
		line(p, center, .071 * b, .91);
		flare(lerp(p, center, cycle(i * .13 + h * 3)), .72 * b, S$1(cycle(i * .13 + h * 3) * pi$1));
	});
	crystal(center, .41, .38 * v);
	flare(center, 1.57 * b);
	pulse(center);
}
function emberFault({ random, sub, hor, each, stroke, line, u, pulse, pivot, crystal, ribbon, t, h }) {
	const fissure = (f) => [
		-3.14 + 6.28 * f,
		.14,
		.27 * S$1(53 * f) + .17 * C$1(29 * f)
	];
	const reach = u(h, .05, .79);
	stroke(117, .162, .98, (f) => fissure(f * reach));
	each(24, (a, i, f) => {
		const from = fissure(f), n = u(reach, f - .08, f + .03) * (1 - u(reach, f + .13, f + .55));
		const tip = hor(from, .49, a, .32);
		line(from, tip, .073 * n);
		ribbon((x) => hor(from, .34 * x * S$1(x * 7 + t), a + x * 7 + 2 * t, x * n * (2.11 + 1.92 * random(i))), .221 * n, 4, t + i);
		crystal(sub(tip, 0, .54 * n), .28 * n, a);
	});
	pulse(fissure(u(pivot, .05, .79)), 2.41);
}
function thornBuds({ hor, lerp, each, spike, low, pulse, leaf, bloom, t, b, c }) {
	each(16, (a, i) => {
		const p = hor(low, 1.58, a);
		const tip = hor([
			0,
			3.64 * b,
			0
		], .29 + c * 1.91, a + .31 * t);
		leaf(p, tip, .244, {
			bend: .44 * C$1(a),
			roll: a
		});
		spike(lerp(p, tip, .57), hor(lerp(p, tip, .69), .32, a), .146);
	});
	bloom([
		0,
		3.11 * b,
		0
	], .14 + 1.72 * c, t, 12, .31 + .69 * c);
	pulse([
		0,
		3.16,
		0
	]);
}
function prisonShadow({ sub, hor, lerp, each, o, tube, pulse, crystal, ribbon, seal, t, w, b, kick }) {
	const R = 1.89 - 1.19 * b + .09 * kick;
	const at = (n) => sub(o, n & 1 ? R : -R, n & 2 ? R : -R, n & 4 ? R : -R);
	for (let i = 0; i < 8; i++) {
		crystal(at(i), .247, t * .27 + i);
		for (const j of [
			1,
			2,
			4
		]) if (!(i & j)) {
			const p = at(i), q = at(i ^ j);
			tube(p, q, .076, .076, {
				tone: .48,
				edges: 7
			});
			ribbon((f) => sub(lerp(p, q, f), .23 * S$1(pi$1 * f) * S$1(t + i), .29 * S$1(pi$1 * f) * C$1(t + j), .24 * S$1(f * 7)), .128, 3, t + j);
		}
	}
	crystal(o, .67, -t);
	each(3, (a, i) => ribbon((f) => hor(o, .51 + .16 * S$1(9 * f + t), a + f * 6 + t, (f - .5) * 1.24), .108 * b, 4, t + i));
	seal(o, .61, -w, .21);
	pulse(o);
}
function gustRings({ sub, hor, each, sides, arc, pin, cycle, low, pulse, ribbon, t, h, w }) {
	sides((i) => {
		const path = (g) => [
			3 * i * (1 - g) ** 3,
			.28 + 4.41 * g * g,
			.52 * S$1(g * 7 + w)
		];
		each(5, (_, j, f) => {
			const q = cycle(h * 1.75 + f);
			const p = path(q);
			arc(p, .54 + q * .58, 0, tau$2, {
				width: .11,
				brightness: S$1(pi$1 * q),
				tilt: pi$1 * .5 * q
			});
			pin(sub(p, .57 * C$1(7 * q + t), 0, .57 * S$1(7 * q + t)), .136 * S$1(pi$1 * q));
		});
		each(4, (a, j) => ribbon((f) => hor(path(f), .47 + .21 * f, a + f * 13 + t), .19, 3, t + j));
	});
	pulse(low);
}
function abyssalSink({ steps, hor, each, floor, stroke, gem, ring, anchor, low, pulse, ribbon, t, w, b, c }) {
	anchor([
		0,
		4.91 - 3.89 * b,
		.37 + .37 * b
	], 1.07);
	each(5, (a, i) => {
		const path = (f) => hor(floor, .37 + 2.11 * f, a + f * 7 + t * 1.41, .2 + 3.89 * f * f * (1 - .63 * c));
		ribbon(path, .29, 5, t + i);
		stroke(steps, .048, .87, path);
		each(7, (_, j, x) => gem(path(x), .069));
	});
	ring(low, 2.52, w);
	pulse([
		0,
		1.02,
		0
	], 2.11);
}
function throneOfRadiance({ each, sides, pedestal, pulse, plate, leaf, column, crown, t, a, b }) {
	pedestal(1.71, .15);
	plate([
		0,
		1.23,
		0
	], 1.24, .31, 0, .41, .79);
	each(9, (_, i, f) => {
		const x = (i - 4) * .31;
		const height = b * (3.25 - 1.13 * A(x));
		column([
			x,
			1.32,
			-.71
		], .167, height);
	});
	sides((i) => {
		plate([
			i * 1.13,
			.91,
			0
		], .76, .18, pi$1 / 2);
		leaf([
			i * 1.18,
			1.34,
			.66
		], [
			i * 1.68,
			2.69,
			.67
		], .27, { bend: .41 * i });
	});
	crown([
		0,
		3.64 + .26 * S$1(t),
		.27
	], 1.01 * a, b, t);
	pulse([
		0,
		3.87,
		0
	]);
}
function stormMuster({ sides, u, low, pulse, column, bolt, curtain, t, h, c }) {
	sides((i) => {
		column([
			2.31 * i,
			.08,
			0
		], .133, 4.48);
		curtain(i * 2.31, 2.37, 1.94, -1.47 * i, t);
		const power = u(h, .31 + .09 * i, .54 + .069 * i) * (1 - u(h, .71, .88));
		bolt([
			2.31 * i,
			4.53,
			0
		], [
			i * c,
			.29,
			0
		], .138 * power, t + i);
		bolt([
			2.31 * i,
			4.53,
			0
		], [
			.97 * i,
			5.67,
			0
		], .079 * power, t);
	});
	pulse(low, 2.32);
}
function nebularEdge({ random, sub, hor, each, o, line, sword, pulse, crystal, ribbon, t, b, c }) {
	sword(o, 0, 1.31);
	each(5, (a, i) => {
		const path = (f) => hor(o, (.2 + 3.16 * f) * (1 - .96 * b), a + 7 * f + t * 1.59, (f - .5) * 1.86);
		ribbon(path, .27 * (1 - .76 * b), 4, t + i);
		each(18, (_, j, f) => {
			const p = path(f);
			const r = (.041 + .089 * random(i * 18 + j)) * (1 - .76 * b);
			crystal(sub(p, 0, .21 * S$1(t + j) * (1 - b)), r, a);
		});
	});
	line(sub(o, 0, -1.2, .11), sub(o, 0, 2.31, .11), .116 * c);
	pulse(o);
}
function nightDiadem({ sub, hor, each, pulse, hoop, leaf, crystal, eye, t, b }) {
	eye([
		0,
		2,
		0
	], 1.87, b, t);
	each(11, (a) => {
		const p = hor([
			0,
			4.41,
			0
		], 1.68, a + t * .48);
		leaf(p, sub(p, 0, -1.23, .18), .271, {
			bend: .27 * C$1(a),
			roll: a,
			tone: 1.38
		});
		crystal(p, .24, a);
	});
	hoop([
		0,
		4.52,
		0
	], 1.67, .11, {
		start: 0,
		length: tau$2,
		tilt: pi$1 / 2
	});
	pulse([
		0,
		2.13,
		0
	]);
}
function contractRose({ sub, polar, each, o, u, cycle, pulse, leaf, bloom, seal, t, h, w, b }) {
	each(3, (_, i) => bloom(o, (2.21 - i * .52) * (.21 + .79 * u(h, .06 + i * .093, .48 + i * .13)), w * (i % 2 ? -1 : 1) + i * .55, 9 + i, .19 + .81 * b));
	each(21, (a, i, f) => {
		const q = cycle(h + f), p = polar(o, 3.29 * (1 - q), a + t * 1.51, .94 * C$1(a + w));
		leaf(p, sub(p, .33 * C$1(t + i), .51, .26), .146 * S$1(pi$1 * q), {
			bend: .19,
			roll: a + t
		});
	});
	seal(sub(o, 0, 0, 1.07), .64 * b, -t);
	pulse(o);
}
function pillarOfAges({ sub, hor, each, line, arc, gem, tube, u, low, pulse, hoop, t, h }) {
	each(8, (_, i, f) => {
		const p = [
			.27 * S$1(i + t),
			.24 + f * 5.1 * u(h, .21 * f, .46 + .32 * f),
			.23 * C$1(t - i)
		];
		const angle = t * (i % 2 ? -1 : 1), R = 1.22 - f * .53;
		tube(p, sub(p, 0, .41), R, R - .076, {
			tone: .44,
			edges: 9,
			twist: angle
		});
		tube(sub(p, 0, .41), sub(p, 0, .43), R - .076, 0, {
			tone: .29,
			edges: 9,
			twist: angle
		});
		hoop(p, R, .064, {
			start: angle,
			length: 5.71,
			tilt: pi$1 / 2
		});
		each(9, (a) => {
			const at = hor(p, R - .01, a + angle, .23);
			gem(at, .071);
			line(sub(at, 0, .17), sub(at, 0, -.17), .043, .89);
		});
		arc(sub(p, 0, .49), R * .91, angle, 5.91, {
			width: .083,
			brightness: .9,
			tilt: pi$1 / 2
		});
	});
	pulse(low);
}
function wingsOfReturn({ feather, sub, polar, lerp, each, sides, o, stroke, u, pin, pulse, rail, hoop, leaf, crystal, ribbon, t, h, w, b }) {
	sides((i) => {
		const arcAt = (f) => polar(sub(o, i * 1.16), 1.16, (i > 0 ? pi$1 : 0) + i * tau$2 * f);
		const arm = (f) => sub(o, i * (1.17 * f + .91 * f * f), .23 * S$1(f * pi$1) + 1.55 * f, .33 * S$1(3 * f));
		hoop(sub(o, i * 1.16), 1.16, .093, {
			start: w,
			length: tau$2 * (1 - b)
		});
		each(14, (_, n, f) => {
			const lift = u(h, .11 + .22 * f, .43 + .23 * f);
			const root = lerp(arcAt(f), arm(f), lift);
			const flutter = .13 * S$1(4 * f + t * 3) + .19 * S$1(6 * f + t * 1.6);
			const tip = sub(o, i * (1.31 + 2.49 * f + .31 * S$1(pi$1 * f)), -1.63 + 4.38 * f + flutter, -.84 * S$1(pi$1 * f));
			feather(root, lerp(arcAt(f + .086), tip, lift), (.168 + .061 * S$1(pi$1 * f)) * lift, .29 + .39 * f, i, t + n * .79);
		});
		rail((f) => arm(f * b), .087 * b, .59, 19);
		stroke(21, .067 * b, 1, (f) => sub(arm(f * b), 0, 0, .074));
		each(7, (_, n, f) => {
			const p = arm(f * b);
			crystal(sub(p, 0, 0, .13), .128 * b, i * .53);
			leaf(p, sub(p, i * .57 * b, -.41 * b, .33 * b), .156 * b, {
				bend: .106,
				roll: i * .17
			});
		});
		ribbon((f) => sub(arm(b * (1 - f)), i * (.18 + f * .42), .41 * S$1(pi$1 * f), -.19), .089 * b, 3, w);
	});
	hoop(o, .54, .051);
	crystal(sub(o, 0, 0, .19), .37, t * .31);
	pin(o, .29);
	pulse(o);
}
function eternalCrucible({ random, hor, each, sides, globe, pedestal, pulse, ribbon, crown, hammer, t, b, c }) {
	const squeeze = b - .77 * c;
	sides((i) => hammer([
		i * (2.86 - 1.91 * squeeze),
		1.36,
		0
	], i * pi$1 * .5, .92));
	globe([
		0,
		1.34,
		0
	], .58 - .18 * b + .31 * c);
	pedestal(1.18, .21);
	crown([
		0,
		2.17,
		0
	], 1.24 * b, c, t);
	each(11, (a, i) => ribbon((f) => hor([
		0,
		1.51,
		0
	], .43 + .64 * S$1(pi$1 * f), a + f * 4 + t * 2, f * (2.21 + .86 * random(i)) * b), .218 * b, 4, t + i));
	pulse([
		0,
		1.31,
		0
	], 2.34);
}
function cathedralOfLight({ sub, hor, each, o, floor, stroke, line, u, low, up, pulse, rail, crystal, ribbon, column, seal, t, h, w, b, c }) {
	each(10, (a, i) => {
		const p = hor(floor, 2.42, a);
		const height = 2.66 * u(h, .014 * i, .31 + .014 * i);
		column(p, .14, height);
		const rib = (f) => hor(sub(p, 0, height, 0), -2.42 * (1 - C$1(f * pi$1 * .5)), a, (5.19 - height) * S$1(f * pi$1 * .5));
		rail((f) => rib(f * b), .092 * b, .66, 26);
		stroke(26, .043, .91, (f) => sub(rib(f * b), 0, .094, 0));
		crystal(rib(b), .17 * b, a);
	});
	seal(o, 1.67 * b, w);
	crystal([
		0,
		5.12,
		0
	], .41 * b, w);
	each(6, (a) => ribbon((f) => hor(low, 1.52 - 1.37 * f, a + f * 4 + t, 4.56 * f), .188 * c, 2, w + a));
	line(low, up, .21 * c, .93);
	pulse([
		0,
		5.19,
		0
	]);
}
function finalInvestiture({ sub, hor, lerp, each, sides, o, line, sword, low, up, pulse, ribbon, column, seal, crown, curtain, t, a, b, c }) {
	sword([
		0,
		2.14 + .52 * a,
		0
	], pi$1 * (1 - b), 1.26);
	sides((i) => {
		curtain(2.44 * i, .89, 3.16, -1.31 * i, t);
		column([
			2.47 * i,
			.11,
			0
		], .164, 4.39);
		ribbon((f) => sub(lerp([
			2.44 * i,
			3.84,
			0
		], o, f), 0, .42 * S$1(f * pi$1), .62 * S$1(f * 7)), .26 * b, 3, i + t);
	});
	crown([
		0,
		4.36 - .61 * b,
		0
	], 1.03, .22 + b * .65, t);
	line(low, up, .39 * c, .66);
	seal(low, 1.89 * b, t, pi$1 * .5);
	each(8, (a, i) => ribbon((f) => hor(low, (1.81 - 1.36 * f) * c, a + f * 4 + t, 4.21 * f * c), .16 * c, 4, t + i));
	pulse(o, 2.64);
}
const monuments = {
	80: earthenFangs,
	81: northernRampart,
	82: scarletWeb,
	83: smithsClamp,
	84: lensTrap,
	85: emberFault,
	86: thornBuds,
	87: prisonShadow,
	88: gustRings,
	89: abyssalSink,
	90: throneOfRadiance,
	91: stormMuster,
	92: nebularEdge,
	93: nightDiadem,
	94: contractRose,
	95: pillarOfAges,
	96: wingsOfReturn,
	97: eternalCrucible,
	98: cathedralOfLight,
	99: finalInvestiture
};
//#endregion
//#region src/packs/vault/variants.js
const variants = {
	...relics,
	...mechanisms,
	...arsenal,
	...omens,
	...monuments
};
//#endregion
//#region src/packs/vault/index.js
const { sin: S, cos: C, PI: pi, min: min$2, max: max$2 } = Math, tau$1 = 2 * pi;
const cycle = (x) => x - Math.floor(x);
const u = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
const sub = (p, x = 0, y = 0, z = 0) => [
	p[0] + x,
	p[1] + y,
	p[2] + z
];
const polar = (p, R, a, z = 0) => sub(p, R * C(a), R * S(a), z);
const hor = (p, R, a, y = 0) => sub(p, R * C(a), y, R * S(a));
const lerp = (p, b, x) => [
	p[0] + (b[0] - p[0]) * x,
	p[1] + (b[1] - p[1]) * x,
	p[2] + (b[2] - p[2]) * x
];
const each = (n, fn) => {
	for (let i = 0; i < n; i++) fn(i * tau$1 / n, i, i / n);
};
const sides = (fn) => {
	fn(-1);
	fn(1);
};
const o = [
	0,
	2.52,
	0
];
const floor = [
	0,
	.065,
	0
];
function vault(group, r) {
	const hero = r.reliquaryMode ? reliquary(group, r) : r.variant === 32 ? royalPrism(group, r) : null;
	const k = r.variant ?? 0;
	const buffers = surfaces(group, r);
	const { uni, detail, steps, globe, corona } = buffers;
	const random = (i) => {
		const x = S(i * 118.31 + (r.seed ?? r.id) % 104729 * .07887) * 43758.5453;
		return x - Math.floor(x);
	};
	const seed = random(0) * tau$1;
	const alternate = r.seed != null && r.seed !== r.id;
	const bias = alternate ? (random(51) - .5) * .51 : 0;
	group.rotation.y = alternate ? (random(91) - .5) * .74 : 0;
	uni.grain.value = seed;
	const kit = {
		uni,
		corona,
		detail,
		steps,
		random,
		seed,
		k,
		sub,
		polar,
		hor,
		lerp,
		each,
		sides,
		o,
		floor,
		globe,
		u,
		cycle
	};
	const writer = geometry(kit, buffers, r.loop);
	Object.assign(kit, writer);
	Object.assign(kit, props(kit));
	const pivot = focusOf(k), hit = vaultHits[k];
	function pulse(p, R = 1.5) {
		const { h, flare } = kit;
		if (hit) recoil(kit, p, (h - pivot) * r.duration, R, hit[1]);
		else {
			uni.spark.value.set(...p);
			const glow = Math.exp(-((h - pivot) ** 2) * 119);
			flare(p, R * (1 + glow * .54), glow * 1.12);
		}
	}
	const scene = variants[k];
	kit.pulse = pulse;
	kit.pivot = pivot;
	return (time, wx = 0, wz = 0) => {
		const h = r.loop ? cycle(time / r.duration) : min$2(1, max$2(0, time / r.duration));
		const t = r.loop ? tau$1 * h : time;
		const life = r.loop ? 1 : u(h, 0, .127) * (1 - u(h, .825, 1));
		uni.life.value = life;
		uni.now.value = t;
		uni.phase.value = h;
		uni.force.value.set(wx, wz);
		uni.spark.value.set(0, 2.47, 0);
		uni.strength.value = 0;
		uni.age.value = -1;
		writer.begin();
		const w = tau$1 * h;
		const approach = u(h, pivot * .42, pivot), release = u(h, pivot, min$2(.94, pivot + .283));
		kit.t = t;
		kit.h = h;
		kit.w = w;
		kit.v = S(w);
		kit.z = C(w);
		kit.wx = wx;
		kit.wz = wz;
		kit.a = u(h, .025, pivot * .58);
		kit.b = approach + bias * approach * (1 - approach);
		kit.c = release - bias * release * (1 - release);
		kit.d = u(h, .73, .96);
		kit.lag = h - pivot;
		kit.kick = h < pivot ? 0 : S((h - pivot) * 36) * Math.exp(-12 * (h - pivot));
		if (hero) hero(t, wx, wz, kit);
		else scene?.(kit);
		writer.finish();
	};
}
//#endregion
//#region src/packs/vault/projection.js
function project(matrix, positions, index, target) {
	const x = positions[index], y = positions[index + 1], z = positions[index + 2];
	const depth = x * matrix[2] + y * matrix[6] + z * matrix[10] + matrix[14];
	target[index] = x * matrix[0] + y * matrix[4] + z * matrix[8] + matrix[12];
	target[index + 1] = x * matrix[1] + y * matrix[5] + z * matrix[9] + matrix[13] - .26 * depth;
	target[index + 2] = depth;
}
function faces(geometry, points, out) {
	const { drawRange, index, attributes } = geometry;
	const indices = index?.array, tones = attributes.shading?.array;
	const count = Math.min(drawRange.count, index?.count ?? attributes.position.count);
	for (let j = 0; j < count; j += 3) {
		const a = indices ? indices[j] * 3 : j * 3, b = indices ? indices[j + 1] * 3 : a + 3, c = indices ? indices[j + 2] * 3 : a + 6;
		const x = points[b] - points[a], y = points[b + 1] - points[a + 1], z = points[b + 2] - points[a + 2];
		const i = points[c] - points[a], k = points[c + 1] - points[a + 1], l = points[c + 2] - points[a + 2];
		const nz = x * k - y * i;
		if (Math.abs(nz) < 4e-5) continue;
		const nx = y * l - z * k, ny = z * i - x * l, glow = tones?.[j * 2] ?? .69;
		const value = Math.abs((-.43 * nx + .71 * ny + .46 * nz) / Math.hypot(nx, ny, nz)) + .21 * Math.abs(glow);
		out.push({
			points,
			a,
			b,
			c,
			depth: points[a + 2] + points[b + 2] + points[c + 2],
			value
		});
	}
}
function drawLights(ctx, geometry, points, base, [dark, mid, hot]) {
	const amount = geometry.attributes.amount.array, ids = geometry.index.array;
	for (let i = 0; i < geometry.drawRange.count / 6; i++) {
		const a = i * 6, b = a + 6;
		if (ids[a] === ids[a + 1]) continue;
		const w = Math.abs(amount[i * 8 + 1]), light = amount[i * 8 + 3];
		if (light < 0) {
			const x = (points[a] + points[b]) / 2, y = (points[a + 1] + points[b + 1]) / 2;
			if (w < .001) continue;
			const grad = ctx.createRadialGradient(x, y, 0, x, y, w);
			grad.addColorStop(0, hot);
			grad.addColorStop(.24, mid + "65");
			grad.addColorStop(1, dark + "00");
			ctx.fillStyle = grad;
			ctx.globalAlpha = base * Math.min(.71, -light);
			ctx.fillRect(x - w, y - w, 2 * w, 2 * w);
		} else {
			ctx.globalAlpha = base * Math.min(.83, light * .67);
			ctx.lineWidth = Math.max(.009, w * .59);
			ctx.strokeStyle = light > .9 ? hot : mid;
			ctx.beginPath();
			ctx.moveTo(points[a], points[a + 1]);
			ctx.lineTo(points[b], points[b + 1]);
			ctx.stroke();
		}
	}
}
function vaultProjection() {
	let key, group, animate;
	const surfaces = [], lights = [], buffers = /* @__PURE__ */ new WeakMap();
	function dispose() {
		if (group) disposeTree(group);
		key = group = animate = void 0;
		surfaces.length = lights.length = 0;
	}
	function collect(mesh) {
		if (!mesh.isMesh || !mesh.visible || mesh.isInstancedMesh) return;
		const g = mesh.geometry;
		if (g.isInstancedBufferGeometry || g.type === "PlaneGeometry") return;
		const { position, amount } = g.attributes, source = position.array, matrix = mesh.matrixWorld.elements;
		let points = buffers.get(mesh);
		if (!points || points.length < source.length) {
			points = new Float64Array(source.length);
			buffers.set(mesh, points);
		}
		if (amount) {
			for (let j = 0; j < g.drawRange.count; j += 6) project(matrix, source, j, points);
			lights.push({
				geometry: g,
				points
			});
			return;
		}
		const length = g.index ? source.length : Math.min(source.length, g.drawRange.count * 3);
		for (let j = 0; j < length; j += 3) project(matrix, source, j, points);
		faces(g, points, surfaces);
	}
	function draw(ctx, s, t, wx, wz) {
		const identity = [
			s.id,
			s.variant,
			s.reliquaryMode,
			s.seed,
			s.style,
			s.duration,
			s.loop,
			s.quality,
			s.density,
			s.turbulence,
			...s.colors
		].join("|");
		if (identity !== key) {
			const next = new Group();
			let update;
			try {
				update = vault(next, {
					...s,
					lod: 3
				});
			} catch (error) {
				disposeTree(next);
				throw error;
			}
			dispose();
			group = next;
			animate = update;
			key = identity;
		}
		animate(t, wx, wz);
		group.updateMatrixWorld();
		const base = ctx.globalAlpha, [dark, mid, hot] = s.colors;
		surfaces.length = lights.length = 0;
		group.traverse(collect);
		ctx.globalCompositeOperation = "source-over";
		surfaces.sort((a, b) => a.depth - b.depth);
		for (const { points, a, b, c, value } of surfaces) {
			ctx.beginPath();
			ctx.moveTo(points[a], points[a + 1]);
			ctx.lineTo(points[b], points[b + 1]);
			ctx.lineTo(points[c], points[c + 1]);
			ctx.closePath();
			ctx.fillStyle = value > .969 ? hot : value > .54 ? mid : dark;
			ctx.fill();
		}
		ctx.globalCompositeOperation = "lighter";
		for (const { geometry, points } of lights) drawLights(ctx, geometry, points, base, s.colors);
	}
	draw.dispose = dispose;
	return draw;
}
//#endregion
//#region src/packs/vault/royalPrismFlat.js
const spectra = [
	"#ff467c",
	"#ff9040",
	"#ffe568",
	"#38ffcc",
	"#34b5ff",
	"#b561ff"
];
function drawRoyalPrism(ctx, s, time, wx = 0, wz = 0) {
	const { sin: S, cos: C, PI: pi, min, max } = Math, tau = 2 * pi;
	const t = time * 5.2 / (s.duration || 5.2);
	if (t <= 0 || t >= 5.2) return;
	const [ink, gem, warm] = s.colors;
	const film = s.style === "cinematic", cel = s.style === "toon", detail = (s.lod ?? 0) < 2;
	const sat = (x) => max(0, min(1, x));
	const phase = (a, b) => {
		const u = sat((t - a) / (b - a));
		return u * u * (3 - 2 * u);
	};
	const flash = (x, d) => Math.exp(-((t - x) ** 2) / (d * d));
	const base = ctx.globalAlpha * phase(.01, .4) * (1 - phase(4.38, 5.19));
	const rise = phase(.02, .84), tail = phase(4.21, 5.13), lock = phase(.81, 1.72), hit = phase(1.16, 1.42);
	const h = 1.16 + 1.24 * rise + .109 * S(t * 2.24) + .19 * hit - .66 * tail;
	const scale = .13 + .87 * rise - .76 * tail + .072 * flash(1.37, .19);
	const impact = flash(1.26, .15) + .37 * flash(1.72, .1) + .67 * flash(3.9, .18);
	const pulse = phase(3.88, 4.98);
	const random = (i) => {
		const x = S(i * 13.47 + (s.seed ?? 2733) * .1) * 35714.379;
		return x - Math.floor(x);
	};
	ctx.save();
	function fill(c, a = 1) {
		ctx.fillStyle = c;
		ctx.globalAlpha = base * sat(a);
		ctx.fill();
	}
	function stroke(c, a = 1, w = .02) {
		ctx.strokeStyle = c;
		ctx.globalAlpha = base * sat(a);
		ctx.lineWidth = w;
		ctx.stroke();
	}
	function ring(cx, cy, rx, ry, { angle = 0, color, alpha, width = .02 }) {
		ctx.beginPath();
		ctx.ellipse(cx, cy, rx, ry, angle, 0, tau);
		stroke(color, alpha, width);
	}
	function path(points) {
		ctx.beginPath();
		for (const p of points) ctx.lineTo(...p);
	}
	function glint(cx, cy, radius, color, alpha) {
		if (radius <= .002 || alpha <= 0) return;
		const paint = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
		paint.addColorStop(0, "#ffffff");
		paint.addColorStop(.14, color);
		paint.addColorStop(1, color + "00");
		ctx.beginPath();
		ctx.arc(cx, cy, radius, 0, tau);
		fill(paint, alpha);
	}
	function gradient(x, y, a, b, tones) {
		const g = ctx.createLinearGradient(x, y, a, b);
		for (let i = 0; i < tones.length; i++) g.addColorStop(i / (tones.length - 1), tones[i]);
		return g;
	}
	const gold = gradient(-1, 0, 1, .05, [
		"#855028",
		"#f7a940",
		"#ffefae",
		"#ae6332",
		"#ffe492",
		"#b55e2c"
	]);
	ctx.globalCompositeOperation = "lighter";
	glint(0, h, 2.52, gem, .26 + .21 * impact);
	ring(0, h, 2.1, 2.1, {
		angle: 0,
		color: gem,
		alpha: .37 * lock,
		width: .018
	});
	if (pulse > 0) ring(0, h, .71 + pulse * 3.67, .71 + pulse * 3.67, {
		angle: 0,
		color: "#9cebff",
		alpha: pulse * (1 - pulse) * 2,
		width: .032
	});
	for (const z of [.48, .54]) ring(0, .15, 3.1 * z, .5 * z, {
		angle: 0,
		color: warm,
		alpha: .67
	});
	const beam = phase(.24, 1.21) * (1 - phase(3.52, 4.07));
	const contact = (h - 1.42) * phase(.38, 1.26);
	if (beam > .001) {
		const column = gradient(-.31, 0, .31, 0, [
			gem + "00",
			gem,
			"#f1ffff",
			gem,
			gem + "00"
		]);
		path([
			[-.31, .1],
			[.31, .1],
			[.18, contact],
			[-.18, contact]
		]);
		fill(column, .44 * beam);
		path([[0, .12], [0, contact]]);
		stroke("#fff7d9", beam, .048);
		glint(0, .13, .61, gem, .82 * beam);
	}
	for (let id = 0; id < 6; id++) {
		const side = id < 3 ? -1 : 1, row = Math.abs(id - 2.5) - .5;
		const g = phase(1.86 + .084 * (row + .5), 2.52 + .084 * (row + .5));
		const fly = sat((t - 3.23 - .061 * (row + .5)) / .58) ** 2;
		if (g < .01 || fly > .99) continue;
		const angle = (.91 - .525 * row) * g + .72 * (1 - g) + .034 * S(t * 3 + row * 2);
		const cs = C(angle), sn = S(angle);
		const xy = (f, x) => {
			const d = .78 + (2.98 + .27 * row) * f * g + 6.6 * fly;
			const y = .17 * row - .14 - .51 * S(pi * f) * g + (.19 + .078 * S(pi * f)) * (1 - f ** 2.25) * min(1, f * 9) * x;
			return [side * (d * cs - y * sn), h + .22 + d * sn + y * cs];
		};
		const a = g * (1 - fly);
		const curve = (x) => Array.from({ length: detail ? 33 : 15 }, (_, j) => xy(j / (detail ? 32 : 14), x));
		const color = spectra[id], center = curve(0), upper = curve(1);
		path(center);
		stroke(color, a * .13, .68);
		path(upper.concat(curve(-1).reverse()));
		fill(color, a * .72);
		stroke(color, a, .039);
		path(upper.concat(curve(.32).reverse()));
		fill("#feffff", a * .47);
		path(center);
		stroke("#e7ffff", a, .026);
		path(curve(-1.28));
		stroke(color, a * .51, .015);
		if (detail) {
			path(Array.from({ length: 34 }, (_, j) => xy(.12 + j * .017, .31 * S(j * .86))));
			stroke("#ffefbb", a * .84, .016);
		}
		glint(...xy(.98, 0), .21, color, .7 * a);
	}
	ctx.globalCompositeOperation = "source-over";
	ctx.save();
	ctx.translate(0, h);
	ctx.scale(scale, scale);
	ctx.rotate(.095 * S(t * 1.89));
	const spin = t * .72 + rise * 1.41 + phase(3.4, 4.91) * 1.82;
	const jewel = (a, r, y) => [r * C(a), y - .09 * r * S(a)];
	for (let i = 0; i < 10; i++) {
		const a = spin + i * tau / 10, b = a + tau / 10;
		if (S((a + b) * .5) < 0) continue;
		const p = jewel(a, .88, .18), q = jewel(b, .88, .18), m = jewel((a + b) * .5, .64, .82);
		const c = jewel(a, .39, 1.22), d = jewel(b, .39, 1.22);
		const bright = .5 + .5 * C(a * 2.4 + spin);
		const face = (points, tone) => {
			path(points);
			ctx.closePath();
			fill(tone, .98);
			stroke("#bcdaff", .51, .012);
		};
		face([
			p,
			q,
			[0, -1.62]
		], gradient(p[0], p[1], 0, -1.62, [
			ink,
			bright > .47 ? gem : "#4c6ec7",
			bright > .71 ? "#eafbff" : "#8bbfff",
			ink
		]));
		face([
			p,
			q,
			m
		], bright > .55 ? gem : ink);
		face([
			p,
			m,
			c,
			jewel(a - .1 * pi, .64, .82)
		], gradient(c[0], c[1], p[0], p[1], [gem, ink]));
		face([
			c,
			m,
			d
		], bright > .51 ? "#5ea1e9" : gem);
		face([
			c,
			d,
			[0, 1.72]
		], gradient(0, .97, 0, 1.72, [
			ink,
			gem,
			"#cafaff"
		]));
	}
	ctx.translate(0, .67 * (1 - lock));
	const at = (a, r, y) => [r * C(a), y - r * .13 * S(a)];
	for (let i = 0; i < 10; i++) {
		const a = spin - t * .37 + i * tau / 10;
		if (S(a) < 0) continue;
		const z = at(a, i % 2 ? 1 : 1.13, i % 2 ? .67 : .99);
		path([
			at(a - .17, .97, .22),
			z,
			at(a + .17, .97, .22)
		]);
		fill(gold);
		path([at(a, .98, .18), z]);
		stroke("#ffe7a4", .92, .025);
		glint(...z, .115, "#53d4ff", .96);
		if (i % 2 === 0) {
			path([
				at(a - .15, .97, .16),
				at(a, .55, -.65),
				at(a + .15, .97, .16)
			]);
			fill(gold);
		}
	}
	const arc = (y) => Array.from({ length: 33 }, (_, i) => at(pi * i / 32, .97, y));
	path(arc(.32).concat(arc(.115).reverse()));
	fill(gold);
	stroke("#ffe098", .96, .024);
	for (let i = 0; i < 22; i++) {
		const a = i * pi / 22;
		path([at(a, .97, .14), at(a + .061, .97, .28)]);
		stroke("#662c19", .77, .018);
	}
	ctx.restore();
	ctx.globalCompositeOperation = "lighter";
	for (const side of [-1, 1]) ring(0, h, 1.62 * scale, .52 * scale, {
		angle: side * (.83 + .24 * S(t)),
		color: warm,
		alpha: .68,
		width: .017
	});
	glint(0, h - 1.42, .84, warm, hit * (1 - tail) * .73 + impact);
	glint(0, h + 1.28, .6, "#74eeff", .52 * rise);
	const n = Math.max(16, Math.round((film && detail ? 340 : 124) * (s.density ?? 1)));
	for (let i = 0; i < n; i++) {
		let age = (random(i) + t * .29) % 1;
		const angle = random(i + 101) * tau + t * .74;
		let r = .47 + 2.42 * random(i + 5), y = 4.67 * age;
		if (i % 3 === 0) {
			age = sat((t - (i % 2 === 0 ? 1.26 : 3.9)) / 1.31);
			r = .58 + 3.16 * age;
			y = h + r * S(angle) + 1.36 * age - 3.91 * age * age;
		}
		const x = r * C(angle) + .131 * (wx + .2 * wz) * age * age;
		const b = (.009 + .019 * random(i + 8)) * S(age * pi);
		if (b < .001 || y < 0) continue;
		ctx.beginPath();
		ctx.ellipse(x, y, b, b * (cel ? 1 : 1.76), angle, 0, tau);
		fill(i % 2 ? warm : "#a9ecff", .72);
	}
	ctx.restore();
}
//#endregion
//#region src/packs/vault/flat.js
function drawVault(ctx, s, t, wx, wz, kit) {
	if (s.markStyle === "vault-prism") return drawRoyalPrism(ctx, s, t, wx, wz);
	let project = kit.state.get("vault");
	if (!project) kit.state.set("vault", project = vaultProjection());
	project(ctx, s, t, wx, wz);
}
//#endregion
//#region src/packs/vault/direction.js
const { sin: sin$1, cos, PI: PI$1, max: max$1, min: min$1, exp } = Math;
const tau = 2 * PI$1;
const atGround = /* @__PURE__ */ new Set([
	3,
	5,
	9,
	16,
	18,
	23,
	29,
	35,
	40,
	41,
	45,
	47,
	50,
	57,
	69,
	73,
	78,
	81,
	85,
	89,
	91
]);
const overhead = /* @__PURE__ */ new Set([
	0,
	5,
	6,
	9,
	10,
	16,
	18,
	29,
	34,
	45,
	47,
	50,
	51,
	53,
	54,
	55,
	58,
	66,
	77,
	80,
	82,
	85,
	86,
	87,
	89,
	95
]);
const wide = /* @__PURE__ */ new Set([
	3,
	7,
	10,
	13,
	23,
	24,
	29,
	31,
	40,
	64,
	32,
	34,
	37,
	41,
	42,
	45,
	47,
	55,
	57,
	59,
	60,
	66,
	70,
	71,
	73,
	75,
	77,
	78,
	79,
	81,
	88,
	89,
	91,
	94,
	97,
	92,
	96,
	98,
	99
]);
const tallSettle = /* @__PURE__ */ new Set([
	23,
	29,
	40,
	45,
	57,
	73,
	79,
	81,
	89,
	91
]);
const wideOffset = /* @__PURE__ */ new Set([45, 79]);
const midOffset = /* @__PURE__ */ new Set([
	23,
	40,
	57,
	64,
	81
]);
const ease$1 = (q, a, b) => {
	const f = max$1(0, min$1(1, (q - a) / (b - a)));
	return f * f * (3 - 2 * f);
};
function follow(k, p) {
	const u = focusOf(k), b = ease$1(p, .42 * u, u), c = ease$1(p, u, min$1(.94, u + .283)), w = p * tau;
	switch (k) {
		case 5: return [-2.65 + 5.14 * b - 4.23 * c, 2.38 + .53 * sin$1(w)];
		case 7: return [2.91 * cos(w), 3.29 - cos(.5 * PI$1 * cos(w)) * (1.23 + .32 * sin$1(w))];
		case 8: return [-2.51 + 5.02 * b, 2.49];
		case 13: return [1.36 * sin$1(w), 2.43 + .41 * sin$1(w) ** 2];
		case 16: return [1.89 * cos(tau * ease$1(p, .09, .68)), 1.57];
		case 18: return [0, 3.71 - 2.83 * b + 1.35 * c];
		case 32: return [0, 1.16 + 1.24 * ease$1(p, .004, .161) + .19 * ease$1(p, .22, .273)];
		case 41: return [-2.84 + 3.53 * b, 4.83 - 4.21 * b];
		case 42: return [-1.07 - .82 * ease$1(p, .14, .53) + 5.69 * ease$1(p, .53, .78), 2.52];
		case 56: return [(p - .5) * 6.1, 2.13 + .56 * sin$1(p * 6)];
		case 62: return [-2.41 + 4.82 * b, 2.52 + .39 * sin$1(b * 18)];
		case 71: return [0, .24 + 2.33 * b];
		case 78: return [-2.23 + 2.7 * b, 5.1 - 4.47 * b];
		case 84: return [2.21 * cos(w), 2.1 + sin$1(w)];
		case 89: return [0, 4.91 - 3.87 * b];
		default: return [0, atGround.has(k) ? 1.06 : 2.46];
	}
}
function vaultFrame(s, p) {
	const k = s.variant, peak = focusOf(k), q = tau * p;
	const lead = ease$1(p, .01, peak), pull = ease$1(p, peak - .03, min$1(.99, peak + .29));
	const home = ease$1(p, .73, 1);
	const weight = s.loop ? .5 - .5 * cos(q) : lead * (1 - home);
	const angle = (k % 2 ? 1 : -1) * (.18 + .21 * sin$1(k * 2.7) ** 2) * (s.loop ? sin$1(q) : sin$1(q - 1.42));
	const elevate = overhead.has(k);
	const pitch = (elevate ? .47 : .19) + (elevate ? .22 : .083) * cos(q + .57);
	const [x, y] = follow(k, p);
	const settle = tallSettle.has(k) ? 2.84 : atGround.has(k) ? 1.93 : 2.48;
	const focus = settle + (y - settle) * .32 + (s.loop ? .09 * sin$1(q) : .13 * weight);
	const push = s.loop ? weight : lead - .92 * pull - .08 * home;
	const distance = (wide.has(k) ? 12.94 : 11.35) - (wide.has(k) ? .91 : 1.43) * push + (wideOffset.has(k) ? .74 : midOffset.has(k) ? .62 : 0);
	const lens = 37.8, r = distance * cos(pitch), aim = [
		.24 * x,
		focus,
		0
	];
	return {
		eye: [
			aim[0] + r * sin$1(angle),
			focus + distance * sin$1(pitch),
			r * cos(angle)
		],
		aim,
		lens,
		bank: .023 * sin$1(q),
		rush: vaultHits[k] ? .19 * lead * (1 - pull) : 0,
		half: distance * Math.tan(lens * PI$1 / 360)
	};
}
function vaultLight(s, p) {
	const k = s.variant, phase = focusOf(k), [x, y] = follow(k, p);
	const strength = s.loop ? 1 : ease$1(p, 0, .13) * (1 - ease$1(p, .81, 1));
	const age = (p - phase) * s.duration;
	const charge = s.loop ? .5 - .5 * cos(tau * p) : exp(-age * age * 2.9);
	const flash = vaultHits[k] && age >= 0 ? exp(-6 * age) : 0;
	return {
		point: [
			x,
			y,
			.42
		],
		power: (8 + 11 * charge + 29 * flash) * strength,
		reach: 10.4
	};
}
//#endregion
//#region src/packs/vault/camera.js
const { sin, PI, min, max } = Math;
const ease = (t, a, b) => {
	const u = min(1, max(0, (t - a) / (b - a)));
	return u * u * (3 - 2 * u);
};
const prismDuration = 5.2;
const shots = (s) => s.markStyle === "vault-prism" ? [
	[0, "Above the core"],
	[1.26 / prismDuration, "Contact"],
	[1.72 / prismDuration, "Crown orbit"],
	[3.26 / prismDuration, "Blade pursuit"],
	[3.9 / prismDuration, "Explosion view"]
] : (s.phases ?? vaultPhases(s.variant, s.loop)).map(([at], i) => [at, [
	"Establish",
	"Track",
	"Focus",
	"Withdraw"
][i]]);
function trackPrism(frame, time, reach) {
	const lock = ease(time, .87, 1.6) * (1 - ease(time, 3.26, 3.94));
	frame.yaw += .34 * reach * sin(PI * ease(time, 1.26, 3.26));
	frame.aim += .71 * reach * lock;
	frame.zoom -= .16 * reach * lock;
	frame.rush = .46 * reach * sin(PI * ease(time, 3.26, 3.9));
}
function move(state, frame, phase, _travel, _gate, _sign, reach) {
	if (state.markStyle === "vault-prism") trackPrism(frame, phase * prismDuration, reach);
}
function push(s, local, drift, smooth, cutoff) {
	if (s.markStyle !== "vault-prism") return null;
	const lock = smooth(cutoff(local, 0, 1.26)) * (1 - smooth(cutoff(local, 3.26, 4.35)));
	return {
		zoom: .121 * drift * lock,
		yaw: .05 * drift * lock
	};
}
//#endregion
//#region src/packs/vault/runtime.js
var runtime_default = definePackRuntime({
	key: "vault",
	kinds: [defineRuntime({
		kind: "vault",
		render: vault,
		look: { cycle: true },
		flat: drawVault,
		camera: {
			story: true,
			rail: true,
			shots,
			frame: vaultFrame,
			light: vaultLight,
			move,
			push
		},
		loopRestart: true,
		windClock: (s, t) => s.loop ? Math.sin(2 * Math.PI * t * (s.energy ?? 1) * (s.rate ?? 1) / s.duration) : t
	})]
});
//#endregion
export { runtime_default as default };
