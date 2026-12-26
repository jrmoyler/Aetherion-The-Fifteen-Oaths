/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { r as lcg } from "./rng.js";
import { n as onRoll } from "./retime.js";
import { n as travelGain, t as impactMotion } from "./impactMotion.js";
import * as T from "three";
//#region src/packs/legends/art/mesh.js
const vectors = [];
let cursor = 0;
function rewind() {
	cursor = 0;
}
function point(x = 0, y = 0, z = 0) {
	if (cursor === vectors.length) vectors.push(new T.Vector3());
	return vectors[cursor++].set(x, y, z);
}
const TAU = Math.PI * 2;
const copy = (a) => point().copy(a);
const shift = (p, d, k = 1) => copy(p).addScaledVector(d, k);
const up = (p, h) => point(p.x, p.y + h, p.z);
const mix = (a, b, t) => copy(a).lerp(b, t);
const radial = (a, r = 1, h = 0) => point(r * Math.cos(a), h, r * Math.sin(a));
const ease$1 = (a, b, x) => T.MathUtils.smoothstep(x, a, b);
const arc = (u) => Math.max(0, Math.sin(Math.PI * u));
const Y = new T.Vector3(0, 1, 0);
const Z = new T.Vector3(0, 0, 1);
const tangent = Math.SQRT2 - 1;
const octagon = [
	[1, tangent],
	[tangent, 1],
	[-tangent, 1],
	[-1, tangent],
	[-1, -tangent],
	[-tangent, -1],
	[tangent, -1],
	[1, -tangent]
];
const diagonal = Math.hypot(1, tangent);
const reach = (surface, w) => surface < .5 ? w : w * (w > .2 ? diagonal : Math.SQRT2);
const circles = /* @__PURE__ */ new Map();
function crossSection(sides) {
	let samples = circles.get(sides);
	if (!samples) {
		samples = new Float64Array((sides + 1) * 2);
		for (let i = 0; i <= sides; i++) {
			const angle = TAU * i / sides;
			samples[2 * i] = Math.cos(angle);
			samples[2 * i + 1] = Math.sin(angle);
		}
		circles.set(sides, samples);
	}
	return samples;
}
const planes = new T.Frustum();
const clip = new T.Matrix4();
function checkBounds(renderer, scene, camera, geometry) {
	if (!this.frustumCulled) return;
	clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.matrixWorld);
	planes.setFromProjectionMatrix(clip, camera.coordinateSystem, camera.reversedDepth);
	if (!planes.intersectsBox(geometry.boundingBox)) {
		this.skippedCount = geometry.drawRange.count;
		geometry.drawRange.count = 0;
	}
}
function restoreRange() {
	if (this.skippedCount) {
		this.geometry.drawRange.count = this.skippedCount;
		this.skippedCount = 0;
	}
}
var Batch = class {
	constructor(parent, material, limit, detail, name) {
		this.limit = limit;
		this.detail = detail;
		this.sides = detail < .65 ? 6 : 10;
		const geometry = this.geometry = new T.BufferGeometry();
		const stream = (size, items = limit, Type = Float32Array) => new T.BufferAttribute(new Type(items * size), size).setUsage(T.DynamicDrawUsage);
		this.position = stream(3);
		this.normal = stream(3);
		this.uv = stream(2);
		this.ink = stream(4);
		this.index = stream(1, limit * 6, Uint16Array);
		geometry.setAttribute("position", this.position);
		geometry.setAttribute("normal", this.normal);
		geometry.setAttribute("uv", this.uv);
		geometry.setAttribute("ink", this.ink);
		geometry.setIndex(this.index);
		this.streams = Object.values(geometry.attributes);
		geometry.boundingBox = new T.Box3();
		geometry.boundingSphere = new T.Sphere();
		this.mesh = new T.Mesh(geometry, material);
		this.mesh.onBeforeRender = checkBounds;
		this.mesh.onAfterRender = restoreRange;
		this.mesh.name = name;
		this.mesh.renderOrder = material.transparent ? 12 : 0;
		parent.add(this.mesh);
		this.begin();
		this.end();
	}
	begin() {
		this.vertices = this.count = 0;
		this.geometry.boundingBox.makeEmpty();
	}
	end() {
		const { geometry, vertices, count } = this;
		if (vertices > this.limit || count > this.index.count) throw Error("Legend geometry limit exceeded: " + this.mesh.name);
		this.mesh.visible = count > 0;
		geometry.setDrawRange(0, count);
		if (!count) {
			geometry.boundingSphere.set(this.mesh.position, 0);
			geometry.boundingBox.set(this.mesh.position, this.mesh.position);
			return;
		}
		const sphere = geometry.boundingSphere;
		const center = geometry.boundingBox.getCenter(sphere.center);
		const points = this.position.array, ink = this.ink.array;
		let radius = 0, maxSquared = 0;
		for (let i = 0; i < vertices; i++) {
			const x = points[i * 3] - center.x, y = points[i * 3 + 1] - center.y, z = points[i * 3 + 2] - center.z;
			const halfWidth = reach(ink[i * 4 + 2], ink[i * 4 + 3]);
			const squared = x * x + y * y + z * z;
			if (halfWidth === 0) maxSquared = Math.max(maxSquared, squared);
			else radius = Math.max(radius, Math.sqrt(squared) + halfWidth);
		}
		sphere.radius = Math.max(radius, Math.sqrt(maxSquared));
		for (const a of this.streams) this.upload(a, vertices * a.itemSize);
		this.upload(this.index, count);
	}
	upload(attribute, length) {
		attribute.clearUpdateRanges();
		attribute.addUpdateRange(0, length);
		attribute.needsUpdate = true;
	}
	vertex(p, n, u, v, tone, gain, surface, width = 0) {
		const i = this.vertices++;
		this.position.setXYZ(i, p.x, p.y, p.z);
		this.normal.setXYZ(i, n.x, n.y, n.z);
		this.uv.setXY(i, u, v);
		this.ink.setXYZW(i, tone, gain, surface, width);
		const { min, max } = this.geometry.boundingBox;
		const d = reach(surface, width);
		min.set(Math.min(min.x, p.x - d), Math.min(min.y, p.y - d), Math.min(min.z, p.z - d));
		max.set(Math.max(max.x, p.x + d), Math.max(max.y, p.y + d), Math.max(max.z, p.z + d));
	}
	triangle(i, j, k) {
		this.index.setXYZ(this.count, i, j, k);
		this.count += 3;
	}
	quad(i, step) {
		this.triangle(i, i + 1, i + step);
		this.triangle(i + step, i + 1, i + step + 1);
	}
	facet(a, b, c, tone, gain, kind = 0) {
		const n = copy(b).sub(a).cross(copy(c).sub(a)).normalize();
		const i = this.vertices;
		this.vertex(a, n, a.x + .43 * a.y, a.z + .91 * a.y, tone, gain, kind);
		this.vertex(b, n, b.x + .43 * b.y, b.z + .91 * b.y, tone, gain, kind);
		this.vertex(c, n, c.x + .43 * c.y, c.z + .91 * c.y, tone, gain, kind);
		this.triangle(i, i + 1, i + 2);
	}
	grid(rows, cols, kind, sample) {
		for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
			const u = i / rows, v = j / cols;
			const { p, n, tone, gain } = sample(u, v);
			if (i < rows && j < cols) this.quad(this.vertices, cols + 1);
			this.vertex(p, n, u, v, tone, gain, kind);
		}
	}
	bulb(at, radius, tone, gain, kind = 1) {
		if (radius < .001) return;
		this.grid(this.sides - 3, this.sides + 2, kind, (u, v) => {
			const n = radial(TAU * v, arc(u), Math.cos(Math.PI * u));
			return {
				p: shift(at, n, radius),
				n,
				tone,
				gain
			};
		});
	}
	tube(resolution, kind, axis, sample, sides = this.sides) {
		const rows = Math.max(4, Math.round(resolution * this.detail));
		const circle = crossSection(sides);
		let now = sample(0), last = now;
		const p = point(), n = point();
		for (let i = 0; i <= rows; i++) {
			const next = i === rows ? now : sample((i + 1) / rows);
			const dir = copy(next.p).sub(last.p).normalize();
			const side = point().crossVectors(dir, axis);
			if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
			side.normalize();
			const above = point().crossVectors(side, dir);
			if (now.roll) {
				side.applyAxisAngle(dir, -now.roll);
				above.crossVectors(side, dir);
			}
			const { p: center, w, h = w, tone, gain } = now;
			for (let j = 0; j <= sides; j++) {
				const x = circle[2 * j], y = circle[2 * j + 1];
				p.copy(center).addScaledVector(side, x * w).addScaledVector(above, y * h);
				n.copy(side).multiplyScalar(x * h).addScaledVector(above, y * w).normalize();
				if (i < rows && j < sides) this.quad(this.vertices, sides + 1);
				this.vertex(p, n, i / rows, j / sides, tone, gain, kind);
			}
			last = now;
			now = next;
		}
	}
	ribbon(resolution, sample) {
		const steps = Math.max(2, Math.round(resolution * this.detail));
		let now = sample(0), last = now;
		const tangent = point();
		for (let i = 0; i <= steps; i++) {
			const next = i === steps ? now : sample((i + 1) / steps);
			tangent.subVectors(next.p, last.p).normalize();
			if (i < steps) this.quad(this.vertices, 2);
			const { p, w, tone, gain } = now;
			this.vertex(p, tangent, i / steps, -1, tone, gain, 0, w);
			this.vertex(p, tangent, i / steps, 1, tone, gain, 0, w);
			last = now;
			now = next;
		}
	}
	streak(a, b, w, tone, gain) {
		if (w < .001 || gain < .001) return;
		this.ribbon(2, (u) => ({
			p: mix(a, b, u),
			w: w * arc(u),
			tone,
			gain
		}));
	}
	ring(at, r, w, tone, gain) {
		if (w < .001 || gain < .001) return;
		this.ribbon(68, (u) => ({
			p: shift(at, radial(TAU * u), r),
			w,
			tone,
			gain
		}));
	}
	flare(at, r, tone, gain, style = 1) {
		if (r < .001 || gain < .001) return;
		r = Math.fround(r);
		if (r > .2) {
			const base = this.vertices;
			for (const [x, y] of octagon) this.vertex(at, Y, x, y, tone, gain, style, r);
			for (let j = 1; j <= 6; j++) this.triangle(base, base + j, base + j + 1);
			return;
		}
		this.quad(this.vertices, 2);
		for (let i = 0; i < 4; i++) this.vertex(at, Y, i % 2 * 2 - 1, i < 2 ? -1 : 1, tone, gain, style, r);
	}
};
//#endregion
//#region src/packs/legends/art/surfaceShader.js
const craters = `  // Each impact fits within its own cell. A raised lip catches the key light
  // and a shaded, recessed wall runs underneath it.
  float crater(vec2 st){
    vec2 cell=floor(st);
    vec2 center=.32+.36*vec2(hash(cell),hash(cell+33.));
    vec2 q=fract(st)-center;
    float r=length(q)/(.13+.135*hash(cell-76.));
    float lip=1.-smoothstep(.0,.17,abs(r-1.));
    float bowl=1.-smoothstep(.68,.95,r);
    return lip*.44-bowl*(.26+dot(q,vec2(-1.,1.4)));
  }
  vec2 polar(float radius){
    float angle=6.2831853*coord.y;
    return vec2(cos(angle),sin(angle))*radius;
  }`;
const stone = `      // One continuous gold seam follows the stone across triangle boundaries.
      vec3 stone=modelPoint*3.1+seed;
      vec2 uv=stone.xz+stone.y*vec2(.73,.38);
      float rock=fbm(uv+fbm(stone.xy*2.));
      float dust=noise(stone.xy*12.+stone.z*5.);
      float vein=abs(rock-.51+.034*(dust-.5));
      color*=lit*(.21+1.12*rock)*(.47+.89*dust);
      color+=grade(.77)*(.07*(1.-smoothstep(.02,.11,vein))+
        (1.-smoothstep(.004,.023,vein))*(.67+1.25*dust));
      color+=high*spec*smoothstep(.61,.85,rock)*.53;`;
const scalesAndVeins = `      float vein=1.-smoothstep(.0,.045,abs(fbm(p*1.35)-.51));
      color*=lit*(.62+noise(p*2.3))+.74*rim+.17*vein;
      color+=high*(spec*1.1+.08*vein);
    }else if(style<2.5||style>10.5&&style<11.5){
      // Offset rows wrap around the spine, including the turns of the neck.
      bool koi=style>10.5;
      float row=coord.y*(koi?17.:19.);
      float x=fract(row)-.5;
      float mark=fract(coord.x*(koi?31.:68.)+.5*floor(row)+1.55*x*x);
      float edge=smoothstep(.74,.97,mark);
      if(koi){
        float stain=fbm(vec2(coord.x*8.+seed,3.8*cos(6.283*coord.y)));
        float lacquer=smoothstep(.47,.53,stain+.14*(.74-paint.x));
        color=grade(mix(.96,.46,lacquer));
        color*=1.-.56*smoothstep(.74,.81,stain);
      }
      color*=lit*(.74+.34*mark)+.41*rim;
      color+=high*(.62*spec+edge*(.052+.25*rim));`;
const moon$1 = `      vec2 globe=polar(cos(1.570796*coord.x));
      vec2 map=vec2(globe.x,paint.x*sin(1.570796*coord.x))+seed;
      float sea=fbm(map*2.96);
      float relief=.57*crater(map*2.7)+.42*crater(map*8.9)+.34*crater(map*31.);
      float albedo=.4+.53*smoothstep(.24,.74,sea)+.55*fbm(map*17.)+relief;
      float maria=smoothstep(.28,.61,fbm(map*4.55+sea*1.72));
      color=grade(.23+.32*sea+.22*maria+.39*relief)*(.12+.57*lit)*albedo;
      color*=.56+.51*maria+.17*noise(map*134.);
      color+=mid*.65*rim+high*(.11*rim+.04*spec);`;
const flame = `      // The flame's internal stripes travel with the sweep rather than the eye.
      float curl=fbm(vec2(p.x*1.75-t*9.,p.y*2.+t*4.2));
      float heat=smoothstep(.33,.79,curl+.29*noise(p*7.9+curl*2.45));
      color=grade(mix(.07,.91,heat)*.76+.24*paint.x)*(.22+face*.46+heat*.56);`;
const basalt = `      // Cleaved lunar basalt, its fissures following a molten mantle.
      vec2 disk=polar(coord.x);
      float ore=fbm(disk*6.4+seed);
      float strata=coord.x+.092*ore;
      float core=1.-smoothstep(.17,.28,strata);
      float ring=1.-smoothstep(.0,.036,abs(strata-.73));
      float cracks=1.-smoothstep(.0,.023,abs(ore-.5));
      color=grade(.1+.29*ore)*(.16+lit*.58+noise(disk*73.)*.38);
      color+=grade(.74+.22*core)*(1.13*core+.75*ring+.45*cracks);`;
const water$1 = `      vec2 water=polar(coord.x);
      float caustic=fbm(water*9.+t*3.);
      float foam=1.-smoothstep(.0,.08,abs(caustic-.52));
      color*=.24+.78*lit+.4*caustic;
      color+=high*(.06*rim+.05*foam+.82*spec);
      if(style>11.5){
        float bank=coord.x+.21*(fbm(modelPoint.xz*6.2)-.5);
        if(bank>.938)discard;
        color+=high*.31*foam*smoothstep(.72,.93,bank);
      }`;
const finsFurIceAndThread = `      float rayLine=pow(.5+.5*cos(coord.y*50.),4.);
      color*=.34+.42*lit+.12*rayLine;
      color+=high*(.14*rayLine+.23*rim+.21*smoothstep(.83,1.,coord.x));
    }else if(style<8.5){
      vec2 fur=vec2(p.x-t*4.4,p.y*10.+2.*sin(p.x*3.1-t*6.));
      float silk=fbm(fur);
      color=grade(.07+.37*silk+.29*paint.x+.33*smoothstep(.68,.92,coord.x+.12*silk));
      color*=.14+.52*lit+.72*rim+.63*silk;
      color+=high*(.5*spec+.22*smoothstep(.58,.8,silk));
    }else if(style<9.5){
      // Narrow bands sampled at two different offsets suggest inclusions
      // under the surface. The exposed face catches a blue-white reflection.
      vec2 frost=modelPoint.xy+modelPoint.z*vec2(.72,.39);
      float cold=fbm(frost*3.+seed);
      vec2 layers=frost*vec2(4.3,1.35)+.14*cold+seed;
      float fissure=abs(fbm(layers+normalView.xy*.26)-.51);
      float stress=1.-smoothstep(.0,.012,abs(fbm(layers*2.+.17*cold)-.5));
      float split=1.-smoothstep(.0,.023,fissure);
      color*=.19+.57*lit+.29*cold+.69*rim;
      color+=high*(.082*stress+.27*split+.93*spec+.15*rim);
      color+=mid*.32*smoothstep(.49,.84,cold)*(.4+lit);
    }else{
      float twine=sin(6.283*(coord.x*43.-coord.y*3.));
      float fiber=noise(vec2(coord.x*36.,coord.y*97.));
      color*=.26+lit*(.43+.22*twine+.51*fiber)+.28*rim;
      color+=high*(.23*spec+.38*smoothstep(.96,1.,twine)*lit);
    }`;
const shade = (materials) => `
${craters}
  void main(){
    vec3 normalView=n/max(length(n),.0001);
    vec3 ray=normalize(eye);
    normalView*=sign(dot(ray,normalView));
    vec3 sun=normalize(vec3(-.44,.78,.47));
    float face=clamp(dot(ray,normalView),0.,1.);
    float rim=pow(1.-face,3.);
    float diffuse=max(0.,dot(normalView,sun));
    float spec=pow(max(0.,dot(normalView,normalize(ray+sun))),30.);
    float lit=.32+.67*diffuse+.14*normalView.y;
    if(uLook>2.5)lit=.31+.23*floor(diffuse*3.98);
    float style=paint.z;
    vec3 color=grade(paint.x);
    vec2 p=coord*vec2(4.,2.)+seed;
${materials}
    gl_FragColor=vec4(color*paint.y,1.);
  }
`;
const fireSurface = shade(flame);
const moonSurface = shade(`    if(style<.5){
${stone}
    }else if(style<3.5){
${moon$1}
    }else{
${basalt}
    }`);
const surface = shade(`    if(style<.5){
${stone}
    }else if(style<1.5){
${scalesAndVeins}
    }else if(style<3.5){
${moon$1}
    }else if(style<4.5){
${flame}
    }else if(style<5.5){
${basalt}
    }else if(style<6.5||style>11.5){
${water$1}
    }else if(style<7.5){
${finsFurIceAndThread}`);
//#endregion
//#region src/packs/legends/art/shader.js
const common = `
  uniform float t,seed,uLook;
  uniform vec3 deep,mid,high;
  varying vec2 coord;
  varying vec4 paint;
  varying vec3 eye,n,modelPoint;
`;
const vertex = common + `
  attribute vec4 ink;
  void main(){
    paint=ink;
    coord=uv;
    modelPoint=position;
    vec4 p=modelViewMatrix*vec4(position,1.);
    n=normalMatrix*normal;
    // The light ribbons remain camera facing even when the clock is paused.
    if(ink.w>0.){
      float size=ink.w*min(length(modelViewMatrix[0].xyz),
        min(length(modelViewMatrix[1].xyz),length(modelViewMatrix[2].xyz)));
      if(ink.z>.5)p.xy+=uv*size;
      else {
        vec3 axis=cross(mat3(modelViewMatrix)*normal,-p.xyz);
        p.xyz+=axis/max(.0001,length(axis))*size*uv.y;
      }
    }
    eye=-p.xyz;
    gl_Position=projectionMatrix*p;
  }
`;
const palette = `
  vec3 grade(float x){
    return mix(mix(deep,mid,smoothstep(.0,.5,x)),high,smoothstep(.5,1.,x));
  }
`;
const body = common + palette + surface;
const fireBody = common + palette + fireSurface;
const lunarBody = common + palette + moonSurface;
const light = common + palette + `
  void main(){
    float opacity;
    vec3 color=grade(paint.x);
    if(paint.z<.5){
      float a=clamp(1.-abs(coord.y),0.,1.);
      float core=pow(a,9.);
      opacity=.36*a*a+.64*core;
      color=mix(color,high,.26*core);
    }else{
      float r2=dot(coord,coord);
      float edge=1.-smoothstep(.58,1.,r2);
      opacity=(.25*exp(-5.3*r2)+.75*exp(-64.*r2))*edge;
      if(paint.z>1.5){
        vec2 ray=abs(coord);
        float spikes=exp(-92.*min(ray.x,ray.y))*exp(-4.3*max(ray.x,ray.y));
        opacity+=spikes*edge;
      }
    }
    if(opacity<.003)discard;
    gl_FragColor=vec4(color*paint.y,opacity);
  }
`;
const smoke = common + palette + `
  void main(){
    vec2 p=coord;
    float r=dot(p,p);
    if(r>.99)discard;
    vec2 st=p*2.7+paint.z*27.+seed;
    st.y-=t*4.6;
    float eddy=fbm(st);
    float vapor=fbm(st*1.72+eddy*2.96+t*1.5);
    float falloff=1.-smoothstep(.0,.91,r+.44*(eddy-.5));
    float opacity=falloff*smoothstep(.15,.83,vapor+.24*(eddy-.5))*paint.y;
    if(opacity<.004)discard;
    vec3 color=grade(paint.x)*(.32+.66*vapor-.21*p.y);
    if(paint.z>3.){
      float fire=.62*eddy+.38*vapor-.31*p.y;
      color=grade(.07+.89*smoothstep(.24,.91,fire))*(.67+.55*fire);
      opacity*=smoothstep(.18,.58,fire);
    }
    gl_FragColor=vec4(color,clamp(opacity,0.,.93));
  }
`;
function dye(r, clouds, surfaceKind) {
	const fragment = surfaceKind === "fire" ? fireBody : surfaceKind === "moon" ? lunarBody : body;
	const [deep, mid, high] = r.colors;
	const uniforms = {
		t: { value: 0 },
		seed: { value: (r.seed ?? r.id ?? 1) % 4096 * .01 },
		deep: { value: new T.Color(deep) },
		mid: { value: new T.Color(mid) },
		high: { value: new T.Color(high) }
	};
	const opts = {
		uniforms,
		vertex,
		look: r.style,
		side: T.DoubleSide,
		forceSinglePass: true
	};
	const solid = fxMaterial({
		...opts,
		fragment,
		fragmentChunks: [
			"hash21_b",
			"noise2d",
			"fbm3"
		]
	});
	const glow = fxMaterial({
		...opts,
		fragment: light,
		transparent: true,
		depthWrite: false,
		blending: T.AdditiveBlending
	});
	glow.userData.softDistance = .046;
	const vapor = clouds ? fxMaterial({
		...opts,
		fragment: smoke,
		transparent: true,
		depthWrite: false,
		fragmentChunks: [
			"hash21_b",
			"noise2d",
			"fbm3"
		]
	}) : null;
	if (vapor) vapor.userData.softDistance = .17;
	return {
		solid,
		glow,
		vapor,
		phase: uniforms.t
	};
}
//#endregion
//#region src/packs/legends/art/motion.js
function shard({ body, light }, root, axis, r, tone, gain = 1) {
	if (r < .002) return;
	const tip = shift(root, axis);
	const dir = copy(axis).normalize();
	const x = copy(dir).cross(Math.abs(dir.y) > .9 ? Z : Y).normalize(), z = copy(dir).cross(x);
	const section = (i) => {
		const a = TAU * i / 6;
		const spoke = copy(x).multiplyScalar(r * Math.cos(a)).addScaledVector(z, r * Math.sin(a));
		return [shift(root, spoke, .78), shift(shift(root, axis, .71 + .12 * Math.sin(a)), spoke)];
	};
	let [a, b] = section(0);
	for (let i = 0; i < 6; i++) {
		const [c, d] = section(i + 1), weight = gain * (.57 + .22 * (i * 3 % 5));
		body.facet(a, b, c, tone, weight, 1);
		body.facet(b, c, d, tone, weight * 1.08, 1);
		body.facet(b, d, tip, Math.min(1, tone + .21), weight * 1.36, 1);
		body.facet(root, a, c, tone, gain * .48, 1);
		if (i % 2 === 0) light.streak(b, tip, r * .16, .92, gain * 1.43);
		a = c;
		b = d;
	}
}
function burst(f, origin, age, spread, height, tone) {
	if (age < 0 || age > 1) return;
	const { light, random, wind } = f;
	for (let i = 0; i < f.count(59); i++) {
		const u = (age - .14 * random(i + 60)) * (1.09 + .51 * random(i + 430));
		if (u <= 0 || u >= 1) continue;
		const r = (.24 + .76 * random(i)) * spread;
		const reach = radial(i * 2.4, r);
		const peak = height * (.13 + .87 * random(i + 207));
		const path = (s) => shift(up(shift(origin, reach, s), 4 * peak * s * (1 - s)), wind, s * s * .12);
		const p = path(u);
		light.streak(path(Math.max(0, u - .047)), p, .024, tone, 2.4 * (1 - u));
		if (i % 3 === 0) light.flare(p, .078, tone, 1.52 * (1 - u));
	}
}
function sparks(f, at, growth, r, age, tone) {
	const { light, random } = f;
	for (let i = 0; i < f.count(49); i++) {
		const s = (random(i + 71) + age * .81) % 1;
		const p = shift(at, radial(i * 2.4 + age, r * (.35 + .72 * random(i)), growth * s));
		const w = arc(s);
		light.flare(p, .095 * w, tone, 1.24 * w, i % 5 ? 1 : 2);
	}
}
function frame$1(path, u) {
	const at = path(u);
	const forward = copy(path(u - .008)).sub(path(u + .008)).normalize();
	const side = copy(Y).cross(forward).normalize();
	const high = copy(forward).cross(side);
	return {
		at,
		forward,
		side,
		high,
		local: (x, y, z) => shift(at, side, x).addScaledVector(high, y).addScaledVector(forward, z)
	};
}
//#endregion
//#region src/packs/legends/art/elements.js
function sweep(u, t) {
	const a = .35 + (1 - u) * 2.65 + t * .6;
	return point(2.42 * Math.cos(a), .84 + 1.23 * u + .42 * Math.sin(u * TAU - 2 * t), 1.87 * Math.sin(a) - .98);
}
function fireWake(f, t) {
	const { mist, light, wind, random } = f;
	for (let i = 0; i < Math.round(42 + 31 * f.detail); i++) {
		const u = random(i + 172), start = u * .27 + random(i + 314) * .29;
		const age = (t - start) / .47;
		if (age <= 0 || age >= 1) continue;
		const p = sweep(u, start);
		const q = random(i + 497);
		p.y += age * (1.17 + q * .87);
		p.z += (random(i + 178) - .5) * (.84 + .6 * age);
		p.x -= age * .77 + .31 * Math.sin(age * 5.2 + i);
		p.addScaledVector(wind, age * age * .31);
		const w = arc(age) ** .56 * (1 - ease$1(.78, 1, t));
		mist.flare(p, (.43 + q * .52) * w, .014 + .28 * (1 - age) ** 3, .88 * w, 1 + q);
		if (age > .63) continue;
		p.y -= .14;
		p.z += .25;
		const k = arc(age / .63);
		mist.flare(p, (.31 + q * .47) * k, .51, 1.27 * k, 3.2 + q);
		light.flare(p, .41 * k, .34, .63 * k);
	}
}
function fire(f, t) {
	const { body, light, wind, random, turb } = f;
	const front = ease$1(0, .32, t), retreat = ease$1(.35, .8, t), heat = 1 - ease$1(.42, .8, t);
	if (heat > .001) {
		const path = (u) => sweep(front * (retreat + (1 - retreat) * u), t);
		body.tube(48, 4, Y, (u) => {
			const v = Math.sqrt(arc(u)) * heat * front;
			return {
				p: path(u),
				w: .106 * v,
				h: (.102 + .067 * Math.sin(u * 49 - 41 * t)) * v,
				tone: .48 + .31 * u,
				gain: .89
			};
		});
		for (let i = 0; i < 5; i++) light.ribbon(64, (u) => {
			const a = i * 2.4 + u * (8 + i) - 11 * t;
			return {
				p: up(shift(path(u), Z, .21 * Math.cos(a)), .03 + .16 * Math.sin(a)),
				w: Math.sqrt(arc(u)) * (i ? .074 : .23) * front,
				tone: i ? .78 : .44,
				gain: heat * (i ? .86 : .5)
			};
		});
		light.flare(path(.96), .51 * front, .88, heat * 1.34, 2);
		for (let i = 0, n = 12 + f.count(18); i < n; i++) {
			const u = (i + .5) / n, root = path(u), phase = (random(i) + t * 4.4) % 1;
			const life = arc(phase) * (.18 + .82 * Math.sqrt(arc(u))) * heat * front;
			const tip = point(-.19 - .53 * random(i + 48), .43 + random(i + 94) * 1.21, .68 * Math.sin(i * 2.4)).addScaledVector(wind, .22);
			const tongue = (s) => {
				const p = shift(root, tip, s * life);
				p.x += life * (.21 * s + .031) * Math.sin(s * (5 + random(i + 74) * 4) - 1.6 * phase + i * 1.72) * turb;
				p.z += life * .19 * Math.sin(6 * s - t * 12 + i);
				return p;
			};
			body.tube(12, 4, Z, (s) => ({
				p: tongue(s),
				w: .117 * life * (1 - s),
				h: .055 * life * (1 - s),
				tone: .74 - .51 * s,
				gain: 1.12 - .62 * s
			}), 6);
			light.ribbon(12, (s) => ({
				p: shift(tongue(s), Z, .056),
				w: .25 * (1 - s) * life,
				tone: .48,
				gain: life
			}));
		}
	}
	fireWake(f, t);
	for (let i = 0; i < f.count(134); i++) {
		const u = random(i), age = (t - u * .29 - random(i + 337) * .26) / .49;
		if (age <= 0 || age >= 1) continue;
		const start = sweep(u, t - age * .49);
		const velocity = point(1.7 * random(i + 420) - .72, 1.5 + 3.3 * random(i + 113), 2.3 * random(i + 206) - 1.1);
		const path = (s) => {
			const p = shift(start, velocity, s).addScaledVector(wind, .32 * s * s);
			p.y = Math.max(.025, p.y - 5.2 * s * s);
			return p;
		};
		const p = path(age), tone = .88 - .47 * age;
		light.streak(path(Math.max(0, age - .055)), p, .036, tone, (1 - age) * 2.71);
		light.flare(p, .061, tone, 2.3 * (1 - age));
	}
	const burn = ease$1(0, .45, t) * (1 - ease$1(.6, 1, t));
	for (let j = 0; j < 7; j++) light.ribbon(14, (u) => {
		const p = sweep(front * (j + .8 * u) / 7, .14);
		p.y = .047;
		p.z += .043 * Math.sin(5.1 * u + j) + .08 * (random(j) - .5);
		return {
			p,
			w: (.12 + .22 * random(j)) * arc(u),
			tone: .25,
			gain: burn * (.27 + .54 * random(j + 37))
		};
	});
}
function crystal(f, base, axis, width, seed) {
	const { body, light, random } = f;
	const dir = copy(axis).normalize();
	const side = copy(dir).cross(Z).normalize(), front = copy(dir).cross(side);
	const spin = random(seed) * TAU;
	const peak = shift(base, axis).addScaledVector(side, width * (random(seed + 93) - .5));
	const section = (i) => {
		const s = i % 6;
		const a = spin + TAU * s / 6;
		const ray = copy(side).multiplyScalar(Math.cos(a) * width).addScaledVector(front, .72 * width * Math.sin(a));
		const foot = shift(base, ray, .84 + .42 * random(seed + 25 + s));
		foot.y = Math.max(.018, base.y * .91);
		return [foot, shift(shift(base, axis, .56 + .29 * random(seed + s)), ray, .52 + .48 * random(seed + 51 + s))];
	};
	let [a, b] = section(0);
	for (let i = 0; i < 6; i++) {
		const [c, d] = section(i + 1);
		const tone = .14 + .36 * random(seed + 278 + i);
		body.facet(a, b, c, tone, .92, 9);
		body.facet(c, b, d, tone + .06, .84, 9);
		body.facet(b, d, peak, tone + .24, 1.01, 9);
		body.facet(base, a, c, .07, .63, 9);
		if (i % 2 === 0) light.streak(b, peak, width * .081, .83, 1.42);
		a = c;
		b = d;
	}
	return peak;
}
function faultLine(u) {
	return point(-2.2 + 4.4 * u, .042, .8 - 1.55 * u + .24 * Math.sin(u * 21));
}
function ice(f, t) {
	const { light, random } = f;
	const front = ease$1(0, .34, t), glow = 1 - ease$1(.58, .93, t);
	light.ribbon(30, (u) => ({
		p: faultLine(u * front),
		w: .14 * arc(u),
		tone: .89,
		gain: glow * 1.44
	}));
	for (let i = 0; i < 12; i++) {
		const u = (i + .5) / 12, age = t - u * .29, split = ease$1(.47, .73, age);
		const growth = ease$1(.02, .16, age) * (1 - split);
		if (growth <= .001) continue;
		const foot = faultLine(u);
		foot.z += .57 * (random(i + 108) - .5);
		const h = (.69 + arc(u) * 1.38 + 1.45 * random(i + 50)) * growth;
		const tilt = (u - .5) * .78 + .39 * (random(i) - .5);
		const width = (.23 + random(i + 132) * .29) * growth;
		const axis = point(tilt + split, 1, .54 * random(i + 66) - .29).multiplyScalar(h);
		const peak = crystal(f, up(foot, arc(split) * .71), axis, width, i * 37);
		const glint = random(i + 27);
		const flash = Math.max(0, Math.sin(age * 21 + i * 2.7)) ** 3;
		light.flare(peak, (.035 + .16 * flash) * growth, 1, .32 + 1.23 * glint, glint > .58 ? 2 : 1);
		for (const side of [-1, 1]) {
			const key = i + 37 * side + 129;
			const root = shift(foot, Z, width * side * random(key));
			const branch = point(.83 * (random(key + 42) - .5) * growth, 0, 0).addScaledVector(axis, .19 + .27 * random(key + 4)).addScaledVector(Z, width * side * 2.45);
			if (f.detail > .6 || side > 0) crystal(f, root, branch, width * (.49 + .32 * random(key)), key * 3);
			const vapor = up(shift(root, Z, side * (.56 + .38 * random(key))), growth * (.21 + .23 * Math.sin(age * 16 + i)));
			f.mist.flare(vapor, (.65 + .37 * random(key)) * growth, .79, .63 * growth, 1 + random(key));
			light.streak(foot, vapor, .05, .54, growth * .91);
		}
	}
	for (let i = 0; i < f.count(59); i++) {
		const v = (t * 1.32 + random(i + 39)) % 1, g = glow * front * arc(v);
		const p = shift(faultLine(random(i + 28)), radial(i + v * 1.1, .35 + 1.13 * random(i + 410), v * 2.38));
		light.flare(p, .089 * g, .87, 1.57 * g, i % 7 ? 1 : 2);
	}
	burst(f, point(0, .08, 0), (t - .51) / .49, 2.65, 2.62, .92);
	for (let i = 0; i < f.count(29); i++) {
		const age = (t - .52 - random(i + 42) * .19) / .29;
		if (age <= 0 || age >= 1) continue;
		const p = shift(faultLine(random(i + 133)), radial(i * 2.4), age * 1.12);
		p.y += arc(age) * (1.13 + 1.54 * random(i + 70));
		const angle = i + age * 7;
		shard(f, p, radial(angle, .26 * Math.cos(angle), .21 * Math.sin(angle)), .049 * arc(age), .59, 1.3);
	}
}
//#endregion
//#region src/packs/legends/art/spirits.js
function tail(i, t, u, turb) {
	const order = i - 4, wave = i * 1.72 + u * TAU - t * 11;
	const a = order * .336 + .14 * u * Math.sin(t * 7.9 + i * .93);
	const fan = ease$1(.009 * Math.abs(order), .22 + .054 * Math.sin(i * 2.1), t);
	const snap = ease$1(.49 + Math.abs(order) * .012, .665, t);
	const tip = point(0, 1.35, 1.28);
	const bend = point(-Math.cos(a), Math.sin(a), .41);
	const p = point(.033 * order, .43, .24);
	p.addScaledVector(point(2.37 * Math.sin(a), .52 + 2.31 * Math.cos(a), -.56 + 1.04 * Math.cos(wave * .74)), fan * u);
	p.addScaledVector(bend, fan * (arc(u) * .21 * Math.sin(wave) * turb + .29 * u * u * Math.sin(wave * 1.39)));
	p.y += fan * u * .24 * Math.sin(t * 9.1 + i * 3.1);
	return p.lerp(tip, snap * (.68 + .32 * u));
}
function foxMask(f, t, k) {
	const { body, light } = f;
	const pivot = point(0, .68 + .13 * Math.sin(t * 7), .64);
	const at = (x, y, z) => shift(pivot, point(x, y, z).applyAxisAngle(Y, .26 * Math.sin(t * 9)), k);
	const brow = at(0, .42, .18), nose = at(0, -.11, .48), chin = at(0, -.32, .19), back = at(0, .07, -.29);
	for (const s of [-1, 1]) {
		const ear = at(.49 * s, .76, -.07), temple = at(.39 * s, .28, 0), cheek = at(.34 * s, -.073, .16);
		const eye = at(.16 * s, .091, .338), inner = at(.1 * s, .32, .11);
		body.facet(brow, ear, temple, .79, .78, 1);
		body.facet(inner, ear, back, .18, .84, 1);
		body.facet(temple, ear, back, .24, .64, 1);
		body.facet(brow, eye, temple, .89, .86, 1);
		body.facet(brow, nose, eye, .93, .91, 1);
		body.facet(eye, cheek, temple, .61, .72, 1);
		body.facet(eye, cheek, nose, .94, .87, 1);
		body.facet(chin, cheek, nose, .49, .79, 1);
		body.facet(cheek, temple, back, .22, .69, 1);
		body.facet(chin, cheek, back, .12, .65, 1);
		body.facet(at(s * .22, .37, .11), at(s * .44, .651, .006), at(s * .34, .34, .079), .09, .34, 1);
		const corner = at(s * .338, .204, .214), inside = at(s * .069, .042, .447);
		body.facet(corner, inside, at(s * .234, .022, .331), .04, .21, 1);
		light.streak(inside, corner, .056 * k, .82, 1.63);
		body.facet(at(0, .37, .242), at(.076 * s, .26, .302), at(0, .161, .356), .08, .54, 1);
		body.facet(at(.14 * s, .21, .328), at(.32 * s, .29, .098), at(.19 * s, .15, .315), .24, .71, 1);
		light.streak(at(0, .352, .269), at(.076 * s, .253, .316), .021 * k, .68, 1.18);
		light.streak(at(.076 * s, .253, .316), at(0, .165, .365), .021 * k, .68, 1.18);
		for (let i = 0; i < 3; i++) {
			const start = at(s * .21, -.03 - .034 * i, .36);
			const end = at(s * (.55 + .08 * i), .12 - .13 * i, .24);
			light.streak(start, end, .034 * k, .68, .94);
		}
	}
	body.bulb(nose, .057 * k, .06, .33);
	light.flare(brow, .17 * k, .91, 1.24, 2);
}
function fox(f, t) {
	const { body, light, turb } = f;
	const gain = ease$1(0, .12, t) * (1 - ease$1(.62, .715, t));
	if (gain > .001) {
		for (let i = 0; i < 9; i++) {
			const path = (u) => tail(i, t, u, turb);
			body.tube(31, 8, Z, (u) => {
				const w = (.104 + .108 * u) * arc(u) ** .71 * gain;
				return {
					p: path(u),
					w: w * 1.15,
					h: w,
					tone: .16 + .44 * u,
					gain: .81
				};
			});
			for (const sign of [-1, 1]) light.ribbon(40, (u) => {
				const a = sign * Math.PI * .5 + 9.4 * u + t * 8;
				return {
					p: shift(path(u), radial(a), gain * .217 * arc(u)),
					w: gain * Math.sqrt(arc(u)) * .081,
					tone: .37 + .47 * u * u,
					gain: 1.11
				};
			});
			light.ribbon(24, (u) => {
				const p = tail(i, t - .058 * u, 1 - u * .58, turb);
				p.y += .36 * u;
				return {
					p,
					w: .087 * gain * arc(u),
					tone: .71,
					gain: 1.24 * (1 - u)
				};
			});
			const tip = path(.976);
			const flicker = .84 + .26 * Math.sin(t * 23 + i * 2.4);
			light.flare(tip, .31 * gain * flicker, .86, .96);
			body.tube(10, 4, Z, (u) => {
				return {
					p: shift(tip, point(.116 * Math.sin(t * 15 + i + 5 * u), .32, -.05), gain * u * flicker),
					w: .085 * gain * arc(u) ** .72 * (1.3 - u) * flicker,
					tone: .86 - .61 * u,
					gain: 1.52 - .63 * u
				};
			}, 6);
		}
		foxMask(f, t, gain);
	}
	const at = point(0, 1.35, 1.28);
	const flash = ease$1(.57, .66, t) * (1 - ease$1(.66, .91, t));
	light.flare(at, 1.06 * flash, .81, 1.73 * flash, 2);
	burst(f, at, (t - .64) / .36, 2.31, 1.9, .76);
	sparks(f, point(0, .07, 0), 2.6, 1.87, t, .68);
}
function knot(f, at, t, r) {
	const { body, light, random } = f;
	const path = (u) => {
		const a = TAU * u, b = a * 2 + t * 3.1, d = .37 + .15 * Math.cos(3 * a);
		return shift(at, point(d * Math.cos(b), d * Math.sin(b), .23 * Math.sin(3 * a)), r);
	};
	body.tube(106, 10, Z, (u) => ({
		p: path(u),
		w: .066 * r,
		tone: .32 + .14 * arc(6 * u),
		gain: 1.14
	}), 9);
	body.bulb(at, .128 * r, .76, 1.09);
	light.flare(at, .62 * r, .48, 1.05);
	light.ribbon(86, (u) => ({
		p: shift(path(u), Z, .069 * r),
		w: .024 * r,
		tone: .87,
		gain: .81 + .56 * Math.sin(6 * TAU * u - 22 * t)
	}));
	for (const s of [-1, 1]) {
		const tie = (u) => shift(at, point(s * (.12 + .34 * u * u) + .1 * u * Math.sin(u * 7 - t * 18), -.17 - .74 * u, .12 + .17 * Math.sin(u * 4 + s * t * 6)), r);
		body.tube(27, 10, Z, (u) => ({
			p: tie(u),
			w: r * .032,
			tone: .44,
			gain: 1.03
		}), 6);
		const cord = tie(1);
		body.bulb(cord, .068 * r, .84, 1.33);
		for (let i = 0; i < 10; i++) light.ribbon(12, (u) => {
			const p = shift(cord, radial(i * 2.4, .043 + .063 * u, -u * (.24 + .12 * random(i))), r);
			p.x += u * r * (s * .15 + .063 * Math.sin(t * 18 + 2 * u));
			return {
				p,
				w: .025 * r * (1 - u * u),
				tone: i % 3 ? .37 : .79,
				gain: 1.1
			};
		});
	}
	for (let i = 0; i < f.count(59); i++) {
		const p = shift(at, radial(random(i) * TAU + t * 6, r * (.25 + random(i + 47) * .56), (random(i + 96) - .5) * 1.46 * r));
		const w = arc((random(i + 436) + t * 1.68) % 1);
		light.flare(p, (.031 + .038 * w) * r, .78, 1.3 * w);
	}
}
function thread(f, t) {
	const { body, light, random } = f;
	const bind = ease$1(0, .32, t), tight = ease$1(.43, .62, t), sever = ease$1(.62, .93, t);
	const radius = bind * (1.59 - .91 * tight), weight = bind * (1 - sever);
	const at = point(0, .32 + 1.5 * bind, 0);
	const count = 6 + Math.round(5 * f.detail);
	if (weight > .001) knot(f, at, t, (.96 + .12 * tight) * radius * (1 - sever));
	if (weight > .001) for (let i = 0; i < count; i++) {
		const angle = i * TAU / count;
		const tilt = 1.16 * Math.sin(angle * 3 + t * .72);
		const rotate = (p) => p.applyAxisAngle(Z, tilt).applyAxisAngle(Y, angle + 1.97 * t);
		const x = rotate(point(1, 0, 0)), y = rotate(copy(Y)), z = rotate(copy(Z));
		const path = (u) => {
			const a = TAU * (u + angle * .17) + 1.75 * t;
			const flutter = .26 * Math.sin(3 * a + t * 13) * (1 - tight);
			const stretch = 1.13 + .39 * Math.sin(angle * 4);
			const p = shift(at, x, Math.cos(a) * radius * stretch).addScaledVector(y, Math.sin(a) * radius * .76).addScaledVector(z, flutter * radius);
			if (sever > 0) p.addScaledVector(radial(angle + (u - .5) * 2.1, 1.27 + .22 * Math.sin(t * 38 + 4 * a), -1.22), sever);
			return p;
		};
		const node = (.32 * random(i) + 1.38 * t) % 1;
		body.tube(52, 10, z, (u) => ({
			p: path(u),
			w: (.008 + .009 * random(i)) * weight,
			tone: .46,
			gain: 1.08
		}), f.detail < .6 ? 4 : 6);
		light.ribbon(65, (u) => {
			const pulse = 1 - ease$1(0, .055, Math.abs(u - node));
			return {
				p: path(u),
				w: .053 * weight,
				tone: .39 + .44 * pulse,
				gain: .59 + 1.81 * pulse
			};
		});
		const knot = path(node);
		body.bulb(knot, .056 * weight, .84, 1.86);
		light.flare(knot, .19 * weight, .96, 1.34, 2);
	}
	const snap = ease$1(.55, .64, t) * (1 - ease$1(.64, .78, t));
	light.flare(at, 1.35 * snap, .93, 2.56 * snap, 2);
	light.ring(at, 1.98 * ease$1(.61, .81, t), .084, .52, snap * 2.1);
	if (weight > .001) for (let i = 0; i < 17; i++) {
		const a = TAU * random(i + 92) + 2.21 * t;
		const p = shift(at, radial(a, 1.21 + .32 * random(i), 1.81 * random(i + 184) - .92), radius);
		const w = weight * .11 * (.34 + random(i + 212));
		const tip = shift(p, radial(a + .62, w, .46 * w));
		const base = shift(p, radial(a + .62, -w, -.46 * w));
		const split = shift(p, radial(a + 1.9, .26 * w, .23 * w));
		body.facet(base, tip, split, .48, .96, 1);
		body.facet(base, tip, mix(p, split, -1), .69, .87, 1);
	}
	burst(f, at, (t - .64) / .36, 2.2, .99, .85);
}
function moon(f, t) {
	const { body, light, random, detail } = f;
	const grow = ease$1(0, .24, t), split = ease$1(.44, .66, t);
	const radius = 1.17 * grow * (1 - ease$1(.69, .91, t));
	const center = point(0, .18 + grow * 1.69, 0);
	const tilt = (p) => p.applyAxisAngle(Z, .33);
	const slices = Math.round(62 * detail);
	if (radius > .002) {
		for (const side of [-1, 1]) {
			const spin = (p) => tilt(p.applyAxisAngle(point(1, 0, 0), -side * .45 * split));
			const at = shift(center, tilt(point(.33, .26, 0)), side * split);
			body.grid(Math.round(22 * detail), slices, 3, (u, v) => {
				const a = u * Math.PI * .5;
				const n = spin(radial(TAU * v, Math.cos(a), side * Math.sin(a)));
				const fracture = .033 * (random(Math.floor(v * slices) % slices + 175) - .5) * split * (1 - u) ** 5;
				return {
					p: shift(at, n, radius + fracture),
					n,
					tone: side,
					gain: 1.04
				};
			});
			if (split > 0) body.grid(3, slices, 5, (u, v) => ({
				p: shift(at, spin(radial(TAU * v)), u * radius),
				n: spin(point(0, -side, 0)),
				tone: .81,
				gain: .9
			}));
			light.ribbon(70, (u) => ({
				p: shift(at, spin(radial(TAU * u)), radius),
				w: .11 * radius,
				tone: .93,
				gain: .17 + split
			}));
		}
		const blade = ease$1(.31, .49, t) * (1 - ease$1(.49, .73, t)), reach = ease$1(.29, .55, t);
		const cut = (u) => shift(center, tilt(point((u - .5) * 5.85, .19 * arc(u), 1.31 * arc(u))));
		for (let i = 0; i < 4; i++) light.ribbon(54, (u) => {
			const p = cut(u * reach);
			p.y += i * .082 * arc(u) * Math.cos(6 * u + i + t * 6);
			p.z -= i * .091 * arc(u);
			return {
				p,
				w: (i ? .039 : .135) * Math.sqrt(arc(u)) * blade,
				tone: i ? .55 : .9,
				gain: i ? .81 : 1.71
			};
		});
		light.flare(cut(reach), .53 * blade, .91, 1.63, 2);
		for (let i = 0; i < 38; i++) {
			const side = i % 2 ? 1 : -1;
			const a = i * 2.4 + t * (1.17 + random(i) * 1.57);
			const p = shift(center, tilt(radial(a, 1.04 + random(i + 41) * .62, .26 * Math.sin(2 * a) + side * (.29 + split * .56))), radius);
			const d = (.019 + .102 * random(i + 173) ** 2) * radius;
			const top = shift(p, radial(a + t * 7, d, d)), base = mix(p, top, -1);
			for (let j = 0; j < 4; j++) {
				const x = shift(p, radial(a + j * TAU / 4, d));
				const y = shift(p, radial(a + (j + 1) * TAU / 4, d));
				body.facet(top, x, y, .23, .69);
				body.facet(base, x, y, .42, .71);
			}
			if (i % 3 === 0) light.flare(p, .13 * radius, .76, .73);
			if (i < 18) f.mist.flare(p, radius * (.31 + .46 * random(i)), .49, .31, 1 + random(i));
		}
	}
	for (let i = 0; i < f.count(89); i++) {
		const u = (t - .55 - random(i + 428) * .19) / .36;
		if (u <= 0 || u >= 1) continue;
		const a = i * 2.4, d = Math.sqrt(random(i));
		const at = shift(center, point(Math.cos(a), Math.sin(a), .29).multiplyScalar(d), 1.05 + u).addScaledVector(radial(a + 3.4 * u), u).addScaledVector(f.wind, u * .34);
		at.y -= 2.38 * u * u;
		const r = .079 * (1 - u) * ease$1(0, .12, u);
		light.ribbon(7, (s) => {
			const b = s * 1.4 * Math.PI + a + u * 5;
			return {
				p: shift(at, point(Math.cos(b), Math.sin(b), 0), r),
				w: r * .72 * arc(s),
				tone: .95,
				gain: 1.8
			};
		});
	}
}
//#endregion
//#region src/packs/legends/art/creatures.js
function eyes({ body, light }, head, r, dragon = false) {
	for (const s of [-1, 1]) {
		const p = head.local(s * r * .82, .28 * r, .51 * r), d = r * (dragon ? .218 : .161);
		const axis = copy(head.side).multiplyScalar(s * .8).addScaledVector(head.forward, .6);
		body.bulb(p, d, .85, 1.13);
		const iris = shift(p, axis, d * .61);
		body.bulb(iris, d * .79, dragon ? .19 : .05, .43, 2);
		const pupil = shift(iris, axis, d * .42);
		body.bulb(pupil, d * .55, .01, .015, 2);
		const dot = shift(pupil, axis, d * .49).addScaledVector(head.high, d * .24);
		light.flare(dot, d * .55, 1, 3.8);
		if (dragon) body.tube(8, 1, head.high, (u) => ({
			p: head.local(s * (.53 + .66 * u) * r, (.33 + .61 * u) * r, (.82 - 1.34 * u) * r),
			w: d * .78 * (1 - u * u),
			h: d * .93 * (1 - u * u),
			tone: .95 - .65 * u,
			gain: 1.13
		}), 6);
	}
}
function finFan(f, frame, k, base, ray, tone) {
	const { body, light } = f;
	const end = (v) => {
		const [x, y, z] = ray(v);
		return frame.local(x * k, y * k, z * k);
	};
	const steps = f.detail > .6 ? 9 : 5;
	body.grid(4, steps, 7, (u, v) => {
		const p = mix(base, end(v), u).addScaledVector(frame.high, .041 * k * arc(u));
		return {
			p,
			n: copy(end(v + .01)).sub(end(v)).cross(copy(p).sub(base)).normalize(),
			tone: tone + u * (.87 - tone),
			gain: .92
		};
	});
	for (let i = 0; i < 4; i++) light.streak(base, end(i / 3), (i ? .009 : .019) * k, .83, .62);
}
function fish(f, path, size, side, t, roll) {
	const pose = (u) => {
		const basis = frame$1(path, u);
		basis.side.applyAxisAngle(basis.forward, roll(u));
		basis.high.crossVectors(basis.forward, basis.side);
		return basis;
	};
	const { body, light } = f, head = pose(0);
	const pigment = (u) => {
		return 1 - .52 * ease$1(-.15, .05, Math.sin(u * 18 + side * 1.88) + .46 * Math.cos(u * 29) + side * .24);
	};
	body.tube(38, 11, Y, (u) => {
		const taper = (1 - u) ** .49 * (.73 + .61 * arc(u) ** .72);
		return {
			p: path(u),
			w: .199 * size * taper,
			h: .233 * size * taper,
			tone: pigment(u),
			gain: 1.04,
			roll: roll(u)
		};
	}, 14);
	const r = .153 * size;
	body.bulb(head.at, r, pigment(0), .91, 2);
	body.bulb(head.local(0, -.038 * size, .109 * size), .061 * size, .69, .79, 1);
	body.tube(12, 1, Y, (u) => ({
		p: head.local(size * (u - .5) * .11, -size * (.043 + .015 * arc(u)), size * (.149 + .018 * arc(u))),
		w: .008 * size,
		tone: .061,
		gain: .21
	}), 5);
	eyes(f, head, r);
	const fin = pose(.27), tail = pose(.91);
	for (const s of [-1, 1]) {
		const base = fin.local(s * .119 * size, -.05 * size, 0);
		const flutter = Math.sin(t * 24 + side * 2.7 + s);
		finFan(f, fin, size, base, (v) => [
			s * (.49 - .39 * v + .097 * arc(v)),
			-.091 - .101 * arc(v) + .106 * flutter,
			-.19 - .31 * v - .11 * arc(v)
		], .58);
		finFan(f, tail, size, tail.at, (v) => [
			.124 * arc(v) * s + .12 * flutter,
			s * (.42 * (1 - v) + .048 * arc(v)),
			-.26 - .36 * (1 - v) ** 2
		], .56);
		const gill = pose(.13);
		body.tube(10, 7, gill.forward, (u) => ({
			p: gill.local(s * size * (.12 + .071 * arc(u)), (.127 - .252 * u) * size, -.046 * arc(u) * size),
			w: .012 * size,
			tone: .62,
			gain: .91
		}), 5);
		light.ribbon(9, (u) => ({
			p: head.local(s * (.09 + .22 * u) * size, -.045 * size - .09 * u * u * size, (.12 - .18 * u) * size),
			w: .021 * (1 - u) * size,
			tone: .89,
			gain: 1.11
		}));
	}
	finFan(f, fin, size, path(.35), (v) => [
		0,
		.13 + .21 * arc(v) ** .58,
		.22 - .72 * v
	], .49);
}
function koiHead(time, side) {
	const t = time + side * .036;
	const phase = (t - .19) / .556;
	const jump = Math.max(0, 4 * phase * (1 - phase));
	const kick = ease$1(.02, .24, t) + ease$1(.66, .91, t);
	const a = 5.34 * (t - .49) + .81 * (kick - 1) + side * Math.PI * .5 + .09;
	return radial(a, 1.38 + .25 * Math.sin(a * 1.6 + side) + .17 * jump, .14 + (2.72 + .21 * side) * jump * ease$1(0, .27, jump) + .06 * Math.sin(t * 21 + side));
}
function koiSpine(t, s, length, beat) {
	const samples = [koiHead(t, s)], distance = [0];
	for (let i = 1; i <= 86 && distance.at(-1) < length * 3.1; i++) {
		const p = koiHead(t - i / 100, s);
		distance.push(distance.at(-1) + samples.at(-1).distanceTo(p));
		samples.push(p);
	}
	return (u) => {
		const d = u * length;
		let i = 1;
		while (i < distance.length - 1 && distance[i] < d) i++;
		const p = mix(samples[i - 1], samples[i], (d - distance[i - 1]) / Math.max(1e-4, distance[i] - distance[i - 1]));
		const wag = .14 * Math.sin(beat - 5.8 * u) * Math.min(u * u, 1);
		return shift(p, radial(Math.atan2(p.z, p.x)), wag);
	};
}
function koi(f, t) {
	water(f, t);
	for (const s of [-1, 1]) {
		const age = t + .036 * s;
		const life = ease$1(.025, .16, age) * (1 - ease$1(.84, .96, age));
		if (life <= .001) continue;
		const size = life * (1 + .09 * s);
		const beat = age * 24 + 5.4 * ease$1(.08, .26, age) + 4.8 * ease$1(.68, .85, age) + s;
		const roll = (u) => .23 + .46 * Math.sin((age - .11) * 9.4 - u * .81) + .13 * Math.sin(beat - u * 4);
		const path = koiSpine(t, s, 1.39 * (1 + .09 * s), beat);
		fish(f, path, size, s, beat / 24, roll);
		for (const entry of [.19, .746]) {
			const phase = (age - entry) / .18;
			if (phase <= 0 || phase >= 1) continue;
			const contact = koiHead(entry - .036 * s, s);
			f.light.ribbon(40, (u) => ({
				p: shift(contact, radial(u * TAU, .18 + 1.05 * phase, .12 + .04 * Math.sin(36 * u))),
				w: .074 * arc(phase),
				tone: .95,
				gain: 1.1 * (1 - phase)
			}));
		}
		const wake = (u) => {
			const p = path(.93 + 1.94 * u);
			p.y = mix(p, point(0, .15, 0), u ** 1.37).y;
			return p;
		};
		f.body.tube(41, 6, Y, (u) => ({
			p: wake(u),
			w: life * (.026 + .074 * arc(u)) * (.71 + .28 * Math.sin(24 * u - t * 17)),
			tone: .021,
			gain: .96
		}), 6);
		for (let i = 0; i < 4; i++) {
			const offset = i * .2;
			f.light.ribbon(42, (u) => {
				const a = s * 1.54 + u * 4.3 + offset * TAU - t * 7;
				const p = shift(wake(u), radial(a), arc(u) * .21);
				p.y = Math.max(.08, p.y);
				return {
					p,
					w: (i === 0 ? .096 : .04) * life * arc(u),
					tone: i % 2 ? .04 : .97,
					gain: i % 2 ? 1.79 : .82
				};
			});
		}
		for (let i = 0; i < 23; i++) {
			const u = (f.random(i + 26) + t * 1.81) % 1;
			const p = shift(wake(u), radial(i * 2.4, .34 * arc(u), f.random(i) * .27));
			f.light.flare(p, .071 * arc(u) * life, i % 3 ? .87 : .08, 1.79 * life);
		}
	}
}
const diamond = Array.from({ length: 5 }, (_, i) => {
	const angle = TAU * i / 4;
	return {
		x: Math.cos(angle),
		z: Math.sin(angle)
	};
});
function droplet(body, light, drop, size, dragon) {
	const top = up(drop, size * 1.52), bottom = up(drop, -size * 1.19);
	const radius = size * .69;
	let a = point(drop.x + radius, drop.y, drop.z);
	for (let m = 1; m < diamond.length; m++) {
		const corner = diamond[m];
		const b = point(drop.x + radius * corner.x, drop.y, drop.z + radius * corner.z);
		body.facet(a, b, top, dragon ? .57 : .14, 1.21, 1);
		body.facet(a, b, bottom, .81, .94, 1);
		a = b;
	}
	light.flare(top, size * 1.41, .93, 1.16);
}
function spray(f, t, amount, dragon) {
	const { body, light, mist, random } = f;
	for (let i = 0; i < 17; i++) {
		const phase = (random(i) + 1.73 * t) % 1;
		const curve = arc(phase);
		const a = TAU * i / 17 + 1.53 * t;
		const turn = .15 + .46 * random(i + 88), spread = .24 + .32 * phase;
		const r = (dragon ? .78 : 1.24) + .34 * random(i + 70);
		const h = (.39 + .74 * random(i + 190)) * amount * curve;
		const path = (u) => radial(a + turn * u, r + u * spread, .064 + h * arc(u * .77));
		if (i % 2 === 0) body.tube(11, 6, Y, (u) => ({
			p: path(u),
			w: (.08 + .08 * random(i)) * amount * (1 - u) * curve,
			h: .052 * (1 - u) * amount,
			tone: dragon ? .42 : .018,
			gain: .84
		}), 5);
		light.ribbon(12, (u) => ({
			p: path(u),
			w: .064 * arc(u) * amount,
			tone: .91,
			gain: 1.2 * curve
		}));
		const p = up(path(.91), h * .31);
		light.flare(p, .062 * amount, .96, 1.78 * curve);
		for (let j = 0; j < 3; j++) {
			const d = (.018 + .032 * random(i + 27 * j)) * curve * amount;
			droplet(body, light, shift(p, radial(i + j, .11 + j * .061, h * (.04 + j * .24))), d, dragon);
		}
		mist.flare(radial(a, r * 1.16, .19), (.46 + .31 * random(i)) * amount, dragon ? .53 : .91, .44 * amount, 1 + random(i));
	}
}
function water(f, t) {
	const { body, light, random } = f;
	const height = ease$1(0, .14, t) * (1 - ease$1(.82, 1, t));
	spray(f, t, height, false);
	const rows = Math.round(24 * f.detail);
	body.grid(rows, rows * 2, 12, (u, v) => {
		const a = TAU * v, b = u * 23 - t * 17 + 1.11 * Math.sin(a * 4 + t * 8) + .39 * Math.sin(a * 9 + u * 17);
		const h = (.156 + .071 * Math.sin(b) + .055 * Math.cos(a * 7 + b * .41)) * arc(u) * height;
		return {
			p: radial(a, u * (2.19 + .13 * Math.cos(a * 5 + t * 6) + .134 * Math.sin(a * 8 - t * 13)) * height, h + .027),
			n: radial(a, -.79 * Math.cos(b), 1).normalize(),
			tone: .01 + .04 * Math.sin(b),
			gain: .78 + .31 * Math.cos(b)
		};
	});
	for (let i = 0; i < 4; i++) {
		const phase = (t * 1.8 + i * .25) % 1;
		light.ribbon(68, (u) => {
			const a = u * (2.58 + i * .43) + 1.4 * i + t * 3.1;
			return {
				p: radial(a, .31 + 1.91 * phase + .056 * Math.sin(a * 6 + phase * 14), .21 + .06 * Math.sin(a * 9 + t * 9)),
				w: .046 * arc(u),
				tone: .94,
				gain: .83 * height * arc(phase)
			};
		});
	}
	for (let i = 0; i < f.count(59); i++) {
		const u = (random(i) + t * 1.67) % 1;
		const p = radial(i * 2.4 + u * .42, .81 + u * 1.37, .04 + height * (.42 + 1.47 * random(i + 94)) * arc(u));
		light.flare(p, height * .076 * arc(u), .89, 1.34);
	}
}
function claws(f, path, t, k) {
	const { body } = f;
	for (const s of [-1, 1]) for (const u of [.119, .58]) {
		const hip = frame$1(path, u);
		const size = k * (u < .2 ? 1 : .73);
		const at = (x, y, z) => hip.local(x * size, y * size, z * size);
		const stride = .14 * Math.sin(t * 13 + u * 6 + s * 1.1);
		const root = at(s * .105, 0, 0), elbow = at(.43 * s, -.14, -.27 + stride);
		const ankle = at(.53 * s, -.48 + stride, .039), paw = at(.55 * s, -.56 + stride, .23);
		const points = [
			root,
			elbow,
			ankle,
			paw
		];
		body.tube(21, 2, hip.forward, (x) => {
			const i = Math.min(2, Math.floor(x * 3));
			return {
				p: mix(points[i], points[i + 1], x * 3 - i),
				w: size * (.096 - .049 * x + .027 * x ** 5),
				tone: .34 + .21 * x,
				gain: .95
			};
		}, 7);
		for (let i = -1; i <= 1; i++) {
			const end = at(.55 * s + .091 * i, -.61 + stride, .37 - .056 * Math.abs(i));
			body.tube(6, 1, hip.side, (x) => ({
				p: shift(mix(paw, end, x), hip.high, size * .07 * arc(x)),
				w: size * .037 * (1 - x),
				tone: .76 + .21 * x,
				gain: 1.04
			}), 5);
		}
	}
}
function dragon(f, t) {
	const { body, light } = f;
	const gain = ease$1(0, .18, t) * (1 - ease$1(.76, .93, t));
	if (gain > .001) {
		const path = (u) => {
			const a = (t - .86 * u) * TAU * 1.47 - 4.31 + u * .36 * Math.sin(9 * t - 6 * u);
			const r = 1.51 + .43 * Math.sin(6.31 * u + t * 5.19);
			const rise = ease$1(0, .55, t - .53 * u), dive = ease$1(.55, .834, t - .13 * u);
			const dip = .58 * arc(Math.min(1, u * 2.15)) ** 1.7 * rise * (1 - dive);
			const p = radial(a, r, .37 + 2.58 * rise - 2.21 * dive + .22 * Math.sin(a * 2) - dip);
			p.z *= .81;
			return p;
		};
		body.tube(104, 2, Y, (u) => ({
			p: path(u),
			w: .233 * gain * Math.sqrt(1 - u),
			tone: .37 + .04 * Math.cos(u * TAU * 9),
			gain: .91
		}), 14);
		dragonHead(f, frame$1(path, 0), gain * 1.12, t);
		claws(f, path, t, gain);
		for (let i = 0; i < 42; i++) {
			const u = (i + .65) / 44, r = .22 * gain * Math.sqrt(1 - u);
			const ridge = frame$1(path, u);
			const top = ridge.local(.31 * Math.sin(i + t * 13) * r, (1.48 + .65 * f.random(i)) * r, -1.34 * r);
			const base = path(u + .027);
			body.facet(ridge.at, top, base, .69, .97, 1);
			body.facet(ridge.local(.21 * r, .13 * r, 0), top, base, .81, 1.01, 1);
			light.streak(ridge.at, top, .045 * gain, .94, .87);
		}
		for (const sign of [-1, 1]) {
			light.ribbon(76, (u) => {
				const wave = .65 * Math.sin(TAU * u * 4 - 7 * t);
				return {
					p: frame$1(path, u).local(.24 * sign * gain * Math.sqrt(1 - u), .11 * wave, 0),
					w: .043 * gain * (1 - u),
					tone: .88,
					gain: 1.04
				};
			});
			body.tube(24, 7, Y, (u) => {
				return {
					p: frame$1(path, .86 + .14 * u).local(.22 * gain * sign * arc(u), .12 * gain * arc(u), 0),
					w: .071 * gain * arc(u),
					h: .047 * gain * arc(u),
					tone: .67,
					gain: 1
				};
			}, 5);
		}
		spray(f, t, gain, true);
	}
	burst(f, point(0, .1, .68), (t - .73) / .27, 2.1, 2.48, .86);
}
function dragonHead(f, head, k, t) {
	const { body, light } = f;
	const at = (x, y, z) => head.local(x * k, y * k, z * k);
	const jaw = .031 * Math.sin(t * 16) + .033 * arc(t) ** 2;
	body.bulb(head.at, k * .285, .37, .98, 2);
	body.tube(12, 2, head.high, (u) => ({
		p: at(0, .016 + .044 * arc(u), .54 * u),
		w: k * (.23 - .12 * u),
		h: k * (.16 - .09 * u),
		tone: .41,
		gain: 1.05
	}));
	body.tube(11, 2, head.high, (u) => ({
		p: at(0, -.22 + .051 * arc(u) - jaw * u, .53 * u),
		w: k * (.167 - .092 * u),
		h: k * .055,
		tone: .69,
		gain: .81
	}));
	body.bulb(at(0, .027, .529), k * .105, .25, .91, 2);
	body.bulb(at(0, -.22 - jaw, .53), k * .059, .63, .94, 2);
	body.facet(at(0, -.085, .41), at(-.131, -.19, .25), at(.131, -.19, .25), .11, .22, 1);
	eyes(f, head, .286 * k, true);
	for (const s of [-1, 1]) {
		const horn = (u) => at(s * (.139 + .23 * u), .17 + .59 * u + .061 * Math.sin(6 * u), -.03 - .67 * u);
		body.tube(17, 1, head.side, (u) => ({
			p: horn(u),
			w: k * (.078 - .078 * u),
			tone: .6 + .32 * u,
			gain: 1.07
		}), 7);
		for (let i = 0; i < 2; i++) {
			const root = horn(.37 + .21 * i);
			const tip = shift(root, head.high, .22 * k).addScaledVector(head.side, .14 * s * k);
			body.tube(7, 1, head.forward, (u) => ({
				p: shift(mix(root, tip, u), head.forward, .036 * arc(u) * k),
				w: k * .041 * (1 - u),
				tone: .81,
				gain: 1.08
			}), 5);
		}
		body.bulb(at(.075 * s, .069, .584), .029 * k, .02, .15);
		shard(f, at(.087 * s, -.015, .49), copy(head.high).multiplyScalar(-.11 * k), .023 * k, .95, 1.16);
		shard(f, at(.064 * s, -.194 - jaw, .47), copy(head.high).multiplyScalar(.085 * k), .021 * k, .92, .89);
		const chin = at(.11 * s, -.016, .47);
		for (let i = 0; i < 4; i++) {
			const base = at(.09 * s, -.2, .43 - .081 * i);
			const tip = at((.06 + .061 * i) * s, -.41 - .041 * i, .32 - .134 * i);
			body.facet(base, tip, at(.079 * s, -.16, .5 - .086 * i), .73, .95, 1);
			light.streak(base, tip, .027 * k, .81, 1);
		}
		light.ribbon(26, (u) => {
			return {
				p: shift(chin, head.side, s * .86 * u * k).addScaledVector(head.high, -.19 * Math.sin(6 * u + Math.sin(11 * t) * u) * k).addScaledVector(head.forward, -u * u * k),
				w: .043 * k * (1 - u),
				tone: .88,
				gain: 1.51
			};
		});
		for (let i = 0; i < 6; i++) {
			const v = i * .2;
			const mane = (u) => at(s * (.18 + (.16 + .27 * v) * u), .19 - .31 * v + u * (.24 - .31 * v + .1 * Math.sin(t * 14 + i + u * 7)), -(.04 + .87 * u));
			body.tube(13, 7, head.side, (u) => ({
				p: mane(u),
				w: .053 * k * arc(u),
				h: .076 * k * arc(u),
				tone: .73 - .33 * u,
				gain: .91
			}), 5);
			light.ribbon(12, (u) => ({
				p: mane(u),
				w: .037 * k * (1 - u),
				tone: .87,
				gain: .97
			}));
		}
	}
}
//#endregion
//#region src/packs/legends/art/earth.js
function slab(frame, { start, end, offset, height, heat, key }) {
	const { body, light, random } = frame;
	const center = shift(mix(start, end, .5), offset, .38);
	const lateral = copy(end).sub(start);
	const crown = up(shift(center, offset, -.23 + .32 * random(key)), height * (.87 + .28 * random(key + 416)));
	const twist = random(key + 311) * .72;
	const cut = (j) => {
		const angle = j * TAU / 7 + twist;
		const dx = Math.cos(angle) * (.58 + .33 * random(key + j));
		const dy = Math.sin(angle) * (.42 + .21 * random(key + 25 + j));
		const foot = shift(center, lateral, dx).addScaledVector(offset, dy);
		return {
			foot,
			shoulder: up(mix(foot, center, .14 * random(key + j)), height * (.23 + .21 * random(key + 54 + j))),
			edge: up(mix(foot, crown, .24 + .29 * random(key + 67 + j)), height * (.29 - .36 * dy))
		};
	};
	const first = cut(0);
	let prev = first;
	for (let i = 1; i <= 7; i++) {
		const next = i === 7 ? first : cut(i);
		const tone = .031 + .13 * random(key + 293 + i);
		body.facet(prev.foot, prev.shoulder, next.foot, tone, .63);
		body.facet(next.foot, prev.shoulder, next.shoulder, tone, .71);
		body.facet(prev.shoulder, prev.edge, next.shoulder, tone, .8);
		body.facet(next.shoulder, prev.edge, next.edge, tone, .92);
		body.facet(prev.edge, next.edge, crown, tone + .07, .98);
		if (i === 3 || i === 5) light.streak(prev.edge, crown, .042, .76, .98 * heat);
		prev = next;
	}
	light.streak(start, crown, .063, .76, 1.12 * heat);
}
function debris(f, start, dir, t, i, heat) {
	const { body, light, random } = f;
	const age = t * (1 + .65 * random(i + 293));
	if (age <= 0 || age >= 1) return;
	const size = (.021 + .102 * random(i + 18)) * Math.sqrt(arc(age));
	const p = up(shift(start, dir, age), (.38 + 2.42 * random(i + 317)) * 4 * age * (1 - age));
	const axis = radial(i + 13 * age, size, size);
	const top = shift(p, axis), bottom = shift(p, axis, -1.34);
	let a = shift(p, radial(age * 6, size));
	for (let j = 0; j < 4; j++) {
		const b = shift(p, radial((j + 1) * TAU / 4 + age * 6, size));
		body.facet(a, b, top, .09, .92);
		body.facet(a, b, bottom, .33, .62 * heat);
		a = b;
	}
	light.flare(bottom, size * 2.35, .67, heat * .81);
}
const seam = (u) => point(4.45 * (u - .5), .041, .68 - 1.42 * u + .16 * Math.sin(u * 46) + .12 * Math.sin(u * 11));
function quake(f, t) {
	const { light, random } = f;
	const front = ease$1(.02, .33, t), fade = 1 - ease$1(.68, 1, t);
	light.ribbon(64, (u) => ({
		p: seam(u * front),
		w: arc(u) * .37,
		tone: .69,
		gain: 2.31 * fade
	}));
	for (let i = 0; i < 19; i++) {
		const u = i / 19, age = t - u * .28, lift = ease$1(.035, .19, age) * fade;
		if (lift < .001) continue;
		const a = seam(u), b = seam(u + 1 / 19), seed = random(i);
		const h = lift * (.17 + .77 * arc(u) + .58 * seed), heat = lift * (.55 + .87 * seed);
		const pillar = (1 - ease$1(.16, .63, age)) * lift;
		const tip = point(.39 * (seed - .5), 1 + 2.55 * seed, .53 * (random(i + 39) - .5)).multiplyScalar(pillar);
		light.ribbon(8, (s) => ({
			p: shift(a, tip, s),
			w: (1 - s) * (.08 + .28 * seed),
			tone: .53 + .2 * (1 - s),
			gain: heat * (1 - s) * pillar * 2.03
		}));
		light.streak(a, shift(a, tip), .053, .91, pillar * heat * 1.52);
		for (const sign of [-1, 1]) {
			const key = i * 17 + sign * 116, grain = random(key + 113);
			const axis = point((.21 + .53 * grain) * sign, 0, sign), gap = (.083 + .19 * seed) * lift;
			const p = shift(a, axis, gap), q = shift(b, axis, gap), out = copy(axis).multiplyScalar((.41 + .58 * grain) * lift);
			slab(f, {
				start: p,
				end: q,
				offset: out,
				height: h * (.42 + .69 * grain),
				heat,
				key
			});
			const dust = up(shift(a, axis, .32 + age * 1.72), (.13 + .55 * age) * lift);
			f.mist.flare(dust, (.4 + .42 * grain) * lift, .18 + .12 * grain, .62 * lift, 1 + grain);
			const edge = shift(p, out), fork = shift(edge, axis, seed * .58);
			light.streak(edge, fork, .049, .65, heat * 2.1);
			light.streak(fork, shift(fork, axis, .22).add(point(.29, 0, 0)), .033, .67, heat);
			light.streak(a, p, .082, .92, heat);
			debris(f, a, axis.multiplyScalar(.74 + grain), (age - .1) / .58, key, heat);
		}
	}
	burst(f, point(0, .15, 0), (t - .16) / .72, 2.38, 2.61, .91);
}
function meteor(f, t) {
	const { body, light, random, mist } = f;
	const fall = Math.min(1, t / .26), size = ease$1(0, .09, t) * (1 - ease$1(.26, .345, t));
	const path = point(1.8, 4.05, -1.32);
	const at = up(copy(path).multiplyScalar(1 - fall * fall), .19);
	const axis = path.normalize(), x = copy(axis).cross(Z).normalize(), z = copy(x).cross(axis);
	body.bulb(at, .266 * size, .68, .95);
	const front = point(.33, .31, 1).normalize();
	const side = copy(front).cross(x).normalize();
	const edge = (i) => {
		const a = i * TAU / 10 + t * 6.8;
		const r = (i % 2 ? .28 : .68) * size;
		return shift(at, side, Math.cos(a) * r).addScaledVector(x, Math.sin(a) * r);
	};
	for (let i = 0; i < 10; i++) {
		const p = edge(i), q = edge(i + 1);
		for (const sign of [-1, 1]) {
			const tip = shift(at, front, sign * .31 * size);
			body.facet(p, q, tip, i % 2 ? .46 : .71, 1.04, 1);
			light.streak(tip, p, .036 * size, .87, .94);
		}
		light.streak(p, q, .071 * size, .93, 1.41);
		if (i % 2 === 0) light.flare(p, .16 * size, .8, 1.24, 2);
	}
	for (let i = 0; i < 9; i++) {
		const a = i * TAU / 9 + t * 12;
		light.ribbon(27, (u) => {
			const b = a + 1.86 * u + .48 * Math.sin(6 * u + i), k = (.19 + .23 * arc(u) + .16 * u) * size;
			return {
				p: shift(at, axis, u * (2.59 + random(i) * 1.32) * size).addScaledVector(x, Math.cos(b) * k).addScaledVector(z, Math.sin(b) * k),
				w: (1 - u) * size * (.071 + .18 * arc(u)),
				tone: .32 + .41 * (1 - u),
				gain: 1.19 * (1 - u)
			};
		});
	}
	for (let i = 0; i < 31; i++) {
		const u = (random(i) + t * 2.7) % 1, v = random(i + 59), r = (.31 + .47 * v) * size;
		const p = shift(at, axis, (.28 + 3.55 * u) * size).addScaledVector(x, Math.sin(i + u * 4) * r).addScaledVector(z, Math.cos(i + u * 4) * r);
		const k = arc(u) * size;
		if (i % 2 === 0) mist.flare(p, k * (.61 + v * .39), .24 + .32 * v, .49 * k, 1 + v);
		light.streak(p, shift(p, axis, .23 * k), .023 * k, .77, 2.1 * k);
		light.flare(p, .053 * k, .86, 1.76 * k);
	}
	light.flare(shift(at, Z, .33), size * .74, .63, .89, 2);
	light.streak(shift(at, axis, .28), shift(at, axis, 1.73 * size), .22 * size, .89, 1.66);
}
function star(f, t) {
	if (t < .345) meteor(f, t);
	const { body, light, random } = f;
	const age = t - .26, ground = point(0, .069, 0);
	const lock = ease$1(0, .245, t) * (1 - ease$1(.26, .32, t));
	for (let i = 0; i < 15; i++) {
		const ray = radial(TAU * i / 15 + t + .14 * random(i));
		const a = shift(ground, ray, .35 * lock);
		const b = shift(ground, ray, (1.13 + .46 * random(i)) * lock);
		const crack = shift(mix(a, b, .66), radial(i * 2.4), .15 * lock);
		light.streak(a, crack, .057, .52, lock);
		light.streak(crack, b, .046, .64, lock);
		light.flare(b, .084 * lock, .77, .94);
	}
	if (age < 0) return;
	const pulse = 1 - ease$1(0, .14, age), heat = 1 - ease$1(.3, .74, age);
	const rise = ease$1(0, .103, age) * heat, shock = ease$1(0, .37, age);
	light.flare(up(ground, .41), 1.16 * pulse, .72, 1.38 * pulse, 2);
	if (age === 0) return;
	light.ring(up(ground, .18), 2.93 * shock, .159 * (1 - shock), .82, heat * 1.86);
	burst(f, ground, age / .69, 2.85, 3.62, .76);
	for (let i = 0; i < 26; i++) {
		const a = TAU * i / 26, ray = radial(a);
		const p = shift(ground, ray, .97 * rise), q = shift(ground, radial(a + .234), .97 * rise);
		const h = rise * (.22 + .58 * random(i)) * (1 + .16 * Math.cos(age * 46));
		slab(f, {
			start: p,
			end: q,
			offset: copy(ray).multiplyScalar((.48 + .45 * random(i + 52)) * rise),
			height: h,
			heat,
			key: i * 23
		});
		const ash = shift(ground, ray, 1.12 * rise + shock * 1.08);
		ash.y += rise * (.24 + .58 * random(i + 25));
		f.mist.flare(ash, .71 * rise, .14 + .23 * random(i), heat * .53, 1 + random(i + 91));
		body.facet(ground, p, q, .22, .85);
		const split = shift(shift(ground, ray, .58 * rise), radial(a + 1.57), .085);
		light.streak(up(ground, .026), up(split, .031), .067, .65, 1.58 * heat);
		light.streak(up(split, .031), up(p, .025), .045, .76, 1.41 * heat);
		debris(f, p, copy(ray).multiplyScalar(1.81), age / .72, i, heat);
		const plume = arc(Math.min(1, age / .55)), high = (.44 + 1.88 * random(i + 84)) * plume;
		light.ribbon(10, (u) => {
			return {
				p: up(shift(mix(ground, p, .9), radial(a + 2 * u), u * .49), u * high),
				w: .18 * (1 - u),
				tone: .54,
				gain: heat * plume * (1 - u) * 1.24
			};
		});
	}
}
//#endregion
//#region src/packs/legends/art/index.js
const poses = [
	fire,
	ice,
	fox,
	thread,
	moon,
	dragon,
	quake,
	star,
	koi
];
const surfaces = [
	5120,
	7168,
	4352,
	7424,
	4608,
	8704,
	5120,
	3840,
	7680
];
const lights = [
	5632,
	3584,
	3584,
	3840,
	3840,
	2816,
	3328,
	4608,
	3584
];
const clouds = [
	1216,
	224,
	0,
	0,
	160,
	160,
	320,
	352,
	160
];
function legends(group, r) {
	const variant = r.variant ?? 0;
	const pose = poses[variant];
	const detail = [
		1,
		.79,
		.6,
		.39
	][Math.max(r.quality === "eco" ? 2 : 0, r.lod | 0)];
	const density = T.MathUtils.clamp(r.density ?? 1, .06, 2);
	const { solid, glow, vapor, phase } = dye(r, clouds[variant], pose === fire ? "fire" : pose === moon ? "moon" : null);
	const body = new Batch(group, solid, surfaces[variant], detail, "Legend • surface");
	const light = new Batch(group, glow, lights[variant], detail, "Legend • light");
	const mist = vapor ? new Batch(group, vapor, clouds[variant], detail, "Legend • atmosphere") : null;
	if (mist) mist.mesh.renderOrder = 10;
	const rng = lcg(r.seed ?? r.id ?? 1);
	const stream = Float32Array.from({ length: 1024 }, rng);
	const wind = new T.Vector3();
	const frame = {
		body,
		light,
		mist,
		wind,
		detail,
		random: (i) => stream[i & 1023],
		count: (n) => Math.round(density * n),
		turb: T.MathUtils.clamp(r.turbulence ?? 1, 0, 2)
	};
	const duration = r.duration || 3;
	let previous = -1, wx = NaN, wz = NaN;
	return function tick(seconds, x = 0, z = 0) {
		const t = T.MathUtils.clamp(seconds / duration, 0, 1);
		if (t === previous && x === wx && z === wz) return;
		previous = t;
		wx = x;
		wz = z;
		wind.set(x, 0, z).clampLength(0, 3);
		phase.value = t;
		rewind();
		body.begin();
		light.begin();
		mist?.begin();
		if (t > 0 && t < 1) pose(frame, t);
		body.end();
		light.end();
		mist?.end();
	};
}
//#endregion
//#region src/packs/legends/camera.js
const { sin, cos, min, max, PI } = Math;
const contact = .26;
const isHoshi = (s) => s.variant === 7;
const automatic = (s) => s.viewMode !== "normal" && (!s.shot || s.shot === "auto") && s.main !== false;
const ease = (t, a, b) => {
	const u = min(1, max(0, (t - a) / (b - a)));
	return u * u * (3 - 2 * u);
};
function legendShot(s, phase) {
	return impactMotion({
		...s,
		at: contact
	}, automatic(s) && isHoshi(s) ? phase : 0);
}
function impactTrack(s, rate = s.rate) {
	if (!isHoshi(s) || s.main === false) return null;
	const seconds = (s.duration || 3) / ((rate ?? 1) * (s.energy ?? 1));
	const hold = min((1 - onRoll(s, contact)) * .8, max(0, min(500, s.holdMs ?? 135)) * .001 / seconds);
	return {
		at: contact,
		hold,
		sample: legendShot,
		point: s.contacts?.[0]?.point ?? [
			0,
			.07,
			0
		]
	};
}
const staging = [
	[
		1.6,
		-.18,
		.23
	],
	[
		1.7,
		.31,
		.25
	],
	[
		1.75,
		-.12,
		.21
	],
	[
		1.8,
		.16,
		.22
	],
	[
		1.87,
		-.08,
		.2
	],
	[
		1.85,
		.32,
		.26
	],
	[
		1.05,
		-.33,
		.38
	],
	[
		1.55,
		.25,
		.23
	],
	[
		1.36,
		-.24,
		.27
	]
];
function frame(s, p, seconds, shot) {
	let [y, yaw, elevation] = staging[s.variant] ?? staging[0];
	const travel = automatic(s) ? travelGain(s) : 0;
	let lens = 42;
	if (isHoshi(s)) {
		y += .46 * (1 - ease(p, .08, .23)) * travel;
		const down = ease(p, .253, contact) * (1 - ease(p, .36, .78)) * travel;
		y -= .56 * down;
		elevation += .13 * down;
		lens += shot?.fovDeg ?? legendShot(s, p).fovDeg;
	} else {
		const arc = sin(PI * p) ** 2 * travel;
		yaw += (s.variant % 2 ? 1 : -1) * .19 * arc;
		elevation += .046 * arc;
		lens -= 2.2 * arc;
	}
	const distance = 7.65 * max(1, s.girth ?? 1, s.stretch ?? 1);
	const radius = distance * cos(elevation);
	return {
		eye: [
			radius * sin(yaw),
			y + distance * sin(elevation),
			radius * cos(yaw)
		],
		aim: [
			0,
			y,
			0
		],
		lens,
		bank: 0,
		rush: 0,
		half: distance * Math.tan(lens * PI / 360),
		fitAspect: 1.2
	};
}
//#endregion
//#region src/packs/legends/runtime.js
var runtime_default = definePackRuntime({
	key: "legends",
	kinds: [defineRuntime({
		kind: "legends",
		render: legends,
		camera: {
			story: true,
			rail: true,
			frame,
			impactTrack,
			overview: (s) => s.main === false ? null : frame(s, 0),
			shots: (s) => s.phases ?? [[0, "Establish"]],
			cuts: (s) => isHoshi(s) ? [contact] : []
		},
		loopRestart: true
	})]
});
//#endregion
export { runtime_default as default };
