/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { r as media } from "./mini.js";
import { r as lcg, s as randomFloats } from "./rng.js";
import { r as sampleParticleDepth, t as depthSource } from "./particleDepth.js";
import * as T from "three";
import { Matrix4, Quaternion, Vector3 } from "three";
//#region src/packs/atlas/dynamics.js
const { min: min$3, max: max$3, abs: abs$1, sin: sin$3, cos: cos$3, exp: exp$1, sqrt } = Math;
const bounded = (v, lo, hi, base = 0) => Number.isFinite(v) ? max$3(lo, min$3(hi, v)) : base;
const up = new Vector3(0, 1, 0);
const paddedHalf = .51;
const solidDrag = .24;
const mediumDrag = [
	.38,
	1,
	.65,
	.29
];
function dynamics(r) {
	const center = new Vector3(), end = new Vector3(), axis = new Vector3(), scale = new Vector3();
	const rotation = new Quaternion(), matrix = new Matrix4();
	let windX, windZ, eddy, clock, gravity, force, sourceX, sourceY, sourceZ, twist, girth, height;
	const gustAt = (y) => .62 + .16 * y + eddy * sin$3(y * 1.35 - clock);
	const slopeAt = (y) => .16 + 1.35 * eddy * cos$3(y * 1.35 - clock);
	function advect(buffer, i, stroke, drag) {
		const y = buffer[i + 13], dy = stroke ? buffer[i + 5] * (.5 / paddedHalf) : 0;
		let flow, slope;
		if (abs$1(dy) < 1e-6) {
			flow = gustAt(y);
			slope = slopeAt(y);
		} else {
			const a = gustAt(y - dy), b = gustAt(y + dy);
			flow = .5 * (a + b);
			slope = .5 * (b - a) / dy;
		}
		buffer[i + 12] += windX * drag * flow;
		buffer[i + 14] += windZ * drag * flow;
		for (let k = i; k < i + 12; k += 4) {
			const shear = buffer[k + 1] * drag * slope;
			buffer[k] += windX * shear;
			buffer[k + 2] += windZ * shear;
		}
	}
	function transport(p, drag, basis) {
		let x = p.x, y = p.y, z = p.z;
		let c = 1, s = 0, spin = 0;
		if (twist) {
			const k = 1 / (1 + .17 * abs$1(y));
			c = cos$3(twist * y * k);
			s = sin$3(twist * y * k);
			spin = twist * k * k;
			x = girth * (c * p.x + s * p.z);
			z = girth * (c * p.z - s * p.x);
			y *= height;
		}
		const dx = x - sourceX, dy = y - sourceY, dz = z - sourceZ;
		const weight = 1 / (1 + .5 * (dx * dx + dy * dy + dz * dz));
		const push = force * weight;
		const after = y + dy * push;
		const fall = gravity > 0 ? gravity / (gravity + .22 + max$3(0, after)) : 0;
		const Y = gravity > 0 ? after * (1 - fall) : after - gravity;
		const gust = drag * gustAt(Y);
		p.set(x + dx * push + windX * gust, Y, z + dz * push + windZ * gust);
		if (!basis) return;
		const vertical = 1 - fall + fall * max$3(0, after) / (max$3(0, after) + max$3(0, gravity) + .22);
		const shear = drag * slopeAt(Y);
		for (let i = 0; i < 12; i += 4) {
			const a = basis[i], b = basis[i + 1], d = basis[i + 2];
			const U = girth * (c * a + s * d) + spin * z * b;
			const V = height * b;
			const W = girth * (c * d - s * a) - spin * x * b;
			const radial = push * weight * (dx * U + dy * V + dz * W);
			const lift = vertical * ((1 + push) * V - dy * radial);
			basis[i] = (1 + push) * U - dx * radial + windX * shear * lift;
			basis[i + 1] = lift;
			basis[i + 2] = (1 + push) * W - dz * radial + windZ * shear * lift;
		}
	}
	function stroke(buffer, i) {
		center.fromArray(buffer, i + 12);
		axis.fromArray(buffer, i + 4).multiplyScalar(.5 / paddedHalf);
		end.copy(center).add(axis);
		center.sub(axis);
		transport(center, solidDrag);
		transport(end, solidDrag);
		axis.subVectors(end, center);
		const length = axis.length();
		if (length < 1e-8) return;
		const radius = sqrt(buffer[i] ** 2 + buffer[i + 1] ** 2 + buffer[i + 2] ** 2);
		rotation.setFromUnitVectors(up, axis.multiplyScalar(1 / length));
		scale.set(radius, length * paddedHalf, radius);
		center.lerp(end, .5);
		matrix.compose(center, rotation, scale).toArray(buffer, i);
	}
	return function apply(batches, t, wx = 0, wz = 0) {
		const morph = bounded(r.atlasMorph, 0, 2, 1) - 1;
		const pull = bounded(r.atlasForce, -2, 2);
		const acceleration = bounded(r.atlasGravity, -2, 2);
		if (!morph && !pull && !acceleration && !wx && !wz) return;
		t = bounded(t, 0, 1);
		if (!t) return;
		const response = 1 - exp$1(-4 * t);
		windX = bounded(wx, -36, 36) * .044 * response;
		windZ = bounded(wz, -36, 36) * .044 * response;
		clock = t * 7;
		eddy = bounded(r.turbulence, 0, 2, 1) * .11;
		gravity = acceleration * 1.65 * t * t;
		force = pull * .43 * response;
		sourceX = bounded(r.atlasX, -4, 4);
		sourceY = bounded(r.atlasY, 0, 4, 1.5);
		sourceZ = bounded(r.atlasZ, -4, 4);
		twist = morph * (.51 + .27 * t);
		girth = 1 - .23 * morph;
		height = 1 + .38 * morph;
		const windOnly = !morph && !pull && !acceleration;
		for (let b = 0; b < batches.length; b++) {
			const mesh = batches[b].mesh, buffer = mesh.instanceMatrix.array;
			const strokeBatch = mesh.name === "Filaments";
			const medium = r.mini && !media.includes(r.mini) ? null : mesh.geometry.attributes.medium?.array;
			for (let j = 0; j < mesh.count; j++) {
				const i = j * 16;
				const drag = medium ? mediumDrag[medium[j]] : solidDrag;
				if (windOnly) {
					advect(buffer, i, strokeBatch, drag);
					continue;
				}
				if (strokeBatch) {
					stroke(buffer, i);
					continue;
				}
				matrix.fromArray(buffer, i);
				center.setFromMatrixPosition(matrix);
				transport(center, drag, matrix.elements);
				matrix.setPosition(center).toArray(buffer, i);
			}
		}
		return transport;
	};
}
//#endregion
//#region src/packs/atlas/material.js
const surfaceVertex = `
  attribute vec4 pigment;
  varying vec4 dye;
  varying vec3 n,eye,axis;
  void main(){
    mat4 mv=modelViewMatrix*instanceMatrix;
    vec4 p=mv*vec4(position,1.);
    n=transpose(inverse(mat3(mv)))*normal;
    axis=normalize(mv[1].xyz);
    eye=-p.xyz;
    dye=pigment;
    gl_Position=projectionMatrix*p;
  }
`;
const surfaceFragment = `
  varying vec4 dye;
  varying vec3 n,eye,axis;
  void main(){
    vec3 N=normalize(n);
    float facing=abs(dot(N,normalize(eye)));
    float light=dot(N,normalize(vec3(-.4,.85,.35)));
    float edge=pow(1.-min(1.,facing),3.);
    float reflected=pow(max(0.,dot(reflect(-normalize(eye),N),normalize(vec3(.4,.6,.7)))),15.);
    float rim=pow(1.-min(1.,facing),5.);
    vec3 lit=dye.rgb*(.29+1.14*max(light,0.)+.58*edge);
    lit+=sqrt(dye.rgb)*(.14+.42*rim)+vec3(.69,.85,1.)*(.22*edge+.86*reflected);
    gl_FragColor=vec4(lit,dye.a);
  }
`;
const filamentFragment = `
  varying vec4 dye;
  varying vec3 n,eye,axis;
  void main(){
    float facing=abs(dot(normalize(n),normalize(eye-axis*dot(eye,axis))));
    float hot=pow(facing,5.);
    gl_FragColor=vec4(dye.rgb*(.5+1.85*hot)+.1*hot,dye.a*(.32*facing+.9*hot));
  }
`;
function surface(filament) {
	return fxMaterial({
		vertex: surfaceVertex,
		fragment: filament ? filamentFragment : surfaceFragment,
		transparent: true,
		depthWrite: !filament,
		blending: filament ? T.AdditiveBlending : T.NormalBlending
	});
}
const volumeVertex = `
  attribute vec4 pigment;
  attribute float medium;
  varying vec4 dye;
  varying float mode,viewZ;
  varying vec3 local,ray;
  varying float cell;
  void main(){
    mat4 mv=modelViewMatrix*instanceMatrix;
    vec4 p=mv*vec4(position,1.);
    cell=fract(float(gl_InstanceID)*.618034)*27.;
    local=position;
    ray=inverse(mat3(mv))*(isOrthographic?vec3(0.,0.,-1.):p.xyz);
    viewZ=isOrthographic?1.:-p.z;
    dye=pigment;
    mode=medium;
    gl_Position=projectionMatrix*p;
  }
`;
const volumeFragment = depthSource + `
  varying vec4 dye;
  varying float mode,viewZ;
  varying vec3 local,ray;
  varying float cell;
  uniform float clock,grain;
  #ifdef CUSTOM_FLAME
    uniform vec3 flameCore;
  #else
    const vec3 flameCore=vec3(1.,.51,.13);
  #endif
  // Bounded, advected gyroid noise in volume space.
  float eddy(vec3 p){
    p.y-=clock*5.;
    p+=vec3(cell,grain,cell*.43);
    p+=sin(p.yzx*1.73+grain+clock*3.)*.6;
    float broad=dot(sin(p),cos(p.zxy));
    vec3 q=p.zxy*2.35+sin(p.yzx*1.8-clock*2.);
    float fold=dot(sin(q),cos(q.zxy));
    return broad*.29+fold*.18;
  }
  void main(){
    float len=length(ray);
    vec3 d=ray/len;
    float mid=-dot(local,d);
    vec3 center=local+mid*d;
    float h2=1.-dot(center,center);
    if(h2<=0.)discard;
    float h=sqrt(h2);
    float a=mid-h,b=mid+h;
    if(uSoftDistance>0.){
      float z=texelFetch(uParticleDepth,ivec2(gl_FragCoord.xy),0).r;
      float gap=particleDistance(z)-particleDistance(gl_FragCoord.z);
      b=min(b,gap*len/viewZ);
    }
    if(b<=a)discard;
    float stride=(b-a)/float(STEPS);
    float optical=0.,light=0.;
    for(int i=0;i<STEPS;i++){
      vec3 p=local+d*(a+(float(i)+.5)*stride);
      float r=dot(p,p);
      float density=(1.-r)*(1.-r);
      if(mode>2.5){
        density=3.*smoothstep(.42,.85,r)*(1.-smoothstep(.85,1.,r));
      }else if(mode>.5){
        float v=eddy(p*vec3(4.,mode>1.5?1.9:4.,4.));
        float lobe=1.-r+v*.72;
        density=smoothstep(.08,.72,lobe)*(1.-r)*(.98+v);
        light+=density*(.62+.36*p.y-.23*p.x+.38*v);
        if(mode>1.5)density*=1.9*smoothstep(-.34,.3,v-p.y*.5);
      }
      optical+=density;
    }
    float tau=optical*stride*dye.a;
    if(mode>2.5)tau*=.12+.82*smoothstep(.04,.68,1.-h2);
    float opacity=1.-exp(-tau*1.45);
    if(opacity<.001)discard;
    vec3 emission=dye.rgb*(.72+min(tau,1.3));
    if(mode>1.5&&mode<2.5){
      emission=mix(.56*dye.rgb,dye.rgb*1.65,smoothstep(.06,.68,tau));
      emission+=flameCore*smoothstep(.41,1.39,tau)*1.48;
    }
    if(mode>.5&&mode<1.5)emission=dye.rgb*(.25+1.25*light/max(optical,.001))*(1.-.33*min(1.,tau))+.038*light/float(STEPS);
    gl_FragColor=vec4(emission,opacity);
  }
`;
function volume(clock, grain, low, core) {
	const depth = { value: null }, projection = { value: new T.Vector4() }, enabled = { value: 0 };
	const mat = fxMaterial({
		vertex: volumeVertex,
		fragment: volumeFragment,
		transparent: true,
		depthWrite: false,
		defines: { STEPS: low ? 6 : 12 },
		uniforms: {
			clock,
			grain: { value: grain },
			uParticleDepth: depth,
			uParticleProjection: projection,
			uSoftDistance: enabled
		}
	});
	if (core) {
		mat.defines.CUSTOM_FLAME = 1;
		mat.uniforms.flameCore = { value: new T.Color(core) };
	}
	mat.onBeforeRender = (renderer, scene, camera) => {
		enabled.value = sampleParticleDepth(renderer, camera, depth, projection) ? 1 : 0;
	};
	return mat;
}
//#endregion
//#region src/packs/atlas/brush.js
const { sin: sin$2, cos: cos$2, PI: PI$2, min: min$2, max: max$2, abs } = Math;
const TAU = 2 * PI$2;
const axis = new T.Vector3(0, 1, 0);
const shapes = {
	crystal: () => new T.OctahedronGeometry(1),
	rock: () => new T.IcosahedronGeometry(1),
	box: () => new T.BoxGeometry(2, 2, 2),
	orb: () => new T.SphereGeometry(1, 16, 10),
	cone: () => new T.ConeGeometry(1, 2, 10)
};
function batch(group, name, geometry, material, limit, order) {
	const mesh = new T.InstancedMesh(geometry, material, limit);
	mesh.count = 0;
	mesh.name = name;
	mesh.renderOrder = order;
	mesh.frustumCulled = false;
	const pigment = new T.InstancedBufferAttribute(new Float32Array(4 * limit), 4);
	geometry.setAttribute("pigment", pigment);
	const buffers = [mesh.instanceMatrix, pigment];
	if (name === "Medium") {
		const medium = new T.InstancedBufferAttribute(new Float32Array(limit), 1);
		geometry.setAttribute("medium", medium);
		buffers.push(medium);
	}
	for (const attr of buffers) attr.setUsage(T.DynamicDrawUsage);
	group.add(mesh);
	return {
		mesh,
		pigment,
		limit,
		buffers
	};
}
function brush(group, r, mask) {
	const clock = { value: 0 }, low = r.quality === "eco" || r.lod >= 2;
	const variant = r.variationProfile;
	const random = randomFloats(4096, lcg(r.seed ?? 1));
	const palette = [
		...r.colors,
		"#ffffff",
		"#060414"
	].map((c) => c.isColor ? c : new T.Color(c));
	const spectrum = Array.from({ length: 96 }, (_, i) => new T.Color().setHSL(i / 96, 1, .54, T.SRGBColorSpace));
	const hex = new T.Color(), direction = new T.Vector3(), rotation = new T.Euler();
	const transform = new T.Object3D(), point = new T.Vector3(), plane = new T.Quaternion();
	const batches = [];
	const solids = /* @__PURE__ */ new Map();
	const clouds = batch(group, "Medium", new T.BoxGeometry(2, 2, 2), volume(clock, random[0] * 12, low, r.flameCore), 256, 4);
	batches.push(clouds);
	const lines = mask == null || /line|ring/.test(mask) ? batch(group, "Filaments", new T.CylinderGeometry(1, 1, 2, low ? 6 : 10, 1, true), surface(true), 3e3, 6) : null;
	if (lines) batches.push(lines);
	for (const [name, geometry] of Object.entries(shapes)) {
		if (mask != null && !mask.includes(name)) continue;
		const slot = batch(group, name, geometry(), surface(false), 512, 2);
		solids.set(name, slot);
		batches.push(slot);
	}
	function halo(slot, step) {
		const matrices = slot.mesh.instanceMatrix.array, ink = slot.pigment.array;
		for (let i = 0; i < slot.mesh.count; i += step) {
			const offset = 4 * i;
			transform.matrix.fromArray(matrices, 16 * i);
			transform.matrix.decompose(transform.position, transform.quaternion, transform.scale);
			const p = transform.position, s = transform.scale;
			const w = slot === lines ? max$2(.055, 3 * s.x) : max$2(.046, 1.66 * s.x);
			const h = max$2(.052, 1.5 * s.y), d = slot === lines ? w : max$2(.046, 1.66 * s.z);
			hex.fromArray(ink, offset);
			clouds.buffers[2].setX(clouds.mesh.count, 0);
			write(clouds, p.x, p.y, p.z, w, h, d, hex, .48 * ink[offset + 3]);
		}
	}
	const transport = dynamics(r);
	let fade = 0, time = 0;
	const tail = r.kind === "atlas" && !r.mini && r.duration < 10;
	const smooth = (x) => x * x * (3 - 2 * x);
	function envelope(slot) {
		if (!tail) return fade;
		const mode = slot === clouds ? slot.buffers[2].array[slot.mesh.count] : -1;
		const length = mode === 1 ? .108 : mode === 2 ? .22 : mode === 3 ? .17 : slot === lines ? .19 : .14;
		return fade * smooth(min$2(1, (1 - time) / length));
	}
	function write(slot, x, y, z, rx, ry, rz, color, alpha) {
		const { mesh, pigment, limit } = slot;
		if (mesh.count >= limit) throw Error("Volume Atlas capacity exceeded: " + mesh.name);
		const c = typeof color === "number" ? palette[color] : typeof color === "string" ? hex.set(color) : color;
		transform.position.set(x, y, z);
		transform.scale.set(abs(rx), abs(ry), abs(rz));
		transform.updateMatrix();
		mesh.setMatrixAt(mesh.count, transform.matrix);
		pigment.setXYZW(mesh.count, c.r, c.g, c.b, alpha * envelope(slot));
		mesh.count++;
	}
	function gem(x, y, z, rx, ry, rz, color, alpha = 1, ax = 0, ay = 0, az = 0, shape = "crystal") {
		if (alpha <= 0 || abs(rx * ry * rz) < 1e-10) return;
		transform.rotation.set(ax, ay, az);
		write(solids.get(shape), x, y, z, rx, ry, rz, color, min$2(1, alpha));
	}
	function fog(x, y, z, rx, ry, rz, color, alpha = 1, mode = 0, ax = 0, ay = 0, az = 0) {
		if (alpha <= 0 || abs(rx * ry * rz) < 1e-10) return;
		if (variant) {
			rx *= variant.scatter;
			rz *= variant.scatter;
			if (mode !== 3) ry *= .65 + .35 * variant.depth;
		}
		transform.rotation.set(ax, ay, az);
		clouds.buffers[2].setX(clouds.mesh.count, mode);
		write(clouds, x, y, z, rx, ry, rz, color, alpha);
	}
	function line(x, y, z, X, Y, Z, radius, color, alpha = 1) {
		if (alpha <= 0 || radius <= 0) return;
		if (variant) radius *= variant.thickness;
		direction.set(X - x, Y - y, Z - z);
		const length = direction.length();
		if (length < 1e-5) return;
		transform.quaternion.setFromUnitVectors(axis, direction.multiplyScalar(1 / length));
		write(lines, (x + X) / 2, (y + Y) / 2, (z + Z) / 2, radius * 1.72, length * .51, radius * 1.72, color, alpha);
	}
	function ring(x, y, z, radius, thickness, color, alpha = 1, ax = 0, ay = 0, az = 0, start = 0, span = TAU) {
		plane.setFromEuler(rotation.set(ax, ay, az));
		const n = max$2(3, Math.ceil(min$2(1, abs(span) / TAU) * (low ? 28 : 48)));
		let px, py, pz;
		for (let i = 0; i <= n; i++) {
			const a = start + span * i / n;
			point.set(radius * cos$2(a), 0, radius * sin$2(a)).applyQuaternion(plane);
			const X = x + point.x, Y = y + point.y, Z = z + point.z;
			if (i) line(px, py, pz, X, Y, Z, thickness, color, alpha);
			px = X;
			py = Y;
			pz = Z;
		}
	}
	const density = T.MathUtils.clamp(r.density ?? 1, .1, 2) * (low ? .56 : 1);
	return {
		fog,
		gem,
		line,
		ring,
		variant,
		wx: 0,
		wz: 0,
		rand: (i) => random[i & 4095],
		hue: (u) => spectrum[Math.floor(96 * (u - Math.floor(u))) % 96],
		count: (n) => max$2(1, Math.round(n * density)),
		begin(t, wx, wz, gain = 1, phase = t, edge = .06) {
			time = t;
			clock.value = phase * (r.turbulence ?? 1);
			fade = gain * smooth(min$2(1, t / edge, (1 - t) / edge));
			this.wx = wx;
			this.wz = wz;
			for (const { mesh } of batches) mesh.count = 0;
		},
		end() {
			if (r.mini && !clouds.mesh.count) {
				const source = lines ?? solids.get(r.mini);
				if (source?.mesh.count) halo(source, Math.ceil(source.mesh.count / (low ? 48 : 120)));
			}
			transport(batches, time, this.wx, this.wz);
			for (const { mesh, buffers } of batches) {
				mesh.visible = mesh.count > 0;
				if (!mesh.visible) continue;
				for (const attr of buffers) {
					attr.clearUpdateRanges();
					attr.addUpdateRange(0, mesh.count * attr.itemSize);
					attr.needsUpdate = true;
				}
			}
		}
	};
}
//#endregion
//#region src/packs/atlas/flightMotion.js
const { PI: PI$1, cos: cos$1, sin: sin$1, min: min$1, max: max$1 } = Math;
const tau = 2 * PI$1;
const clamp = (x) => max$1(0, min$1(1, x));
function ease(x) {
	const u = clamp(x);
	return u * u * (3 - 2 * u);
}
function halo(f, x, y, z, r, c = 2, a = .8) {
	f.ring(x, y, z, r, .016, c, a, 0, 0, PI$1 / 2);
}
function sparks(f, x, y, z, t, n = 30, stone = false) {
	const count = f.count(n);
	for (let i = 0; i < count; i++) {
		const u = (t + f.rand(i + 30)) % 1, b = tau * f.rand(i + 136);
		const v = u * (.4 + f.rand(i + 272) * 1.3), dx = cos$1(b) * v, dz = sin$1(b) * v;
		const dy = (f.rand(i + 370) * 2.8 - 1) * u - u * u;
		const h = max$1(.04, y + dy);
		if (stone && i % 3 === 0) f.gem(x + dx, h, z + dz, .063, .1, .049, 0, 1 - u, b, u * 8, b, "rock");
		else f.line(x + dx, h, z + dz, x + dx * .84, max$1(.015, y + dy * .84), z + dz * .84, .006 + f.rand(i) * .01, i % 2 + 1, 1 - u);
	}
}
function cracks(f, x, z, t, n = 10) {
	const d = ease(t * 4);
	f.fog(x, .08, z, 1.52 * d + .06, .13, 1.52 * d + .06, 1, .48 * (1 - t), 2);
	for (let i = 0; i < n; i++) {
		const a = tau * i / n, length = (.65 + f.rand(i + 4)) * d;
		let px = x, pz = z;
		for (let j = 1; j <= 6; j++) {
			const b = a + (f.rand(i * 7 + j) - .5) * .49;
			const X = x + cos$1(b) * length * j / 6, Z = z + sin$1(b) * length * j / 6;
			f.line(px, .026, pz, X, .026, Z, .024 - .003 * j, i % 2 + 1, 1 - t);
			px = X;
			pz = Z;
		}
	}
}
function bolt(f, x, y, z, X, Y, Z, t, width, color, seed, forks, alpha = 1) {
	let px = x, py = y, pz = z;
	const key = (Math.floor(t * 28) + seed * 13) * 101;
	const dx = X - x, dy = Y - y, dz = Z - z;
	const length = Math.hypot(dx, dy) || 1;
	const nx = -dy / length, ny = dx / length;
	for (let i = 1; i <= 27; i++) {
		const u = i / 27, s = sin$1(PI$1 * u) * width;
		const j = Math.floor(i / 5), v = i % 5 / 5;
		const bend = (1.68 * (f.rand(key + j) * (1 - v) + f.rand(key + j + 1) * v - .5) + (f.rand(key + i + 8) - .5) * .45) * s;
		const ax = x + dx * u + nx * bend, ay = y + dy * u + ny * bend;
		const az = z + dz * u + s * (.29 * sin$1(11 * u + seed) + (f.rand(key + i + 36) - .5) * .34);
		const radius = .011 + width * .013;
		f.line(px, py, pz, ax, ay, az, radius, color, .96 * alpha);
		if (i % 3 === 0) f.fog(ax, ay, az, .16, .11, .12, 1, alpha * .42);
		if (forks && i % 7 === 0) {
			const side = f.rand(key + i + 66) > .5 ? 1 : -1;
			const len = width * (.63 + .82 * f.rand(key + i + 72));
			let bx = ax, by = ay, bz = az;
			for (let k = 1; k <= 7; k++) {
				const w = k / 7, jitter = f.rand(key + i * 4 + k) - .5;
				const cx = ax + len * (w * .64 + jitter * .17), cy = ay + side * len * (w + jitter * .33);
				const cz = az + len * (jitter * .34 + w * sin$1(i));
				f.line(bx, by, bz, cx, cy, cz, .015 - .01 * w, 1, alpha * (1 - w * .64));
				if (k === 4) f.line(cx, cy, cz, cx + .16, cy + .18 * side, cz - .21, .007, 2, .68 * alpha);
				bx = cx;
				by = cy;
				bz = cz;
			}
		}
		px = ax;
		py = ay;
		pz = az;
	}
}
//#endregion
//#region src/packs/atlas/furrows.js
const { sin, cos, PI, exp, min, max, hypot } = Math;
function blade(f, x, z, yaw, r, power, tilt, phase) {
	const c = cos(yaw), s = sin(yaw);
	const pulse = phase * 1.22 - .08;
	let px, py, pz, tx, ty, tz;
	for (let i = 0; i <= 40; i++) {
		const u = i / 40, a = (u - .5) * 3.11, h = sin(PI * u);
		const hot = exp(-((u - pulse) ** 2) * 105);
		const edge = r * (cos(a) - .56), side = .28 * r * sin(a) * tilt;
		const X = x + c * edge - s * side, Y = .045 + r * (1 + sin(a)), Z = z + s * edge + c * side;
		const width = r * (.046 + h ** 1.25 * (.29 + .082 * sin(19 * u + phase * 6)));
		const bx = X - c * width, bz = Z - s * width;
		if (i) {
			f.line(px, py, pz, X, Y, Z, r * (.009 + .023 * h + .023 * hot), hot > .28 ? 3 : 2, power);
			f.line(tx, ty, tz, bx, Y, bz, r * (.004 + .013 * h), 1, power * (.54 + .46 * hot));
			if (i % 2 === 0) {
				f.fog(X - c * width * .71, Y, Z - s * width * .71, width * 2.28, .19 * r, .136 * r, 1, power * (.55 + .32 * h), 0, 0, -yaw, -a * .5);
				if (hot > .07) f.fog(X, Y, Z, .22 * r, .22 * r, .22 * r, 2, hot * power * .58, 0);
			}
		}
		px = X;
		py = Y;
		pz = Z;
		tx = bx;
		ty = Y;
		tz = bz;
	}
	if (pulse < 0 || pulse > 1) return;
	const a = (pulse - .5) * 3.11, d = r * (cos(a) - .56), b = .28 * r * sin(a) * tilt;
	const X = x + c * d - s * b, Y = .045 + r * (1 + sin(a)), Z = z + s * d + c * b;
	const glare = power * sin(pulse * PI) ** .42;
	f.line(X - .3 * c, Y, Z - .3 * s, X + .15 * c, Y, Z + .15 * s, .011, 3, glare * .76);
	f.line(X, Y - .14, Z, X, Y + .14, Z, .009, 3, glare * .66);
	f.fog(X, Y, Z, .21, .21, .21, 3, glare);
}
function trench(f, x, z, length, spread, bend, u, r, alpha, seed) {
	const arena = length > 6, n = arena ? Math.ceil(length / .32) : 20;
	const last = arena ? Math.ceil(u * n) : n, first = arena ? max(1, last - 24) : 1;
	const start = (first - 1) / n;
	let px = x + length * start, pz = z + spread * start + bend * sin(PI * start), half = 0;
	for (let i = first; i <= last; i++) {
		const q = arena ? min(i / n, u) : i / n * u;
		const v = arena ? max(0, 1 - (u - q) * length / 7) : i / n;
		const settle = arena ? ease(v * 1.35) : 1;
		const X = x + length * q, Z = z + spread * q + bend * sin(PI * q);
		const dx = X - px, dz = Z - pz, d = hypot(dx, dz);
		if (d < 1e-4) continue;
		const ax = -dz / d, az = dx / d, yaw = -Math.atan2(dz, dx);
		const w = (.125 + .069 * f.rand(seed + i)) * r * (.69 + .31 * sin(PI * v)) * min(1, 6 * u);
		const energy = (.29 + .71 * v * v) * alpha * settle;
		const midX = (px + X) * .5, midZ = (pz + Z) * .5;
		f.gem(midX, .017, midZ, d * .64, .034, w * 1.15, 4, alpha * settle, 0, yaw, 0, "box");
		for (let j = -1; j <= 1; j += 2) {
			const rock = (.024 + .082 * f.rand(seed + i * 2 + j)) * r;
			const a = w * j;
			f.gem(midX + ax * a, rock * .34, midZ + az * a, d * (.66 + .54 * f.rand(seed + i + 77)), rock, w * .69, "#302739", alpha * settle, .27 * j, yaw, .16 * j, "rock");
			f.line(px + ax * half * j * .55, .061, pz + az * half * j * .55, X + ax * a * .55, .061, Z + az * a * .55, .021 * r, 1, energy);
		}
		f.fog(midX, .073, midZ, d * .95, .14 * r, w * 1.39, 1, .95 * energy, 0, 0, yaw);
		if (i % 3 === 0) f.fog(midX + ax * w, .19, midZ + az * w, .39, .18 + .18 * v, .32, "#8095ba", .59 * alpha * settle, 1);
		px = X;
		pz = Z;
		half = w;
	}
}
function eject(f, x, z, yaw, age, r, gain, seed) {
	const c = cos(yaw), s = sin(yaw);
	f.fog(x, .11, z, .34 * r, .26 * r, .35 * r, 2, gain);
	for (let i = 0; i < f.count(33); i++) {
		const u = (age * 2.7 + f.rand(seed + i)) % 1;
		const side = (i % 2 ? 1 : -1) * u * r * (.31 + .78 * f.rand(i + seed + 75));
		const h = max(.04, .08 + r * u * (2.9 + f.rand(i + seed + 33) - 4 * u));
		const X = x - c * u * r * 1.48 - s * side, Z = z - s * u * r * 1.48 + c * side;
		if (i % 3) {
			const t = .14 * (1 - u);
			f.line(X, h, Z, X + c * t, h + (u - .4) * t * 2, Z + s * t, .012, i % 2 ? 2 : "#ffb76a", gain * (1 - u));
		} else {
			const size = r * (.036 + .072 * f.rand(seed + 140 + i));
			f.gem(X, h, Z, size, size * .84, size * 1.3, "#63586a", gain * (1 - u), u * 8, i, u * 6, "rock");
		}
	}
}
function furrow(f, x, z, length, spread, bend, u, r, tilt, phase, age, gain, trail, seed) {
	const X = x + u * length, Z = z + u * spread + bend * sin(PI * u);
	const yaw = Math.atan2(spread + bend * PI * cos(PI * u), length);
	const footX = X - .56 * r * cos(yaw) + .28 * r * tilt * sin(yaw);
	const footZ = Z - .56 * r * sin(yaw) - .28 * r * tilt * cos(yaw);
	trench(f, x + footX - X, z + footZ - Z, length, spread, bend, u, r, trail, seed);
	if (gain <= 0) return;
	blade(f, X, Z, yaw, r, gain, tilt, phase);
	eject(f, footX, footZ, yaw, age, r, gain, seed);
}
function furrows(f, t) {
	const d = ease(t);
	for (let j = -1; j <= 1; j++) furrow(f, -1.86 - .46 * j * j, j * .37, 3.8, j * 1.64, j * .28, d, 1.22, j * .56, (t * 2.4 + .98 + .025 * j) % 1, t * 2, 1, 1, 215 + j * 191);
}
//#endregion
export { cracks as a, sparks as c, dynamics as d, clamp as i, tau as l, furrows as n, ease as o, bolt as r, halo as s, furrow as t, brush as u };
