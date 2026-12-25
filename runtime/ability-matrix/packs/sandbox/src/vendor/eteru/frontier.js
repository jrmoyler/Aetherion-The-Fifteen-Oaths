/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { A as sat, r as fxMaterial } from "./material.js";
import { r as lcg } from "./rng.js";
import { n as frontierScore, t as forceStage } from "./forceScore.js";
import { n as pushStripQuad } from "./ribbon.js";
import { n as set3, r as set4, t as scoreBatch } from "./scoreGeometry.js";
import * as T from "three";
//#region src/shared/frontier/craft.js
const { sin: sin$3, cos: cos$3, PI: PI$3, max: max$4, min: min$3, abs: abs$1, atan2 } = Math, tau$3 = PI$3 * 2;
const gate = (u, a, b) => T.MathUtils.smoothstep(u, a, b);
const life = (u, start, end) => max$4(1e-5, gate(u, start, start + 6) * (1 - gate(u, end - 11, end)));
function rigidParts(fine) {
	const batch = scoreBatch({
		position: 3,
		metalPart: 2
	}), steps = [], frames = [];
	const temp = new T.Object3D(), v = new T.Vector3(), cache = /* @__PURE__ */ new Map();
	let body = -1;
	function bone(fn) {
		body = frames.length;
		const obj = new T.Object3D();
		frames.push(obj.matrix);
		steps.push((t) => {
			fn(obj, t);
			obj.updateMatrix();
		});
	}
	function part(key, build, [metal, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0]) {
		if (!cache.has(key)) cache.set(key, build());
		const g = cache.get(key), src = g.attributes.position;
		temp.position.set(x, y, z);
		temp.rotation.set(rx, ry, rz);
		temp.scale.set(w, h, d);
		temp.updateMatrix();
		const offset = batch.reserve(src.count);
		const { position, metalPart } = batch.data, indices = batch.index;
		for (let k = 0; k < src.count; k++) {
			v.fromBufferAttribute(src, k).applyMatrix4(temp.matrix);
			set3(position, offset + k, v.x, v.y, v.z);
			metalPart[2 * (offset + k)] = body;
			metalPart[2 * (offset + k) + 1] = metal;
			if (!g.index) indices.push(offset + k);
		}
		if (g.index) for (const k of g.index.array) indices.push(offset + k);
	}
	const box = (...a) => part("box", () => new T.BoxGeometry(1, 1, 1), a);
	const band = (...a) => part("band", () => new T.CylinderGeometry(1, 1, 1, fine ? 12 : 7), a);
	const stud = (...a) => part("stud", () => new T.IcosahedronGeometry(1, 0), a);
	const rim = (radius, width, metal, x = 0, y = 0, z = 0) => part("rim" + radius + ":" + width, () => new T.TorusGeometry(radius, width, fine ? 7 : 4, fine ? 72 : 36), [
		metal,
		x,
		y,
		z
	]);
	function bolt() {
		band(4, -.92, 0, 0, .056, 1.8, .056, 0, 0, PI$3 / 2);
		for (const x of [
			-1.76,
			-1.62,
			-.51,
			-.39
		]) band(1, x, 0, 0, .083, .073, .083, 0, 0, PI$3 / 2);
		part("head", () => new T.CylinderGeometry(.002, .17, .58, 4), [
			0,
			-.29,
			0,
			0,
			1,
			1,
			1,
			0,
			0,
			-PI$3 / 2
		]);
		for (const s of [-1, 1]) {
			box(2, -.33, s * .054, .063, .48, .027, .039, 0, 0, -s * .2);
			box(1, -1.42, s * .108, 0, .47, .093, .017, 0, 0, -s * .18);
			if (fine) for (let k = 0; k < 6; k++) box(2, -1.65 + k * .059, s * (.16 - k * .012), .012, .013, .112, .017, 0, 0, -s * .52);
		}
	}
	return {
		bone,
		box,
		band,
		stud,
		rim,
		bolt,
		fine,
		batch,
		steps,
		frames,
		cache
	};
}
function ricochet({ bone, bolt }) {
	bone((obj, t) => {
		const u = gate(t, 14, 31), h = min$3(1, max$4(0, (t - 32) / 19));
		obj.position.set(-4 + 4 * u + 2.34 * h, 3.9 - 1.66 * u - 2.16 * h + 4.4 * h * (1 - h), .4 * (1 - u) + .06 + 4 * h * (1 - h));
		obj.rotation.z = t < 31 ? -.392 : atan2(2.24 - 8.8 * h, 2.34);
		obj.scale.setScalar(.87 * life(t, 9, 83));
	});
	bolt();
}
function gauntlets({ bone, box, band, stud }) {
	for (const s of [-1, 1]) {
		bone((obj, t) => {
			const travel = gate(t, 7, 25), kick = gate(t, 41, 57);
			obj.position.set(s * (3.25 - 2.97 * travel + (s > 0 ? 2.54 * kick : 1.04 * kick)), 2.12 + travel * .1 + (s > 0 ? .51 : -.67) * kick, .27);
			obj.rotation.set(-.36, s < 0 ? .29 : PI$3 - .29, .17 * s - s * kick * .56);
			obj.scale.setScalar(life(t, 2, 88));
		});
		box(4, -.47, 0, 0, 1.09, .71, .67);
		for (let j = 0; j < 4; j++) {
			const x = -1.24 + j * .268;
			band(0, x, 0, 0, .63 - j * .059, .28, .59 - j * .05, 0, 0, PI$3 / 2);
			band(1, x - .132, 0, 0, .66 - j * .059, .046, .62 - j * .05, 0, 0, PI$3 / 2);
			for (const z of [-1, 1]) {
				stud(2, x, .03, z * (.592 - .05 * j), .063, .063, .057);
				stud(0, x, z * .54, 0, .13, .31 - j * .057, .091, .13, .26, .41);
			}
		}
		for (let j = 0; j < 4; j++) {
			const y = .32 - .222 * j;
			box(0, .045, y, .08, .42, .192, .79);
			box(1, .216, y, .08, .079, .153, .65);
			stud(0, .082, y, .425, .153, .107, .116);
			stud(2, .221, y, .435, .047, .044, .036);
		}
		box(1, -.092, .216, .486, .46, .206, .24, 0, .15, -.67);
	}
}
function crossbow({ bone, bolt, box, stud }) {
	bone((o, t) => {
		o.position.set(-2.85 + 5.7 * max$4(0, min$3(1.33, (t - 31) / 22)), 2.1, .94);
		o.scale.setScalar(1.21 * life(t, 4, 71));
	});
	bolt();
	bone((o, t) => {
		o.position.set(-2.82, 2.11, -.06);
		o.scale.setScalar(life(t, 0, 65));
		o.rotation.x = -.8;
	});
	box(4, -.51, 0, 0, 2.41, .21, .33);
	for (const s of [-1, 1]) {
		for (let j = 0; j < 6; j++) {
			const u = (j + .5) / 6;
			box(j % 3 === 0 ? 1 : 4, -.73 + .66 * sin$3(u * PI$3), 0, s * u * 1.89, .23, .22, .464, 0, s * .77 * cos$3(u * PI$3));
		}
		stud(1, -.72, 0, s * 1.9, .14, .13, .16);
	}
	for (const [x, at] of [[1, 45], [2.34, 52]]) for (const s of [-1, 1]) {
		bone((o, t) => {
			const u = gate(t, at, at + 23);
			o.position.set(x + .87 * u, 2.1 + s * (.87 + .47 * u) - u * .64, 0);
			o.rotation.set(.16 * s, .64 + .35 * u, -u * .92 * s);
			o.scale.setScalar(life(t, 3, 83));
		});
		box(0, 0, 0, 0, .24, 1.72, 1.38);
		for (const z of [-.61, .61]) {
			box(1, 0, .02, z, .29, 1.74, .083);
			for (const y of [-.68, .7]) stud(2, -.16, y, z, .061, .061, .061);
		}
		box(1, 0, s * .76, 0, .28, .09, 1.42);
	}
}
function stoneHeap({ bone, stud }) {
	bone((o, t) => o.scale.setScalar(life(t, 0, 94)));
	for (let j = 0; j < 16; j++) {
		const a = j * 2.39, k = 1 - j / 17;
		stud(j % 3 ? 5 : 3, cos$3(a) * (.32 + k * .56), .19 + .57 * (1 - k), .38 + sin$3(a) * .67, .43 + k * .49, .48 + 1.23 * k, .69, a * .15, .46, -.27 * cos$3(a));
	}
	stud(5, 0, .71, .22, 1.01, 2.24, 1.46, 0, .48, -.17);
}
function tethers({ bone, bolt, stud, rim }, i, strokes) {
	const arms = strokes.filter((s) => i === 43 ? s.t === 4 : i === 46 ? s.t === 18 : i === 41 || i === 82 || s.kind === 1);
	for (const arm of arms.slice(0, 7)) {
		const { t, dt, fn } = arm;
		bone((o, u) => {
			const k = max$4(0, min$3(1, (u - t) / dt)), p = fn(k), q = fn(min$3(.999, k) + .001);
			o.position.set(...p);
			o.rotation.set(.24 * u, .36, atan2(q[1] - p[1], q[0] - p[0]));
			o.scale.setScalar(life(u, t - 1, t + dt + 10) * (i === 41 ? .81 : 1));
		});
		if (i === 41 || i === 82) bolt();
		else if (i === 46) stud(3, 0, 0, 0, .69, .74, .59);
		else {
			const size = i === 43 ? .5 : .31;
			stud(0, 0, 0, 0, size, size, size);
			rim(size * .95, .034, 1);
			for (let j = 0; j < 8; j++) {
				const a = j * PI$3 / 4;
				stud(i === 43 ? 2 : 1, cos$3(a) * size, sin$3(a) * size, 0, .15, .06, .062, 0, 0, a);
			}
		}
	}
}
function wheels({ bone, box, band, stud, rim }, i) {
	for (const s of i === 48 ? [-1, 1] : [-1]) {
		bone((o, t) => {
			const u = gate(t, 34, 57);
			o.position.set(s * 1.56 * (1 - u), i === 47 ? 1 : 1.62 + .62 * u, .11);
			o.rotation.set(.04, .27 * s, .129 * t * s);
			o.scale.setScalar(life(t, 0, i === 47 ? 38 : 68));
		});
		if (i === 47) {
			band(4, 0, 0, 0, .96, 1.31, .96, PI$3 / 2);
			for (const z of [-.61, .62]) rim(.94, .057, 1, 0, 0, z);
		} else {
			rim(1.33, .102, 0);
			rim(1.23, .047, 1);
			for (let j = 0; j < 12; j++) {
				const a = j * tau$3 / 12;
				box(4, .59 * cos$3(a), .59 * sin$3(a), 0, 1.27, .063, .13, 0, 0, a);
				stud(0, 1.43 * cos$3(a), 1.43 * sin$3(a), 0, .41, .13, .064, 0, 0, a + .36);
			}
		}
		stud(1, 0, 0, .13, .26, .26, .35);
	}
}
function armillary({ bone, box, stud, rim, fine }) {
	for (let j = 0; j < 5; j++) {
		const radius = 2.06 - .078 * j;
		bone((o, t) => {
			const u = gate(t, 43, 59);
			o.position.set(0, 2.24 - .38 * u, 0);
			o.rotation.set(j + .11 * sin$3(t * .06 + j) + u * .57, 0, .21 * j + .41 * u, "ZXY");
			o.scale.setScalar(life(t, 4 + 4 * j, 78 - 1.5 * j));
		});
		rim(radius, .049, 1);
		rim(radius - .088, .017, 2);
		const n = fine ? 44 : 22;
		for (let k = 0; k < n; k++) {
			const a = tau$3 * k / n, x = cos$3(a), y = sin$3(a);
			box(k % 4 ? 1 : 2, x * (radius - .11), y * (radius - .11), 0, k % 4 ? .13 : .24, .038, .045, 0, 0, a);
			if (k % 11 === 0) stud(1, x * radius, y * radius, 0, .142, .142, .142);
		}
	}
	bone((o, t) => {
		o.position.set(0, 2.24, 0);
		o.rotation.z = t * .056;
		o.scale.setScalar(life(t, 13, 69));
	});
	rim(.69, .069, 1);
	rim(.57, .019, 2);
	stud(0, 0, 0, 0, .46, .46, .46);
	for (let j = 0; j < 12; j++) {
		const a = tau$3 * j / 12;
		stud(j % 2 ? 1 : 2, .77 * cos$3(a), .77 * sin$3(a), 0, j % 2 ? .28 : .65, .106, .1, 0, 0, a);
	}
}
const propsByVariant = /* @__PURE__ */ new Map([
	[1, ricochet],
	[24, gauntlets],
	[44, crossbow],
	[77, stoneHeap],
	[91, armillary],
	[41, tethers],
	[43, tethers],
	[46, tethers],
	[82, tethers],
	[47, wheels],
	[48, wheels]
]);
function contacts({ bone, box, stud, rim, band, fine }, i, hits, wards) {
	for (const [t, o, rad, n, angle] of wards.slice(0, 6)) {
		if (i === 24) continue;
		bone((a, u) => {
			a.position.set(o[0], o[1], o[2] - .34);
			a.rotation.y = (i === 1 ? -.61 : .16) + .31 * gate(u, t + 26, t + 50);
			a.rotation.z = angle;
			a.scale.setScalar(rad * life(u, t, t + 53));
		});
		band(0, 0, 0, 0, .94, .13, .94, PI$3 / 2);
		rim(.9, .061, 1);
		rim(.704, .017, 2);
		rim(.31, .038, 1);
		stud(1, 0, 0, .11, .286, .286, .22);
		for (let j = 0; j < n * 2; j++) {
			const a = tau$3 * j / (n * 2);
			box(j % 2 ? 1 : 2, .552 * cos$3(a), .552 * sin$3(a), .078, .41, .026, .034, 0, 0, a);
			stud(1, .812 * cos$3(a), .812 * sin$3(a), .08, .054, .054, .061);
		}
	}
	for (const [t, o, power] of hits.filter((h) => h[1][1] < .3).slice(0, 9)) {
		bone((a, u) => {
			const k = life(u, t, t + 46);
			a.position.set(o[0], .022, o[2]);
			a.scale.set(power * k, power * k * (.5 + .52 * gate(u, t, t + 6) * (1 - gate(u, t + 8, t + 19))), power * k);
		});
		for (let j = 0; j < (fine ? 27 : 13); j++) {
			const a = j * 2.39996, u = .41 + j % 8 / 7;
			stud(j % 4 ? 5 : 3, u * cos$3(a), .024, u * sin$3(a), .32, .08 + .14 * abs$1(cos$3(7 * a)), .41, a * .09, a, .24 * sin$3(a));
		}
	}
}
function mountCraft(group, r, uniforms, shared, { hits, wards, strokes }) {
	const variant = r.variant ?? r.id - 3001;
	const parts = rigidParts((r.lod || 0) < 2 && r.quality !== "eco");
	const build = variant >= 30 && variant <= 39 ? tethers : propsByVariant.get(variant);
	try {
		build?.(parts, variant, strokes);
		contacts(parts, variant, hits, wards);
	} finally {
		for (const source of parts.cache.values()) source.dispose();
		parts.cache.clear();
	}
	const { batch, steps, frames } = parts;
	if (!frames.length) return;
	const g = batch.finish();
	while (frames.length < 24) frames.push(new T.Matrix4());
	const mat = fxMaterial({
		uniforms: {
			...uniforms,
			frames: { value: frames }
		},
		side: T.DoubleSide,
		transparent: true,
		forceSinglePass: true,
		depthWrite: true,
		vertex: shared + `
      attribute vec2 metalPart;
      uniform mat4 frames[${frames.length}];
      void main(){
        vec4 mv=modelViewMatrix*frames[int(metalPart.x)]*vec4(position,1.);
        v=vec4(mv.xyz,metalPart.y);
        localStone=position;
        gl_Position=projectionMatrix*mv;
      }`,
		fragment: shared + `
      void main(){
        vec3 n=normalize(cross(dFdx(v.xyz),dFdy(v.xyz))+1.e-8);
        vec2 uv=localStone.xy+localStone.z*vec2(.71,.32);
        float grain=noise2(uv*16.);
        float detail=noise2((uv+grain*.053)*vec2(79.,123.));
        float burnish=noise2(uv*vec2(4.,96.));
        float key=sat(dot(n,normalize(vec3(-.62,.73,.41))));
        float fresnel=pow(1.-abs(n.z),2.6);
        float rim=sat(dot(n,normalize(vec3(.71,.76,.32))));
        float spec=pow(sat(dot(n,normalize(vec3(-.53,.61,.77)))),12.);
        vec3 base=vec3(.108,.151,.22);
        if(v.w==1.)base=vec3(.48,.232,.053);
        if(v.w==2.)base=tip*.62+accent*.43;
        if(v.w==3.)base=vec3(.24,.138,.07);
        if(v.w==4.)base=vec3(.161,.064,.021);
        if(v.w==5.)base=vec3(.06,.072,.097);
        vec3 col=base*(.29+1.4*key+.56*rim)*(.56+.42*grain+.39*detail);
        if(v.w<3.)col+=mix(base,tip,.5)*(.033+.48*pow(rim,5.)+.54*fresnel+1.66*spec)*(.39+.75*burnish);
        else col+=accent*.25*rim*rim*detail+vec3(.06)*grain*grain;
        if(v.w==2.)col+=tip*.59;
        if(mode==3.)col=floor(col*8.+.39)/8.;
        gl_FragColor=vec4(col,ending());
      }`
	});
	const mesh = new T.Mesh(g, mat);
	mesh.name = "Frontier · forged parts";
	mesh.frustumCulled = false;
	mesh.renderOrder = 4;
	group.add(mesh);
	return (phase) => {
		for (const fn of steps) fn(phase);
	};
}
//#endregion
//#region src/shared/frontier/primitives.js
const { PI: PI$2, cos: cos$2, sin: sin$2, max: max$3, round: round$2 } = Math, tau$2 = 2 * PI$2;
const angularSamples = [
	1,
	1,
	.78,
	.62
];
const smoothSamples = [
	1.64,
	1.22,
	.78,
	.47
];
const corners = [
	[-1, -1],
	[1, -1],
	[1, 1],
	[-1, 1]
];
const layout = {
	position: 3,
	coord: 3,
	launch: 4,
	event: 4
};
function contour(sides) {
	return Array.from({ length: sides }, (_, j) => {
		const angle = tau$2 * j / sides + PI$2 * .25;
		return [cos$2(angle), sin$2(angle)];
	});
}
const outlines = {
	3: contour(3),
	4: contour(4),
	5: contour(5),
	6: contour(6)
};
function fragments(chips, random) {
	return function solid(time, p, velocity, width, type = 0, life = 54) {
		const salt = random(), sides = type === 4 ? 4 : type === 3 ? 3 : type === 1 ? 6 : 5;
		const base = chips.reserve(2 * sides + (type === 4 ? 0 : 1));
		const { position, coord, launch, event } = chips.data;
		const y = max$3(.032, p[1]), outline = outlines[sides];
		function emit(vertex, u, h, v) {
			set3(position, vertex, p[0], y, p[2]);
			set3(coord, vertex, u, h, v);
			set4(launch, vertex, velocity[0], velocity[1], velocity[2], salt);
			set4(event, vertex, time, life, width, type);
		}
		for (let j = 0; j < sides; j++) {
			const point = outline[j], k = base + 2 * j, next = base + (j + 1) % sides * 2;
			for (let edge = 0; edge < 2; edge++) {
				const radial = type === 4 ? 1 : (edge ? type === 1 ? .44 : .51 : .93) * (.72 + random() * .42);
				const height = type === 4 ? edge : edge ? .74 + random() * .2 : random() * .09;
				emit(k + edge, point[0] * radial, height, point[1] * radial);
			}
			chips.index.push(k, next, k + 1, next, k + 1, next + 1);
			if (j > 0 && j < sides - 1) chips.index.push(base, k, next, base + 1, k + 1, next + 1);
		}
		if (type !== 4) {
			const top = base + sides * 2;
			emit(top, .08, 1.14, -.11);
			for (let j = 0; j < sides; j++) chips.index.push(top, base + 2 * j + 1, base + 2 * ((j + 1) % sides) + 1);
		}
	};
}
function billboards(flecks, random) {
	return function puff(time, origin, velocity, size, role = 0, life = 34) {
		const base = flecks.reserve(4), salt = random(), rotation = random();
		const { position, coord, launch, event } = flecks.data;
		const y = max$3(.032, origin[1]);
		for (let j = 0; j < 4; j++) {
			const point = corners[j], vertex = base + j;
			set3(position, vertex, origin[0], y, origin[2]);
			set3(coord, vertex, point[0], point[1], salt);
			set4(launch, vertex, velocity[0], velocity[1], velocity[2], rotation);
			set4(event, vertex, time, life, size, role);
		}
		flecks.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
	};
}
function ribbons(lines, { forged, water, lod, random, strokes }) {
	return function path(t, dt, w, fn, { kind = 0, persist = 23, div = 42 } = {}) {
		if (forged && w > .065 && kind < 5 && kind !== 2) strokes.push({
			t,
			dt,
			w,
			fn,
			kind
		});
		if (water && (kind === 0 || kind === 4)) {
			kind = 5;
			w *= 2.6;
			persist = 34;
		}
		const n = max$3(3, round$2(div * (div <= 16 ? angularSamples : smoothSamples)[lod])), salt = random();
		let p = fn(0), prev = p;
		for (let j = 0; j <= n; j++) {
			const u = j / n, q = j < n ? fn((j + 1) / n) : p;
			const k = lines.reserve(2), dx = q[0] - prev[0], dy = q[1] - prev[1], dz = q[2] - prev[2];
			const { position, coord, launch, event } = lines.data;
			for (let side = 0; side < 2; side++) {
				const vertex = k + side;
				set3(position, vertex, p[0], max$3(.032, p[1]), p[2]);
				set3(coord, vertex, u, side ? 1 : -1, salt);
				set4(launch, vertex, dx, dy, dz, kind);
				set4(event, vertex, t, dt, w, persist);
			}
			if (j < n) pushStripQuad(lines.index, k);
			prev = p;
			p = q;
		}
	};
}
function frontierPrimitives(context) {
	const lines = scoreBatch(layout), flecks = scoreBatch(layout), chips = scoreBatch(layout);
	return {
		lines,
		flecks,
		chips,
		path: ribbons(lines, context),
		puff: billboards(flecks, context.random),
		solid: fragments(chips, context.random)
	};
}
//#endregion
//#region src/shared/frontier/tools.js
const { PI: PI$1, sin: sin$1, cos: cos$1, max: max$2, min: min$2, round: round$1 } = Math, tau$1 = 2 * PI$1;
function curves(path, { stage, random, lod }) {
	const { plus, ring, mix, bend } = stage;
	function arc(time, from, to, { x = 0, y = 0, z = .36, width = .17, duration = 18, kind = 0 } = {}) {
		path(time, duration, width, bend(from, to, [
			x,
			y,
			z
		]), {
			kind,
			persist: kind === 1 ? 36 : 23
		});
	}
	function line(time, from, to, width = .12, duration = 13, kind = 0) {
		path(time, duration, width, (u) => mix(from, to, u), {
			kind,
			persist: 26,
			div: 12
		});
	}
	function circle(time, center, radius, { tilt = 0, duration = 20, width = .12, kind = 0 } = {}) {
		const sn = sin$1(tilt), cs = cos$1(tilt);
		path(time, duration, width, (u) => {
			const a = u * tau$1;
			return plus(center, radius * cos$1(a), radius * sin$1(a) * sn, radius * sin$1(a) * cs);
		}, {
			kind,
			persist: 31,
			div: 66
		});
	}
	function spiral(time, from, to, r1, r2, { turns = 1.7, duration = 30, width = .11, kind = 0, angle = 0 } = {}) {
		path(time, duration, width, (u) => ring(mix(from, to, u), angle + u * tau$1 * turns, r1 + (r2 - r1) * u), {
			kind,
			persist: 32,
			div: round$1(46 * max$2(1, Math.abs(turns)))
		});
	}
	function zap(t, p, q, m = 1) {
		const controls = [];
		for (let j = 0; j <= 16; j++) {
			const a = j === 0 || j === 16 ? 0 : m;
			controls.push(plus(mix(p, q, j / 16), (random() - .5) * a * .66, (random() - .5) * a * .48, (random() - .5) * a * .44));
		}
		path(t, 10, .055 * m, (u) => controls[min$2(16, round$1(u * 16))], {
			kind: 3,
			persist: 21,
			div: 16
		});
		if (lod < 2) for (let j = 3; j <= 14; j += 4) {
			const o = controls[j], p2 = plus(o, random() * 1.25 - .625, random() * .8 - .52, random() - .5);
			arc(t + j * .6, o, p2, {
				x: .19,
				y: -.13,
				z: .14,
				width: .026,
				duration: 8,
				kind: 3
			});
		}
	}
	return {
		arc,
		line,
		circle,
		spiral,
		zap
	};
}
function impacts$1({ path, puff, solid }, { arc, line, spiral }, context) {
	const { variant, hits, wards, forged, prism, psy, lod, quality, random, stage } = context;
	const { C, G, many, plus, ring, face, mix } = stage;
	const rock = (t, p, v, w = .43, life = 49) => solid(t, p, v, w, prism ? 3 : psy ? 4 : 1, life);
	function dust(t, o, d = [
		0,
		.34,
		0
	], power = 1, n = 14) {
		const count = max$2(2, round$1(n * quality));
		for (let j = 0; j < count; j++) {
			const a = random() * tau$1, x = random() * power;
			puff(t + random() * 5, plus(o, .17 * cos$1(a), .12, .17 * sin$1(a)), plus(d, x * cos$1(a), random() * .87 * power, x * sin$1(a)), (.21 + .55 * random()) * power, 1, 25 + random() * 24);
		}
	}
	function hit(t, o = G, m = 1, axis = [
		0,
		0,
		0
	]) {
		if (forged) hits.push([
			t,
			o,
			m
		]);
		const low = o[1] < .3;
		puff(t - .6, o, [
			0,
			0,
			0
		], m * .94, 2, 17);
		puff(t, o, [
			0,
			0,
			0
		], m * 1.52, low ? 3 : 4, 24);
		const n = round$1((low ? 72 : 62) * quality * m);
		for (let j = 0; j < n; j++) {
			const a = random() * tau$1, z = random() * 2 - 1, R = Math.sqrt(1 - z * z), speed = (1 + random() * 6.2) * m;
			const v = plus(axis, cos$1(a) * R * speed, (low ? Math.abs(z) + .22 : z + .35) * speed, sin$1(a) * R * speed);
			puff(t + random() * 3.5, o, v, .008 + random() * .023, 0, 12 + random() * 24);
			if (j % 5 === 0) solid(t + random() * 3, o, v.map((x) => .74 * x), (.03 + .091 * random()) * m, 0, 30 + random() * 24);
		}
		dust(t, o, axis.map((x) => .21 * x), .84 * m, low ? 16 : 6);
	}
	function fissure(t, p, q, s = 1) {
		const pts = Array.from({ length: 15 }, (_, j) => plus(mix(p, q, j / 14), s * .23 * (random() - .5), 0, s * .32 * (random() - .5)));
		path(t, 13, .057 * s, (u) => pts[round$1(u * 14)], {
			kind: 2,
			persist: 49,
			div: 14
		});
		for (let j = 2; j < 13; j += 4) {
			dust(t + j, pts[j], [
				0,
				.27,
				0
			], .67 * s, 5);
			if (lod < 2) line(t + j, pts[j], plus(pts[j], .64 * s * (random() - .5), 0, .8 * s * (random() - .5)), .029, 9, 2);
		}
	}
	function burst(t, p = G, m = 1) {
		hit(t, p, m);
		many(7, (a) => fissure(t + 2, p, ring(p, a + .22 * random(), m * (.98 + random())), .82 * m));
	}
	function wall(t, o = C, radius = 1.64, n = 6, tilt = 0) {
		if (forged) wards.push([
			t,
			o,
			radius,
			n,
			tilt
		]);
		many(n, (a, j) => {
			const p = face(o, a + tilt, radius, -.21), q = face(o, a + tau$1 / n + tilt, radius, -.21);
			line(t + 2 * j, p, q, .059, 10, 1);
			line(t + j, o, p, .107, 12, 4);
			arc(t + j + 6, p, q, {
				z: .7,
				width: .105,
				duration: 11,
				kind: 4
			});
		});
		puff(t + 6, o, [
			0,
			0,
			0
		], radius, 4, 36);
	}
	function roar(t, p, q, m = 1) {
		line(t, p, q, .38 * m, 13);
		many(7, (a) => arc(t, p, q, {
			x: .66 * cos$1(a) * m,
			y: .75 * sin$1(a) * m,
			z: .47 * sin$1(a),
			width: .043 * m,
			duration: 17,
			kind: 3
		}));
		hit(t + 15, q, m);
	}
	const lasso = (t, p, q, h = 1.05, dt = 25) => path(t, dt, .082, (u) => {
		const v = mix(p, q, u), a = u * 4 * PI$1, r = h * sin$1(PI$1 * u);
		return plus(v, .1 * r * cos$1(a), r * sin$1(a), r * cos$1(a));
	}, {
		kind: 1,
		persist: 31,
		div: 76
	});
	const eddy = (t, p, h, rad, dir = 1) => many(3, (a) => spiral(t, p, plus(p, 0, h), .23, rad, {
		turns: dir * 1.6,
		duration: 38,
		width: .14,
		angle: a
	}));
	function slide(t, p, q, dt = 20) {
		line(t, p, q, .09, dt, 2);
		for (let j = 0; j < 7; j++) dust(t + dt * j / 7, mix(p, q, j / 7), [
			0,
			.62,
			0
		], .7, 5);
	}
	const panel = (t, p, h = 3) => {
		if (variant !== 44 || !forged) solid(t, p, [
			0,
			h,
			0
		], .82, 1, 60);
	};
	return {
		rock,
		dust,
		hit,
		fissure,
		burst,
		wall,
		roar,
		lasso,
		eddy,
		slide,
		panel
	};
}
function frontierTools(batches, context) {
	const { path, puff, solid } = batches;
	const paths = curves(path, context);
	const { arc, line, circle, spiral, zap } = paths;
	const actions = impacts$1(batches, paths, context);
	return {
		...context.stage,
		path: (time, duration, width, curve, kind = 0, persist, div) => path(time, duration, width, curve, {
			kind,
			persist,
			div
		}),
		arc: (time, from, to, x = 0, y, z, width, duration, kind) => arc(time, from, to, {
			x,
			y,
			z,
			width,
			duration,
			kind
		}),
		line,
		circle: (time, center, radius, tilt = 0, duration, width, kind) => circle(time, center, radius, {
			tilt,
			duration,
			width,
			kind
		}),
		spiral: (time, from, to, r1, r2, turns = 1.7, duration, width, kind, angle) => spiral(time, from, to, r1, r2, {
			turns,
			duration,
			width,
			kind,
			angle
		}),
		zap,
		puff,
		solid,
		...actions,
		random: context.random
	};
}
//#endregion
//#region src/shared/frontier/wakes.js
const { PI, cos, sin, abs, min: min$1, max: max$1, hypot, round } = Math, tau = 2 * PI;
function trails({ path, puff, solid }, { water, element, strokes, fine, quality, random, stage }) {
	const stone = element === "Earth", fire = element === "Fire";
	const { plus } = stage;
	const limit = min$1(strokes.length, fine ? 36 : 20);
	for (let i = 0; i < limit; i++) {
		const { t, dt, w, fn, kind } = strokes[i];
		const start = fn(0), end = fn(1), span = hypot(...end.map((x, j) => x - start[j]));
		const count = max$1(4, round(quality * (water ? 57 : fire ? 26 : kind === 1 ? 10 : 17)));
		const curl = random() * tau;
		for (let j = 0; j < count; j++) {
			const u = (j + random()) / count, p = fn(u);
			const v = fn(min$1(1, u + .02)).map((x, k) => x - p[k]), speed = 1 / max$1(.005, hypot(...v));
			const force = random() * 2.2 + .65;
			const direction = v.map((x, k) => x * speed * force + (random() - .5) * (water ? 4.6 : 2.1) + (k === 1 ? water ? 2.54 : fire ? 2.1 : 1.13 : 0));
			puff(t + u * dt, p, direction, (.013 + .023 * random()) * (water ? 1.57 : 1), water ? 5 : 0, 15 + random() * 18);
			if (j % 5 === 0) puff(t + u * dt, p, direction.map((x) => x * .18), .18 + .31 * random(), 1, 18 + random() * 17);
			if (stone && j % 6 === 0) solid(t + u * dt, p, direction, .046 + .077 * random(), 0, 26);
		}
		if (span < .7 || kind === 1) continue;
		const width = water ? .65 : fire ? .48 : .12 + w * .91;
		path(t + 1, dt * 1.07, width, (u) => plus(fn(u), 0, .09 * sin(u * 8 + curl), -.047), {
			kind: water ? 5 : 6,
			persist: 28,
			div: 30
		});
		for (let j = 0; j < (water ? 5 : fine ? 2 : 1); j++) {
			const a = curl + j * 2.39;
			path(t + random() * 4, dt + random() * 2, .019 + random() * .048, (u) => {
				const b = u * 8 + a, d = width * (.32 + .24 * sin(u * PI)) * sin(u * PI);
				return plus(fn(u), cos(b) * d, sin(b) * d, cos(b) * d);
			}, {
				kind: water ? 5 : 7,
				persist: 28,
				div: 28
			});
		}
	}
}
function impacts({ path, puff }, dust, { hits, fine, random, stage }) {
	const { ring, plus } = stage;
	for (const [t, o, m] of hits) {
		if (o[1] < .3) {
			puff(t, o, [
				0,
				0,
				0
			], m * 2.23, 6, 47);
			for (let j = 0; j < (fine ? 10 : 5); j++) {
				const a = j * 2.39996;
				dust(t + 2, ring(o, a, m * .58), [
					1.9 * cos(a),
					.25,
					1.9 * sin(a)
				], m * .69, 3);
			}
		}
		for (let j = 0; j < (fine ? 16 : 8); j++) {
			const a = j * 2.4, d = m * (.72 + random() * 1.34);
			const x = d * cos(a), y = o[1] < .3 ? abs(d * sin(a)) : d * sin(a);
			path(t + random() * 3, 9 + random() * 8, .02 + .07 * random(), (u) => plus(o, u * x, u * y + .38 * sin(PI * u), .62 * u * sin(a * 7)), {
				kind: 7,
				persist: 16,
				div: 12
			});
		}
	}
}
function wedge({ path, puff }, dust, { quality, random, stage }) {
	const { both } = stage;
	both((s) => {
		for (let j = 0; j < 7; j++) {
			const a = j * .34 + s * .32;
			path(23 + j * 1.64, 34, .64 - j * .052, (u) => [
				s * (.12 + 3.41 * u + .6 * sin(PI * u)),
				2.29 * (1 - u) + .28 + sin(PI * u) * (1.14 + .95 * sin(a + 4 * u) + .18 * s),
				1.33 * u + .31 * j + .53 * sin(u * tau + a)
			], {
				kind: 5,
				persist: 39,
				div: 59
			});
			for (let k = 0; k < round(31 * quality); k++) {
				const u = random(), v = s * (1.2 + random() * 2.93);
				puff(25 + j + u * 22, [
					s * (.22 + u * 2.43),
					2.13 - u * 1.62,
					1.12 + u
				], [
					v,
					1.86 + random() * 4.25,
					random() * 2
				], .013 + .063 * random(), 5, 42);
			}
		}
		dust(39, [
			s * 1.67,
			.24,
			1.21
		], [
			s * 1.6,
			1.13,
			.34
		], 1.29, 28);
		puff(49, [
			s * 2,
			.13,
			1.34
		], [
			0,
			0,
			0
		], 2.42, 3, 44);
	});
}
function frontierWakes(batches, dust, context) {
	trails(batches, context);
	impacts(batches, dust, context);
	if (context.variant === 77) wedge(batches, dust, context);
}
//#endregion
//#region src/shared/frontier/shaders.js
const chips = [`
    float f=sat(age),id=launch.w,size=event.z;
    vec3 axis=launch.xyz;
    vec3 q=coord;
    localStone=coord;
    if(event.w<.5){
      float dt=f*event.y*.025;
      q.y=(q.y-.5)*(1.61+id);
      q.xz=rotate2(id*5.79+dt*9.)*q.xz;
      q.yz=rotate2(dt*4.68+id*8.)*q.yz;
      p+=axis*dt;
      p.y-=5.64*dt*dt;
      if(p.y<.0)p.y=.12*abs(p.y);
      p.xz+=gust*.015*dt;
      p+=q*size*(1.-smoothstep(.58,1.,f));
    }else{
      vec3 k=normalize(axis+vec3(.001,.001,0.));
      vec3 h=normalize(cross(k,abs(k.z)<.88?vec3(0,0,1):vec3(1,0,0)));
      vec3 b=cross(h,k);
      float u=smoothstep(0.,.29,f)*(1.-smoothstep(.71,1.,f));
      if(event.w>3.5){
        q.y=(q.y-.5)*1.41;
        q.yz=rotate2(id*2.7+time*1.1)*q.yz;
        q.xz=rotate2(id*2.4+time*.94)*q.xz;
        p+=q*size*u+axis*(u+.04*sin(7.*time+id));
      }else{
        p+=(q.y*axis+(h*q.x+b*q.z)*size)*u;
      }
    }
    vec4 mv=modelViewMatrix*vec4(p,1.);
    v=vec4(p,f);l=vec4(event.w,id,q.y,q.x);
  `, `
    vec3 n=normalize(cross(dFdx(v.xyz),dFdy(v.xyz))+vec3(.0000001));
    float face=.51+.47*dot(n,normalize(vec3(.29,.83,.44)));
    // Bind fracture and colour detail to a shard's unrotated coordinates.
    vec2 uv=localStone.xy+localStone.z*vec2(.47,.68)+l.y*5.;
    float grain=noise2(uv*8.);
    #if FORCE_DETAIL
      float dust=noise2(uv*32.+grain);
      grain=mix(grain,dust,.36);
    #endif
    float edge=pow(1.-abs(n.z),4.);
    float outline=smoothstep(.72,1.08,l.z);
    float hot=.5*exp(-5.*v.w)+.78*outline+.17*edge;
    vec3 col=mix(vec3(.055,.041,.032),dusk,.48)*(.3+face*grain*2.7)+hue(hot,l.y)*hot;
    #if FORCE_DETAIL
      float seam=abs(noise2(uv*4.+grain*.61)-.53);
      float vein=1.-smoothstep(.005,.028+fwidth(seam),seam);
      col+=(accent*.56+tip*.18)*vein*(.13+outline+.8*exp(-6.*v.w));
      col*=.83+.41*dust;
    #endif
    if(family>.5||mode>1.5)col=hue(.1+face*.49+.21*hot,l.y)*(.45+face+outline)+tip*outline*.79;
    if(family==1.){
      float tone=face*.63+.26*l.z+.18*l.y;
      vec3 base=mix(dusk,accent,.19+.76*smoothstep(.12,.67,tone));
      base=mix(base,tip,.74*step(.763,l.y)*smoothstep(.26,.65,tone));
      float glint=1.-smoothstep(.0,.038,abs(l.z+l.w*.3+fract(v.w*1.41+l.y)-1.12));
      base*=.87+.28*smoothstep(.35,.52,grain);
      col=base*(.52+tone+.31*step(.47,tone))+tip*(1.71*outline+.39*glint);
    }
    if(family>1.5){
      vec3 tint=hue(.17+.5*face,l.y*3.1);
      vec3 cube=abs(localStone-vec3(0.,.5,0.))*vec3(1.414,2.,1.414);
      float ridge=max(min(cube.x,cube.y),min(cube.z,max(cube.x,cube.y)));
      float rim=smoothstep(.93-fwidth(ridge),1.,ridge)*step(3.5,l.x);
      col=tint*(.16+.86*face)*(.8+.34*grain)+tip*(.58*edge+.23*outline+.87*rim);
    }
    if(mode>2.5)col=mix(dusk,accent,step(.46,face))+.51*tip*step(.77,face);
    float opacity=smoothstep(.0,.024,v.w)*(1.-smoothstep(.91,1.,v.w));
  `];
const lines = [`
    age=(phase-event.x-event.y*coord.x)/event.w;
    float f=sat(age),s=coord.z;
    float w=event.z*coord.y*(1.-.43*f);
    if(mode<2.&&launch.w!=1.)w*=1.33;
    if(mode==3.)w*=1.33;
    if(mode==2.)w*=1.16;
    if(mode==0.)w*=.83;
    if(launch.w!=2.){
      p.xz+=gust*.026*f*f;
      p.y+=f*.18*strength*sin(9.*coord.x+s*19.+time);
    }
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vec3 tangent=mat3(modelViewMatrix)*launch.xyz;
    vec2 side=vec2(-tangent.y,tangent.x);
    mv.xy+=w*length(modelViewMatrix[0].xyz)*side/max(.0001,length(side));
    v=vec4(coord,age);l=vec4(launch.w,w,event.y,event.z);
  `, `
    float u=v.x,x=v.y,s=v.z,f=sat(v.w);
    if(v.w<-.028||v.w>=1.)discard;
    vec2 p=vec2(12.*u-time*4.,x*4.+s*33.);
    float noise=noise2(p);
    #if FORCE_DETAIL
      noise=mix(noise,noise2(p*vec2(2.4,3.8)+noise),.32);
    #endif
    float signedDist=x+strength*(noise-.5)*.25;
    float width=abs(signedDist);
    float aa=min(.42,.52*fwidth(signedDist));
    float life=smoothstep(-.028,.002,v.w)*(1.-smoothstep(.27,1.,f));
    float head=exp(-19.*f);
    float center=exp(-6.*width/(1.+aa*2.)) / (1.+aa);
    float masks=1.-smoothstep(.16,.96,width);
    float fade=smoothstep(0.,.12,u)*(1.-smoothstep(.84,1.,u));
    float glare=masks*(.21+.53*noise)+center+head*.34;
    vec3 col=hue(glare,s)*(1.+2.06*center+head)+accent*.46*exp(-29.*abs(width-.54));
    float opacity=life*masks*(.68+noise)*(.23+.77*fade);
    if(l.x==1.){
      float d=length(vec2((fract(u*19.)-.5)*2.,x));
      float bevel=abs(d-.65);
      float chain=1.-smoothstep(.12,.29+min(.24,fwidth(d)),bevel);
      col=mix(dusk,mix(tip,accent,.54),chain)*(.34+noise)+tip*(head+chain*exp(-12.*abs(bevel-.11)));
      opacity=life*masks*(.62+chain);
    }else if(l.x==2.){
      col=mix(vec3(.013,.009,.007),accent*1.42,exp(-8.*width)*(1.-smoothstep(.0,.64,f)));
      opacity=life*(1.-smoothstep(.41,.94,width));
    }else if(l.x==3.){
      col=hue(glare,s)*2.21+tip*center;
    }else if(l.x==4.){
      col=mix(dusk,accent*(.8+head),.17+noise*.54+center*.38);
      opacity=life*masks;
    }
    #if FORCE_DETAIL
      // Separate bright capillaries move at the two margins. The narrow
      // filament fades into the broader scattering lobe as pixels shrink.
      if(l.x==0.||l.x>2.5){
        float hair=width-.47-.14*sin(16.*u+s*13.-time*6.)-.26*(noise-.5);
        float fiber=exp(-abs(hair)*39./(1.+6.*aa))/(1.+5.*aa);
        float flake=noise2(vec2(u*19.-time*3.,x*21.+s*39.));
        float cut=1.-smoothstep(.31,.88,f+.38*width-.32*flake);
        col+=(accent*.53+tip*(.26+flake))*fiber*(.4+fade);
        opacity*=.41+.36*cut+.4*flake;
        opacity+=life*masks*fiber*.58;
      }
    #endif
    if(family==1.)col+=tip*smoothstep(.69,.85,noise)*.61;
    if(family==0.&&l.x==0.)col*=.72;
    if(family>1.5)col+=hue(s,u)*(.23+.2*sin(23.*x+time*9.)*(1.-sat(3.*aa)));
    if(l.x==5.){
      vec2 uv=vec2(8.*u-time*3.,x*1.62+s*19.);
      float eddy=noise2(uv);
      float sheet=noise2(uv*vec2(2.4,3.8)+eddy*3.1+time);
      float lace=noise2(uv*vec2(4.,13.)+sheet*1.9);
      float rim=abs(width-.53-.52*(eddy-.5));
      float bubbles=smoothstep(.43,.88,sheet*.64+lace*.54)*exp(-6.*rim);
      float cap=exp(-19.*rim)*(.34+.68*sheet);
      col=mix(dusk*.81,accent*.79,sheet*.54+.35*eddy)+tip*(bubbles+.47*cap+.23*head);
      opacity=life*masks*(.48+.38*sheet+.69*cap);
    }else if(l.x==6.){
      float torn=noise2(vec2(u*5.-time,x*2.+s*9.)+noise*.92);
      col=mix(dusk,accent,.19+.42*noise)*(.71+torn);
      opacity=life*fade*masks*smoothstep(.19,.79,torn)*.77;
    }else if(l.x==7.){
      col=mix(accent,tip,.36+center)*1.62;
      opacity=life*masks*fade*(.56+.61*noise);
    }
    if(mode==0.){
      col=mix(col,vec3(.86,.76,.65),.34)*.83;
      opacity*=.41+.6*noise;
    }else if(mode==2.){
      float bristles=pow(.5+.5*sin(x*26.+noise*7.),4.);
      opacity*=.68+.54*bristles;col+=accent*bristles*.44;
    }else if(mode==3.){
      col=mix(dusk,mix(accent,tip,step(width,.19)),step(width,.64));
      opacity=life*(1.-smoothstep(.79,.88,width));
    }
  `];
const flecks = [`
    float f=sat(age),s=coord.z,role=event.w;
    float dt=f*event.y*.026;
    float size=event.z;
    if(role<.5||role==5.){
      p+=launch.xyz*dt;
      p.y-=dt*dt*4.12;
      if(p.y<.0)p.y=-p.y*.19;
      p.xz+=gust*dt*dt*.03;
    }else if(role<1.5){
      p+=launch.xyz*(1.-exp(-3.*f));
      p.xz+=gust*f*f*.103;
      p.y=max(.064,p.y+.33*f);
      size*=.48+f;
    }else if(role>2.5){
      size*=.18+.91*(1.-pow(1.-f,3.));
      if(role<3.5||role==6.)p.xz+=coord.xy*size;
    }
    vec4 mv=modelViewMatrix*vec4(p,1.);
    float scale=length(modelViewMatrix[0].xyz);
    vec2 q=coord.xy;
    if(role<.5||role==5.){
      vec2 velocity=(mat3(modelViewMatrix)*(launch.xyz-vec3(0.,dt*8.24,0.))).xy;
      vec2 axis=normalize(velocity+vec2(.0001));
      mv.xy+=(vec2(axis.y,-axis.x)*q.x*size+q.y*axis*(.02+.016*length(velocity)))*scale;
    }else if(role<2.5||role==4.)mv.xy+=size*scale*q;
    v=vec4(q,s,f);l=vec4(role,launch.w,0.,0.);
  `, `
    float d=length(v.xy),f=v.w,s=v.z;
    vec3 col=hue(.61+s*.35,s);
    float opacity=1.-smoothstep(.22,1.,f);
    if(l.x==6.){
      float rough=noise2(v.xy*11.+s*8.)-.5;
      float a=atan(v.y,v.x+.00001)*1.751+.38*rough;
      float crack=abs(fract(a)-.5)*d;
      float taper=1.-smoothstep(.57,.97,d+rough*.25);
      float heat=exp(-109.*crack)*(1.-smoothstep(.04,.68,f));
      col=vec3(.012,.008,.006)+accent*1.8*heat;
      opacity=taper*(.38+.76*exp(-41.*crack))*(1.-smoothstep(.54,1.,f));
    }else if(l.x==5.){
      float rim=exp(-13.*abs(d-.74));
      col=accent*.55+tip*(.65*rim+1.6*exp(-7.*length(v.xy-vec2(.26,.33))));
      opacity*=1.-smoothstep(.51,.91,d);
    }else if(l.x<.5){
      col*=1.23+2.7*(1.-f);
      opacity*=1.-smoothstep(.03,.93,d);
    }else if(l.x<1.5){
      vec2 p=rotate2(s*5.+.41*time)*v.xy+63.*s;
      float cloud=noise2(3.*p+f);
      #if FORCE_DETAIL
        cloud=.51*cloud+.29*noise2(7.*p-f+cloud)+.2*noise2(18.*p+cloud*.8+f);
      #endif
      opacity*=smoothstep(.0,.16,f)*smoothstep(.01,.65,1.-d+.84*(cloud-.5))*.46;
      col=mix(dusk,accent,.08+.39*cloud)*(.42+.51*cloud)+vec3(.056);
      if(mode==3.)opacity=step(.24,opacity)*.61;
    }else if(l.x<2.5){
      float streak=exp(-87.*abs(v.y))*exp(-3.*abs(v.x));
      opacity*=exp(-4.83*d)+.68*streak;
      col=(2.51+4.31*exp(-7.*d))*hue(.82,s);
      #if FORCE_DETAIL
        vec2 ray=v.xy/max(.002,d);
        float spray=pow(noise2(ray*15.+s*7.),4.)*exp(-5.*d);
        opacity+=spray*(1.-f)*.7;
      #endif
    }else{
      float w=abs(d-.79+.14*(noise2(v.xy*9.+s*7.)-.5));
      col=hue(.31+.57*exp(-24.*w),s);
      opacity*=(.28*exp(-9.*w)+.75*exp(-59.*w))*(1.-f);
      #if FORCE_DETAIL
        float lace=abs(d-.68+.13*(noise2(v.xy*16.+s+f)-.5));
        float veil=exp(-24.*lace)*(1.-f);
        col+=accent*.73*veil;opacity+=.31*veil;
      #endif
    }
    if(mode==3.&&l.x<.5)opacity=step(.3,opacity);
    opacity*=1.-smoothstep(.81,1.,d);
  `];
function shaders(fine) {
	const shared = `
    #define FORCE_DETAIL ${fine ? 1 : 0}
    uniform vec3 dusk,accent,tip;
    uniform float time,phase,strength,mode,family;
    uniform vec2 gust;
    varying vec4 v,l;
    varying vec3 localStone;
    float hash12(vec2 p){
      vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float noise2(vec2 p){
      vec2 f=fract(p),k=floor(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash12(k),hash12(k+vec2(1,0)),f.x),mix(hash12(k+vec2(0,1)),hash12(k+1.),f.x),f.y);
    }
    ${sat}
    float ending(){return 1.-smoothstep(86.,100.,phase);}
    mat2 rotate2(float a){float co=cos(a),si=sin(a);return mat2(co,si,-si,co);}
    vec3 metal(float f){return mix(dusk,accent,sat(f*1.6)) + tip*pow(sat(f),5.);}
    vec3 hue(float f,float offset){
      vec3 pal=metal(f);
      if(family>1.5)pal=mix(pal,.56+.52*cos(6.283*(f+.22*offset+time*.21+vec3(.0,.32,.67))),.53);
      if(family==1.)pal=mix(pal,mix(accent,tip,step(.66,f)),.27);
      return max(vec3(0.),pal);
    }
  `;
	function pass([vs, fs], ribbon = false) {
		return {
			vertex: shared + `
      attribute vec3 coord;
      attribute vec4 launch,event;
      void main(){
        float age=(phase-event.x)/max(.001,event.y);
        vec3 p=position;
        ` + vs + `
        gl_Position=projectionMatrix*mv;
        // A ribbon interpolates age across each triangle. Clip only entire
        // particles; moving a single ribbon vertex would stretch its trail.
        ${ribbon ? "" : "if(age<0.||age>1.)gl_Position=vec4(3.,3.,1.,1.);"}
      }`,
			fragment: shared + `
      void main(){
        ` + fs + `
        if(opacity<.003)discard;
        gl_FragColor=vec4(col,sat(opacity)*ending());
      }`
		};
	}
	return {
		shared,
		chips: pass(chips),
		lines: pass(lines, true),
		flecks: pass(flecks)
	};
}
const fineShaders = shaders(true);
const plainShaders = shaders(false);
//#endregion
//#region src/shared/frontier.js
const { max, min } = Math;
function draw(group, uniforms, batch, shaders, { label, order, depthWrite = false }) {
	if (!batch.index.length) return;
	const geometry = batch.finish();
	const material = fxMaterial({
		uniforms,
		side: T.DoubleSide,
		transparent: true,
		depthWrite,
		forceSinglePass: true,
		...shaders
	});
	const mesh = new T.Mesh(geometry, material);
	mesh.name = label;
	mesh.renderOrder = order;
	mesh.frustumCulled = false;
	group.add(mesh);
}
function compileScore(r, score, { prism, psy }) {
	const variant = r.variant ?? r.id - 3001;
	const forged = !prism && !psy, water = forged && r.element === "Water";
	const hits = [], wards = [], strokes = [];
	const lod = max(0, min(3, r.lod | 0)), ink = r.style === "toon", paint = r.style === "stylized", real = r.style === "natural";
	const fine = lod < 2 && r.quality !== "eco";
	const context = {
		variant,
		forged,
		water,
		prism,
		psy,
		lod,
		fine,
		quality: (r.density ?? 1) * (ink ? .56 : paint ? .74 : real ? .92 : 1) * (r.quality === "eco" ? .72 : 1),
		random: lcg(r.seed),
		stage: forceStage(),
		hits,
		wards,
		strokes
	};
	const batches = frontierPrimitives(context);
	const tools = frontierTools(batches, context);
	(score || frontierScore)(variant, { ...tools });
	if (forged) frontierWakes(batches, tools.dust, {
		...context,
		element: r.element
	});
	return {
		batches,
		fine,
		contacts: forged ? {
			hits,
			wards,
			strokes
		} : null,
		real,
		ink,
		paint
	};
}
function frontier(group, r, score, { prism = false, psy = false } = {}) {
	const { batches, fine, contacts, real, ink, paint } = compileScore(r, score, {
		prism,
		psy
	});
	const uniform = (value) => ({ value });
	const [a, b, c] = r.colors.map((x) => new T.Color(x));
	const uniforms = {
		dusk: uniform(a),
		accent: uniform(b),
		tip: uniform(c),
		gust: uniform(new T.Vector2()),
		time: uniform(0),
		phase: uniform(0),
		strength: uniform(r.turbulence ?? 1),
		mode: uniform(real ? 0 : ink ? 3 : paint ? 2 : 1),
		family: uniform(prism ? 1 : psy ? 2 : 0)
	};
	const shaders = fine ? fineShaders : plainShaders;
	const animateCraft = contacts && mountCraft(group, r, uniforms, shaders.shared, contacts);
	draw(group, uniforms, batches.chips, shaders.chips, {
		label: "Frontier · material fragments",
		order: 3,
		depthWrite: true
	});
	draw(group, uniforms, batches.lines, shaders.lines, {
		label: "Frontier · ribbons and chains",
		order: 6
	});
	draw(group, uniforms, batches.flecks, shaders.flecks, {
		label: "Frontier · pressure sparks and ash",
		order: 8
	});
	return (time, wx = 0, wz = 0) => {
		uniforms.time.value = time;
		uniforms.phase.value = 100 * max(0, min(1, time / r.duration));
		if (animateCraft) animateCraft(uniforms.phase.value);
		uniforms.gust.value.set(wx, wz);
	};
}
//#endregion
export { frontier as t };
