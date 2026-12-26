/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { j as spin, r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { t as isolate } from "./mini.js";
import { n as isPalette } from "./color.js";
import { a as shapes, i as themes, r as bouquet, t as atlas } from "./pack.js";
import { i as instancedPlane } from "./instanced.js";
import { a as cracks$2, c as sparks$1, d as dynamics, i as clamp, l as tau$2, n as furrows, o as ease$1, r as bolt, s as halo, u as brush } from "./furrows.js";
import * as T from "three";
import { Matrix4, Plane, Raycaster, Vector3 } from "three";
//#region src/packs/atlas/timing.js
const authored = /* @__PURE__ */ new Set([
	"crucible",
	"deflect",
	"wake",
	"roses",
	"furrows",
	"festival",
	"breaker",
	"tremor"
]);
const { sin: sin$24, PI: PI$23 } = Math;
function atlasTime(study, t) {
	if (authored.has(study.paint) || t === 0 || t === 1) return t;
	const hit = study.hit;
	if (hit) {
		if (t === hit) return hit;
		if (t < hit) {
			const u = t / hit;
			return hit * (u - (study.family === "flight" ? .34 : .53) * sin$24(PI$23 * u) / PI$23);
		}
		const u = (t - hit) / (1 - hit), k = study.type === "feedback" ? .58 : .39;
		return hit + (1 - hit) * (u + k * sin$24(2 * PI$23 * u) / (2 * PI$23) + .17 * sin$24(PI$23 * u) / PI$23);
	}
	const beat = study.family === "air" ? 2 : study.family === "fields" ? 1 : 3;
	return t - (study.family === "air" ? .23 : .34) * sin$24(beat * 2 * PI$23 * t) / (beat * 2 * PI$23);
}
//#endregion
//#region src/packs/atlas/florist.js
const floristPetal = `  // Build a cupped blade around the flower axis. The side lobes wrap
  // inward, while the central lip rolls back as the open front reaches it.
  vec3 petal(float x,float v,float rank,float seed){
    float open=smoothstep(shape.z+.075*(1.-rank),shape.z+.265,phase);
    open*=clamp(morph,0.,1.4)*shape.w;
    float scallop=.031*sin(6.*x+seed)+.016*cos(14.*x+seed*3.)+.008*sin(25.*x+seed);
    float side=x*x;
    float cut=v*(1.-.26*side*side-.083*side);
    float lip=pow(cut,5.);
    float spread=.069+1.19*rank;
    float roll=rank*open;
    float bud=(.042+.39*rank)*(.31+sin(2.49*cut));
    float cup=spread*(.065+.75*sin(1.44*cut)+.33*lip+.076*sin(PI*cut));
    float r=mix(bud,cup,open)*(1.-.18*side+.044*x);
    float h=(1.03+.09*rank)*cut-roll*(.29*cut*cut+.29*lip+.134*sin(PI*cut));
    h+=.085*sin(seed+2.*x)*cut+scallop*cut*cut*(.31+rank);
    r+=scallop*lip*.66+roll*.06*lip*cos(x*8.);
    float a=detail.y+x*(1.46-.59*rank)*(.55+.51*sin(v*1.98))+.34*v;
    h+=.017*sin(phase*17.+seed+x)*v*v;
    vec3 local=vec3(cos(a)*r,h,sin(a)*r);
    local.yz=spin(shape.y)*local.yz;
    local.xz=spin(-shape.x)*local.xz;
    return socket.xyz+local*socket.w;
  }`;
const floristIgnition = `    float open=phase*5.8-ignition-rise*t+.41*pigment;
    float end=(1.-phase)*7.-.7*ignition-.14*(1.-t)+.67*pigment;
    if(min(open,end)<0.)discard;`;
const floristEdge = `    float burn=1.-smoothstep(0.,.095,min(open,end));`;
//#endregion
//#region src/packs/atlas/roses.js
const { sin: sin$23, cos: cos$23, PI: PI$22 } = Math;
const TAU$2 = 2 * PI$22;
const vertex$2 = `
  attribute vec4 socket;
  attribute vec4 shape;
  attribute vec4 detail;
  uniform float phase, gravity, force, morph;
  uniform vec2 breeze;
  uniform vec3 focus;
  varying vec2 paper;
  varying vec3 pos;
  varying float ignition;
  varying vec4 paint;
  const float PI=3.14159265;
  ${spin}

${floristPetal}

  vec3 calyx(float x,float v){
    float r=.036+v*(.56+.21*shape.w);
    float a=detail.y+x*(1.-v)*.91;
    float h=-.071+.192*sin(PI*v)+.041*v-.033*x*x;
    vec3 local=vec3(cos(a)*r,h,sin(a)*r);
    local.yz=spin(shape.y)*local.yz;
    local.xz=spin(-shape.x)*local.xz;
    return socket.xyz+local*socket.w;
  }

  vec3 branch(float v){
    vec3 p=socket.xyz*vec3(v*v*(2.-v),v,v);
    p.x+=.1*sin(6.283*v);
    p.z+=.14*sin(PI*v);
    return p;
  }

  vec3 foliage(float x,float v,float seed){
    if(detail.x>1.5){
      float a=x*PI;
      float r=(.052-.029*v)*socket.w;
      return branch(v)+vec3(r*cos(a),0.,r*sin(a));
    }
    float emerge=smoothstep(shape.z,shape.z+.19,phase);
    float reach=shape.w*emerge;
    float width=pow(max(0.,sin(PI*v)),.72)*(.25+.011*sin(v*92.));
    float ridge=.22*sin(PI*v)-.13*v*v-.121*abs(x)*width*3.;
    float wave=.11*sin(13.*phase+seed)*v*v;
    vec3 leaf=vec3(v,ridge+wave+shape.y*v,width*x)*reach;
    leaf.xz=spin(shape.x)*leaf.xz;
    return branch(detail.z)+leaf;
  }

  vec3 drifting(float x,float v,float seed){
    float age=clamp((phase-shape.z)*2.65,0.,1.);
    float a=detail.y+age*1.93;
    float r=.73+1.57*age;
    float size=socket.w*sin(PI*age);
    vec3 p=size*vec3(x*sin(v*PI),v*2.-1.,.51*x*x+.67*v*v);
    p.xy=spin(11.*age+seed)*p.xy;
    p.yz=spin(5.*age+seed)*p.yz;
    p+=vec3(r*cos(a),2.48+.85*age-3.68*age*age,r*sin(a));
    p.xz+=breeze*.18*age;
    return p;
  }

  // Match the Atlas force response and floor cushioning, with a supple
  // anchored base. Shed petals inherit the full acceleration.
  vec3 bendStem(vec3 p){
    float bend=detail.x>2.5&&detail.x<3.5?1.:clamp(p.y*.38,0.,1.);
    float response=1.-exp(-4.*phase);
    vec2 tremor=vec2(sin(phase*11.+p.y),cos(phase*7.+p.x));
    p.xz+=bend*bend*(.074*breeze*response+.06*tremor);
    vec3 offset=p-focus;
    p+=force*.43*response*offset*bend/(1.+.5*dot(offset,offset));
    float freeFall=gravity*1.65*phase*phase*bend;
    float fall=freeFall>0.?p.y*freeFall/(freeFall+.22+max(0.,p.y)):freeFall;
    p.y=max(.008,p.y-fall);
    return p;
  }

  void main(){
    float x=uv.x*2.-1.,v=uv.y,seed=detail.w;
    vec3 p;
    if(detail.x>3.5)p=calyx(x,v);
    else if(detail.x>2.5)p=drifting(x,v,seed);
    else if(detail.x>.5)p=foliage(x,v,seed);
    else p=petal(x,v,detail.z,seed);
    ignition=.145*p.y+.085*length(p.xz);
    p=bendStem(p);
    paper=vec2(x,v);
    paint=detail;
    pos=p;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;
const fragment$2 = `
  uniform float phase;
  uniform vec3 dye,shadow,highlight,leafBase,leafBody,leafRim,ember;
  varying vec2 paper;
  varying vec3 pos;
  varying float ignition;
  varying vec4 paint;
  void main(){
    float x=paper.x,t=paper.y;
    vec2 grain=paper*vec2(4.,6.)+paint.w;
    float pool=fbm(grain)-.5;
    float fleck=noise(15.*grain);
    float salt=hash(floor(grain*77.));
    vec3 N=normalize(cross(dFdx(pos),dFdy(pos)));
    float light=dot(N,normalize(vec3(-.57,.82,.39)));
    float pigment=pool*.58+.083*(fleck-.5)+.043*(salt-.5);
    float border=min(1.-t,.63*(1.-abs(x)));
    float aa=clamp(fwidth(border),.002,.034);
    float trim=1.-smoothstep(.001,.01+aa,border+.018*(fleck-.5));
    float rise=abs(paint.x-2.)<.5 ? .064 : .37;
${floristIgnition}

    vec3 color;
    if(paint.x<.5||abs(paint.x-3.)<.5){
      float form=.082+.65*t*t*t+.19*light-.1*x*x+.13*sin(5.*x+paint.w);
      float wash=form+pigment+.085*smoothstep(-.06,.08,pool);
      color=mix(shadow*.25,dye,smoothstep(.07,.96,wash));
      color+=highlight*.19*smoothstep(.8,1.18,wash);
      float bloom=smoothstep(.1,.18,pool)*(1.-smoothstep(.18,.22,pool));
      color*=1.-.23*bloom;
      float stroke=abs(t-.91+.067*sin(4.*x+paint.w)+.06*pigment);
      float chalk=(1.-smoothstep(.003,.019,stroke))*smoothstep(.54,.85,fleck);
      float gleam=trim*clamp(.44+.44*light+pigment*1.9,.075,1.);
      color=mix(color,highlight,min(1.,gleam+.34*chalk));
    }else{
      float center=1.-smoothstep(.004,.033,abs(x));
      float rib=abs(fract(7.*t-1.6*abs(x)+.19*pool)-.5);
      float veins=.28*center+.15*(1.-smoothstep(.012,.062,rib));
      float depth=.19+.13*t+.19*light+pigment*1.87-.13*x;
      color=mix(leafBase,leafBody,clamp(depth,.0,1.));
      if(paint.x<1.5)color+=leafRim*(veins*(1.-t)+.19*trim);
    }
${floristEdge}
    gl_FragColor=vec4(mix(color,ember,burn),1.);
  }
`;
function garden(f, low, { flowers, shed }) {
	const grid = new T.PlaneGeometry(1, 1, low ? 15 : 32, low ? 10 : 21);
	const geometry = new T.InstancedBufferGeometry();
	geometry.setIndex(grid.index);
	geometry.setAttribute("position", grid.attributes.position);
	geometry.setAttribute("uv", grid.attributes.uv);
	const sockets = [], shapes = [], details = [];
	function sprout(flower, part, angle, rank, yaw, tilt, time, gain) {
		sockets.push(flower[0], flower[1], flower[2], flower[3]);
		shapes.push(yaw, tilt, time, gain);
		details.push(part, angle, rank, TAU$2 * f.rand(details.length));
	}
	for (const [index, flower] of flowers.entries()) {
		const [, , , , yaw, tilt, onset, n, leaves, openness, spin] = flower;
		sprout(flower, 2, 0, 0, 0, 0, 0, 0);
		for (let i = 0; i < 7; i++) sprout(flower, 4, TAU$2 * i / 7, 0, yaw, tilt, onset, openness);
		for (let i = 0; i < n; i++) {
			const rank = (i + .52) / n;
			sprout(flower, 0, spin + i * 2.4 + .22 * f.rand(i + 101), rank, yaw, tilt, onset, openness);
		}
		for (let i = 0; i < leaves; i++) {
			const age = i / leaves, angle = spin + 2.4 * i + index * 2;
			const reach = (index === 0 ? 1.44 : .78) * (.76 + .41 * f.rand(i + 50));
			sprout(flower, 1, 0, .15 + .55 * age, angle, .082 + .23 * f.rand(i), .04 * age, reach);
		}
	}
	for (let i = 0; i < shed; i++) sprout([
		0,
		0,
		0,
		.037 + .099 * f.rand(i + 91)
	], 3, i * 2.4, 0, 0, 0, .19 + .61 * f.rand(i + 157), 0);
	geometry.instanceCount = sockets.length / 4;
	for (const [key, data] of Object.entries({
		socket: sockets,
		shape: shapes,
		detail: details
	})) geometry.setAttribute(key, new T.InstancedBufferAttribute(new Float32Array(data), 4));
	return geometry;
}
function atmospherics(f, t, ice) {
	const fire = Math.exp(-((t - .155) ** 2) * 73) + .77 * Math.exp(-((t - .936) ** 2) * 224);
	for (let i = 0; i < 17; i++) {
		const angle = i * 2.4 + t * 2, d = .51 + f.rand(i + 23) * .81;
		const y = .32 + .91 * f.rand(i + 76), h = .39 + .66 * f.rand(i) + fire * .54;
		const x = d * cos$23(angle), z = d * sin$23(angle);
		if (ice) {
			const curl = angle + sin$23(11 * t + angle) * .46, reach = .45 + .55 * fire;
			f.fog(x, .17, z, .77, .24, .68, 0, .24 + .4 * fire, 1);
			f.fog(x, y, z, .32, h * 1.24, .32, i % 3 ? 1 : 0, .14 + .71 * fire, 2, .32 * sin$23(curl), 0, -.28 * cos$23(curl));
			const shard = reach * (.32 + .54 * f.rand(i + 14)), dx = cos$23(angle), dz = sin$23(angle);
			const spread = 1.36 + .45 * f.rand(i + 33);
			f.gem(dx * spread, .43 * shard, dz * spread, .066, shard, .086, i % 2 ? 1 : 2, .8 * reach, .52 * dz, 0, -.52 * dx);
			const tip = spread + .45 * shard;
			f.fog(dx * tip, shard * 1.28, dz * tip, .125, .38, .125, 2, .63 * reach, 2, .35 * dz, 0, -.35 * dx);
		} else f.fog(x, y, z, .48, h, .42, 1, .08 + .56 * fire, 2, .19 * sin$23(angle), 0, -.17 * cos$23(angle));
	}
	const n = f.count(154);
	for (let i = 0; i < n; i++) {
		const age = (f.rand(i) + t * .91) % 1, alpha = sin$23(PI$22 * age) ** 2;
		const angle = TAU$2 * f.rand(i + 211) + age * 1.83;
		const d = 1.28 + 1.23 * f.rand(i + 421);
		const x = cos$23(angle) * d, y = .04 + age * 3.93, z = sin$23(angle) * d;
		const w = .007 + .015 * f.rand(i + 521), color = i % 3 ? 2 : 0;
		if (ice) f.gem(x, y, z, w * 1.15, w * (2.4 + 3 * f.rand(i + 48)), w, color, alpha, age * 4, i, angle);
		else f.gem(x, y, z, w, w, w, color, alpha, 0, 0, 0, "orb");
		if (i < 65) f.fog(x, y, z, w * 5, w * 5, w * 5, color, .63 * alpha);
		if (ice && i % 13 === 0) {
			const size = w * (3.5 + 2 * sin$23(17 * t + i));
			for (let j = 0; j < 3; j++) {
				const a = j * PI$22 / 3 + age * 2, dx = cos$23(a) * size, dy = sin$23(a) * size;
				f.line(x - dx, y - dy, z, x + dx, y + dy, z, .006, 2, alpha);
			}
		} else if (i % 11 === 0) {
			const size = w * (3 + 1.2 * sin$23(23 * t + i));
			f.line(x - size, y, z, x + size, y, z, .009, 2, alpha);
			f.line(x, y - size, z, x, y + size, z, .009, 3, alpha);
		}
	}
}
function ribbons(f, t) {
	for (let j = 0; j < 3; j++) {
		const age = (j / 3 + t * 1.13) % 1;
		let x, y, z;
		for (let i = 0; i <= 78; i++) {
			const u = i / 78, a = age * 6.6 + u * 3.84 + j * 3;
			const radius = 1.72 + .35 * sin$23(PI$22 * age);
			const X = radius * cos$23(a), Y = .13 + age * 2.83 + .43 * (u - .5) + .28 * sin$23(a + .5), Z = radius * sin$23(a);
			const fade = sin$23(u * PI$22) * sin$23(age * PI$22);
			if (i) f.line(x, y, z, X, Y, Z, .003 + .011 * fade, 2, .88 * fade);
			x = X;
			y = Y;
			z = Z;
		}
		f.fog(x, y, z, .14, .14, .14, 2, sin$23(age * PI$22));
	}
}
function createRoses(group, r) {
	const fallback = themes.carmine;
	const leaves = isPalette(r.leafPalette) ? r.leafPalette : fallback.leafPalette;
	const aura = isPalette(r.auraPalette) ? r.auraPalette : fallback.auraPalette;
	const ice = r.roseIce === true;
	const f = brush(group, {
		...r,
		colors: aura,
		flameCore: aura[2]
	}, ice ? "line crystal" : "line orb");
	const dye = new T.Color(r.colors[1]);
	if (r.colors[1] === fallback.colors[1]) dye.multiply(new T.Color(.91, .42, .55));
	const highlight = new T.Color(r.colors[2]).lerp(new T.Color(1, 1, 1), .31);
	const uniforms = {
		phase: { value: 0 },
		breeze: { value: new T.Vector2() },
		dye: { value: dye },
		shadow: { value: new T.Color(r.colors[0]) },
		highlight: { value: highlight },
		leafBase: { value: new T.Color(leaves[0]) },
		leafBody: { value: new T.Color(leaves[1]) },
		leafRim: { value: new T.Color(leaves[2]) },
		ember: { value: new T.Color(aura[2]).multiplyScalar(1.45) },
		gravity: { value: r.atlasGravity ?? 0 },
		force: { value: r.atlasForce ?? 0 },
		morph: { value: r.atlasMorph ?? 1 },
		focus: { value: new T.Vector3(r.atlasX ?? 0, r.atlasY ?? 1.5, r.atlasZ ?? 0) }
	};
	const material = fxMaterial({
		vertex: vertex$2,
		fragment: fragment$2,
		uniforms,
		side: T.DoubleSide,
		fragmentChunks: [
			"hash21_a",
			"noise2d",
			"fbm3"
		]
	});
	const bloom = new T.Mesh(garden(f, r.quality === "eco" || r.lod >= 2, bouquet(r.seed)), material);
	bloom.name = "Watercolour whorls";
	bloom.frustumCulled = false;
	group.add(bloom);
	return (t, wx = 0, wz = 0) => {
		bloom.visible = t > 0 && t < 1;
		uniforms.phase.value = t;
		uniforms.breeze.value.set(wx, wz).clampLength(0, 4);
		f.begin(t, wx, wz);
		if (bloom.visible) {
			atmospherics(f, t, ice);
			ribbons(f, t);
		}
		f.end();
	};
}
//#endregion
//#region src/packs/atlas/starFlow.js
const { sin: sin$22, cos: cos$22, PI: PI$21, exp: exp$1, sqrt: sqrt$6, min: min$9, max: max$14 } = Math;
const root = -1.95;
const hub = 3.24;
const sweep$1 = (t) => -1.45 + 5.02 * ease$1((t - 13.18) / 4.52);
const width = (y) => y < .255 ? .021 : y < .306 ? .192 : min$9(.082 + .023 * y, (1.13 - y) * .58);
const release = (y) => .42 + (1.13 - y) * 1.24;
const fold = (t) => ease$1((t - 4.85) / 2.8);
const tilt = (t) => -.32 - .22 * ease$1((t - 8.8) / 2.9) + .43 * ease$1((t - 13.4) / 4.3);
const streams = 384;
const hz = 24;
const last = hz * 6;
const step$1 = 1 / hz;
let cache$1;
function flow() {
	const bank = new Float32Array(145 * streams * 2);
	const vortices = [
		0,
		0,
		1.14,
		.36,
		-1.23,
		.73
	], strength = [
		4.9,
		1.37,
		-.91
	];
	const next = vortices.slice();
	for (let i = 0; i < streams; i++) {
		const a = 2.39996323 * i, r = .37 + 1.93 * sqrt$6((i + .5) / streams);
		bank[2 * i] = cos$22(a) * r;
		bank[2 * i + 1] = sin$22(a) * r;
	}
	for (let k = 1; k <= last; k++) {
		const base = 2 * (k - 1) * streams;
		for (let i = -3; i < streams; i++) {
			const index = i < 0 ? -2 * i - 2 : base + 2 * i;
			const src = i < 0 ? vortices : bank;
			const x = src[index], z = src[index + 1];
			let dx = 0, dz = 0;
			for (let j = 0; j < 3; j++) {
				const a = x - vortices[j * 2], b = z - vortices[j * 2 + 1];
				const speed = strength[j] / (.26 + a * a + b * b);
				dx -= speed * b;
				dz += speed * a;
			}
			const angle = step$1 * (x * dz - z * dx) / (.25 + x * x + z * z);
			const X = x + step$1 * (dx - .5 * angle * dz), Z = z + step$1 * (dz + .5 * angle * dx);
			if (i < 0) {
				next[index] = X;
				next[index + 1] = Z;
			} else {
				bank[index + 2 * streams] = X;
				bank[index + 2 * streams + 1] = Z;
			}
		}
		for (let j = 0; j < 6; j++) vortices[j] = next[j];
	}
	return bank;
}
function tracer(i, t, rand, p) {
	const y = .056 + 1.074 * rand(i), x = (rand(i + 311) * 2 - 1) * width(y);
	const start = release(y) + .095 * (rand(i + 791) - .5);
	const age = max$14(0, t - start), u = clamp(age / (6.5 - start));
	const disperse = 1 - exp$1(-age * 1.63), gather = ease$1((u - .48) / .52);
	const v = rand(i + 91), a = i * 2.39996323;
	const tick = min$9(last - .001, age * hz), k = Math.floor(tick), w = tick - k;
	const j = 2 * (k * streams + i % streams), n = j + 2 * streams;
	const bank = cache$1 ??= flow();
	const dx = bank[j] * (1 - w) + bank[n] * w, dz = bank[j + 1] * (1 - w) + bank[n + 1] * w;
	const column = disperse * (1 - gather) * (.77 + .21 * v);
	const radius = (.96 + .49 * v) * gather;
	const theta = a + 2.7 * t + .33 * sin$22(t + i);
	const px = x * (1 - disperse) + column * dx + cos$22(theta) * radius;
	const pz = column * dz + sin$22(theta) * radius;
	const py = y + (hub - y) * (1 - (1 - u) ** 2.85) + disperse * (.22 * sin$22(a + t * 3) + .21 * (v - .5));
	const opening = fold(t), b = i % 4 * PI$21 / 2 + .24 * t + PI$21 * .25;
	const arc = tau$2 * rand(i + 623), wide = .31 + .12 * v + .047 * sin$22(t * 4 + a);
	const l = .64 - .59 * cos$22(arc) + .14 * (rand(i + 127) - .5), side = wide * sin$22(arc) * (.73 + .34 * l) + .086 * cos$22(a + t * 2);
	const h = l * cos$22(b) - side * sin$22(b), q = l * sin$22(b) + side * cos$22(b);
	const depth = .103 * sin$22(2 * arc + t * 2.8) + .115 * (v - .5);
	const rot = tilt(t), wash = ease$1((t - 19.12 - v * .34) / 1.44);
	p.x = root + px * (1 - opening) + h * opening + wash * cos$22(a) * 1.46;
	p.y = py * (1 - opening) + (hub + q * cos$22(rot) + depth * sin$22(rot)) * opening - wash * wash * 1.84;
	p.z = pz * (1 - opening) + (q * sin$22(rot) - depth * cos$22(rot)) * opening + wash * sin$22(a) * 1.46;
	return (.55 + .45 * sin$22(a + t * 8) ** 2) * (1 - wash) * (.26 + .74 * ease$1(age * 7));
}
//#endregion
//#region src/packs/atlas/stardust.js
const vertex$1 = `
  attribute vec4 origin;
  attribute vec4 previous;
  varying vec2 uv0;
  varying float lengthRatio,gain,rare;
  void main(){
    vec4 head=modelViewMatrix*vec4(origin.xyz,1.);
    vec4 tail=modelViewMatrix*vec4(previous.xyz,1.);
    vec2 motion=head.xy-tail.xy;
    float len=length(motion);
    vec2 dir=len>.00001?motion/len:vec2(1.,0.);
    rare=previous.w;
    float r=(.008+rare*.032)*length(modelViewMatrix[0].xyz);
    r=max(r,-head.z*.0019);
    lengthRatio=min(13.,len/r);
    uv0=vec2(mix(-1.-lengthRatio,1.,uv.x),position.y);
    head.xy+=(dir*uv0.x+vec2(-dir.y,dir.x)*uv0.y)*r;
    gain=origin.w;
    gl_Position=projectionMatrix*head;
  }
`;
const fragment$1 = `
  varying vec2 uv0;
  varying float lengthRatio,gain,rare;
  uniform vec3 tint;
  void main(){
    vec2 d=abs(uv0);
    float r=length(d);
    float bulb=exp(-r*r*10.)+.27*exp(-r*r*4.);
    float ray=exp(-min(d.x,d.y)*18.-r*2.7)*rare;
    float tail=clamp(1.+uv0.x/max(.01,lengthRatio),0.,1.);
    float streak=uv0.x<0.?exp(-d.y*12.)*tail*tail*.7:0.;
    float light=gain*(bulb+2.7*ray+streak);
    if(light<.004)discard;
    gl_FragColor=vec4(mix(tint,vec3(1.,.95,.68),rare*.78)*2.1,light);
  }
`;
function stardust(group, r, rand) {
	const count = Math.floor((r.lod >= 2 || r.quality === "eco" ? 2600 : 9600) * Math.min(1.6, r.density ?? 1));
	const geometry = instancedPlane({ count });
	geometry.deleteAttribute("normal");
	const channel = (key) => {
		const a = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4);
		geometry.setAttribute(key, a.setUsage(T.DynamicDrawUsage));
		return a;
	};
	const head = channel("origin"), tail = channel("previous");
	const material = fxMaterial({
		vertex: vertex$1,
		fragment: fragment$1,
		uniforms: { tint: { value: new T.Color(r.colors[1]) } },
		blending: T.AdditiveBlending,
		transparent: true,
		depthWrite: false,
		side: T.DoubleSide
	});
	material.forceSinglePass = true;
	const stars = new T.Mesh(geometry, material);
	stars.name = "Sword tracers";
	stars.renderOrder = 8;
	stars.frustumCulled = false;
	group.add(stars);
	const transport = dynamics(r), p = new T.Vector3(), q = new T.Vector3(), empty = [];
	const rarity = new Float64Array(count);
	for (let i = 0; i < count; i++) rarity[i] = rand(i + 2303) ** 8;
	return (t, wx, wz) => {
		stars.visible = t > 0 && t < 20.95;
		if (!stars.visible) return;
		const map = transport(empty, t / 21, wx, wz);
		const gain = ease$1(t * 6) * (1 - ease$1((t - 19.8) / 1.15));
		const moving = ease$1((t - .35) * 3) * (1 - ease$1((t - 5.8) / 1.2));
		for (let i = 0; i < count; i++) {
			const glow = tracer(i, t, rand, p);
			const rare = rarity[i];
			if (moving && rare > .07) tracer(i, t - moving * (.034 + .087 * rare), rand, q);
			else q.copy(p);
			if (map) {
				map(p, .24);
				map(q, .24);
			}
			head.setXYZW(i, p.x, p.y, p.z, glow * gain * (.37 + .63 * rare));
			tail.setXYZW(i, q.x, q.y, q.z, rare);
		}
		head.needsUpdate = tail.needsUpdate = true;
	};
}
//#endregion
//#region src/packs/atlas/starCamera.js
function starCamera(s, p) {
	const t = p * 21, fixed = s.travel === 0 || s.viewMode === "normal";
	const launch = ease$1((t - .31) / 1.94), rise = ease$1((t - .4) / 3.43);
	const close = ease$1((t - 4.1) / 3), fire = ease$1((t - 11.38) / 1.8);
	const travel = ease$1((t - 13.55) / 4.21), end = ease$1((t - 18.7) / 2.13);
	const x = fixed ? .58 : root + 2.76 * travel;
	const y = fixed ? 1.64 : .59 + (hub - .59) * rise - 1.39 * fire - .91 * end;
	const d = (fixed ? 8.7 : 2.32 + 5.29 * launch - 2.28 * close + 2.91 * fire + 1.49 * travel - .86 * end) * Math.max(1, s.girth ?? 1, s.stretch ?? 1);
	const az = fixed ? .38 : .23 + .51 * rise - .46 * close - .39 * fire - .21 * travel;
	const el = fixed ? .31 : .14 + .41 * launch - .19 * close - .07 * fire + .22 * end;
	const r = d * Math.cos(el);
	return {
		eye: [
			x + r * Math.sin(az),
			y + d * Math.sin(el),
			r * Math.cos(az)
		],
		aim: [
			x,
			y,
			0
		],
		lens: 42,
		bank: 0,
		rush: 0,
		half: d * Math.tan(21 * Math.PI / 180),
		fitAspect: 1.46
	};
}
//#endregion
//#region src/packs/atlas/pointer.js
function pointerTrack(group, frame, ground) {
	const plane = new Plane(ground ? new Vector3(0, 1, 0) : new Vector3(0, 0, 1), 0);
	const inverse = new Matrix4(), ray = new Raycaster(), point = new Vector3();
	let cursor = null, time = 0;
	const samples = [];
	group.userData.aimRay = (camera, ndc) => {
		cursor = null;
		if (!ndc) return;
		group.updateWorldMatrix(true, false);
		ray.setFromCamera(ndc, camera);
		ray.ray.applyMatrix4(inverse.copy(group.matrixWorld).invert());
		if (!ray.ray.intersectPlane(plane, point)) return;
		cursor = point.clone().clampScalar(-3.2, 3.2);
		cursor.y = Math.max(0, cursor.y);
	};
	frame.history = (age) => {
		const t = time - age;
		let lo = 0, hi = samples.length;
		while (lo < hi) {
			const mid = lo + hi >> 1;
			if (samples[mid].t <= t) lo = mid + 1;
			else hi = mid;
		}
		const a = samples[lo - 1], b = samples[lo];
		if (!a?.point || !b?.point) return a?.point ?? null;
		return a.point.clone().lerp(b.point, (t - a.t) / (b.t - a.t));
	};
	return (seconds) => {
		if (seconds < time) samples.length = 0;
		time = seconds;
		if (samples.length && time - samples.at(-1).t < .005) samples.pop();
		while (samples.length > 512 || samples[0]?.t < time - 2.6) samples.shift();
		if (cursor || samples.length) samples.push({
			t: time,
			point: cursor
		});
		frame.pointer = cursor;
	};
}
//#endregion
//#region src/packs/atlas/crucible.js
const { cos: cos$21, sin: sin$21, PI: PI$20, min: min$8, max: max$13, hypot: hypot$1 } = Math;
function sword$1(f, t) {
	const cut = 1.13 - (t - .42) / 1.24;
	for (let i = 0; i < 62; i++) {
		const y = .056 + (i + .5) * 1.074 / 62, w = width(y), alpha = 1 - ease$1((t - release(y) + .028) * 12);
		if (!alpha) continue;
		for (const dir of [-1, 1]) {
			const x = root + .5 * w * dir;
			f.gem(x, y, 0, w * .51, .0098, .023, i < 11 ? 0 : dir > 0 ? 1 : 2, alpha, 0, dir * .15, 0, "box");
			if (i >= 11) f.line(root + dir * w, y - .01, 0, root + dir * w, y + .011, 0, .0029, 3, alpha);
		}
		if (i % 4 === 0) f.fog(root, y, 0, w * 1.6, .15, .13, 1, .28 * alpha);
	}
	for (const d of [-1, 1]) {
		f.gem(root + d * .143, .291, 0, .144, .034, .034, 1, 1 - ease$1((t - 1.42) * 10), 0, 0, d * .28);
		f.gem(root + d * .065, .343, 0, .036, .127, .021, 1, 1 - ease$1((t - 1.34) * 10), 0, 0, -d * .42);
	}
	f.gem(root, .282, .045, .053, .085, .043, "#ff4013", 1 - ease$1((t - 1.44) * 12));
	f.gem(root, .072, 0, .044, .062, .04, 1, 1 - ease$1((t - 1.7) * 12));
	if (cut > .04 && cut < 1.13) {
		f.fog(root, cut, 0, .28, .078, .18, 2, .95);
		f.line(root - width(cut), cut, 0, root + width(cut), cut, 0, .004, 3);
	}
}
function bloom$1(f, t) {
	const open = fold(t), hold = 1 - ease$1(t - 19.12), charge = ease$1((t - 10.3) / 2.75);
	const red = ease$1((t - 10.3) * 5) * hold;
	const pulse = ease$1((t - 7.65) * 10) * (1 - ease$1((t - 7.77) * 1.93));
	const flash = ease$1((t - 10.3) * 32) * (1 - ease$1((t - 10.38) * 1.4));
	const radius = (.25 + .17 * charge + .023 * sin$21(t * 12)) * hold;
	const angle = tilt(t), c = cos$21(angle), s = sin$21(angle);
	f.fog(root, hub, 0, radius * 1.7, radius * 1.7, radius * 1.7, 1, open * hold);
	f.gem(root, hub, 0, radius * .55, radius * .55, radius * .55, red ? "#c6100b" : 2, open * hold, 0, t, 0, "orb");
	for (let j = 0; j < 4; j++) {
		const a = PI$20 * .5 * j + .24 * t + PI$20 * .25;
		let x, y, z;
		for (let i = 0; i <= 42; i++) {
			const b = i / 42 * tau$2;
			const l = .64 - .59 * cos$21(b), w = .38 * sin$21(b) * (.73 + .34 * l);
			const dx = l * cos$21(a) - w * sin$21(a), dy = l * sin$21(a) + w * cos$21(a);
			const X = root + dx, Y = hub + c * dy, Z = s * dy;
			if (i) f.line(x, y, z, X, Y, Z, .009, 1, open * hold * .8);
			if (i % 4 === 0) f.fog(X, Y, Z, .195, .19, .19, 1, open * hold * .46);
			x = X;
			y = Y;
			z = Z;
		}
		const b = a + PI$20 * .25, d = 1.18 * red + flash * .76;
		const X = d * cos$21(b), Y = d * sin$21(b) * c, Z = d * sin$21(b) * s;
		for (let i = 0; i < 18; i++) {
			const v = i / 18, u = (i + 1) / 18;
			f.line(root + X * v, hub + Y * v, Z * v, root + X * u, hub + Y * u, Z * u, .049 * (1 - v) ** .8, "#ff1305", red);
			f.line(root + X * v, hub + Y * v, Z * v, root + X * u, hub + Y * u, Z * u, .015 * (1 - v), 2, .46 * red + .54 * flash);
			const off = (f.rand(i + 27 * j) - .5) * .51 * flash;
			f.line(root + X * v, hub + Y * v, Z * v, root + X * u - off * sin$21(b), hub + Y * u + c * off * cos$21(b), Z * u + s * off * cos$21(b), .005, 1, flash);
		}
		for (let i = 0; i < 8; i++) {
			const k = i / 8, r = .22 * (1 - k);
			f.fog(root + X * k, hub + Y * k, Z * k, r, r, r, "#ff1804", red * .8 + flash);
		}
	}
	if (pulse) {
		const d = .26 + 2.29 * (1 - (1 - clamp((t - 7.65) / .65)) ** 3);
		f.fog(root, hub, 0, d, d, d, "#ededff", pulse * .075, 3);
		for (let i = 0; i < 57; i++) {
			const a = i * 2.4, h = d * (.87 + .28 * f.rand(i));
			f.fog(root + h * cos$21(a), hub + h * sin$21(a) * c, h * sin$21(a) * s, .42, .18, .34, 3, .21 * pulse, 1, a, t, a);
		}
	}
}
function laser(f, t, x) {
	const power = ease$1((t - 13.1) * 34) * (1 - ease$1((t - 17.63) * 14.3));
	const d = ease$1((t - 13.1) / .08), dx = (x - root) * d, dy = (.04 - hub) * d;
	const r = .068 + .145 * (1 - ease$1((t - 13.23) / .22));
	const a = Math.atan2(-dx, dy), h = hypot$1(dx, dy);
	f.line(root, hub, 0, root + dx, hub + dy, 0, r * .42, 2, power);
	for (let j = 0; j < 8; j++) {
		const k = (j + .5) / 8;
		f.fog(root + dx * k, hub + dy * k, 0, r * 2, h * .14, r * 2, 1, power * .94, 0, 0, 0, a);
	}
	for (let j = 0; j < 64; j++) {
		const b = j * 2.4, k = (f.rand(j) + t * 2.4) % 1;
		const X = root + dx * k + r * cos$21(b), Y = hub + dy * k + r * sin$21(b), Z = r * sin$21(b);
		f.line(X, Y, Z, X - dx * .09, Y - dy * .09, Z, .004, 1, power * sin$21(k * PI$20));
	}
	if (t < 13.18) return;
	f.fog(x, .11, 0, .47, .54, .48, 2, power, 2);
	for (let j = 0; j < 80; j++) {
		const u = (f.rand(j) + t * 1.91) % 1, b = 2.4 * j;
		const X = sweep$1(t - u * .42) + u * cos$21(b) * .63, Y = .1 + u * (1 - u) * 3.81 * f.rand(j + 51), Z = u * sin$21(b) * .73;
		f.line(X, Y, Z, X + .074 * cos$21(b), Y + .097 * (1 - 2 * u), Z + .074 * sin$21(b), .006, 2, power * (1 - u));
	}
}
function scar(f, t, x) {
	const fade = 1 - ease$1((t - 19.65) / 1.35);
	for (let j = 0; j < 64; j++) {
		const p = sweep$1(13.18 + 4.52 * j / 63), z = .045 * sin$21(j * 1.37);
		if (p > x) break;
		const heat = 1 - ease$1((t - 13.18 - 4.52 * j / 63) * .48);
		f.line(p, .041, z, min$8(x, sweep$1(13.18 + 4.52 * (j + 1) / 63)), .041, .045 * sin$21((j + 1) * 1.37), .031, 1, fade);
		if (j % 2 === 0) f.fog(p, .07, z, .19, .11 + .25 * heat, .16, 1, fade * .88, 2);
		for (const sign of [-1, 1]) {
			const w = .063 + .095 * f.rand(j + 8 * sign);
			f.gem(p, w * .47, z + sign * .14, .128, w, w * .64, "#582233", fade, j, 0, j * .63, "rock");
			if (j % 3 === 0) f.line(p, .036, z, p + .16 * sin$21(j), .036, z + sign * .68 * f.rand(j + 3), .007, 1, fade);
		}
	}
	for (let j = 0; j < 6; j++) {
		const u = clamp((t - 17.72 - .16 * j) / 2.2);
		if (!u || u === 1) continue;
		const X = -1.24 + j * .89, spread = 1 - (1 - u) ** 5, cool = ease$1((u - .17) * 2.12);
		f.fog(X, .18, 0, spread, .42 * spread, spread, 1, .29 * (1 - cool), 3);
		for (let k = 0; k < 34; k++) {
			const a = k * 2.4, r = spread * (.43 + .58 * f.rand(k + j * 71));
			const dx = r * cos$21(a), dz = r * sin$21(a), h = .14 + u * (2.3 + 4 * f.rand(j * 34 + k) - 7 * u);
			if (h <= .045) continue;
			f.line(X + dx * .92, h - .075, dz * .92, X + dx, h, dz, .009, 2, 1 - u);
			if (k % 3 === 0) f.gem(X + dx, h, dz, .067, .09, .04, 0, 1 - u * u, a, t + k, j, "rock");
		}
		for (let i = 0; i < 8; i++) {
			const b = 2.4 * i, r = .13 + .33 * spread, w = (.23 + .36 * f.rand(j * 15 + i)) * spread;
			const y = .16 + u * 1.5 + spread * .71 * f.rand(j * 15 + i + 70);
			const px = X + r * cos$21(b) + u * u * .32, pz = r * sin$21(b);
			f.fog(px, y, pz, w, w * 1.41, w, "#462c42", min$8(1, .57 + cool) * (1 - u ** 3), 1);
			f.fog(px, y - .08, pz, w, w * 1.16, w, i % 3 ? 1 : 2, (1 - cool) * .79, 2);
		}
	}
}
function crucible(f, phase) {
	const t = phase * 21;
	if (t < 1.86) sword$1(f, t);
	const p = {}, q = {};
	for (let i = 0; i < 180; i++) {
		const a = tracer(i, t, f.rand, p);
		tracer(i, t - .07, f.rand, q);
		const w = .011 + .017 * f.rand(i + 25);
		f.line(p.x, p.y, p.z, q.x, q.y, q.z, w * .26, 2, .73 * a);
		if (i % 8 === 0) f.fog(p.x, p.y, p.z, w * 3, w * 3, w * 3, 1, .5 * a);
		if (i % 4 === 0) f.gem(p.x, p.y, p.z, w * .28, w, w * .26, 2, a, t, i, t + i);
	}
	if (t > 4.85 && t < 20.12) bloom$1(f, t);
	if (t > 13.1 && t < 17.7) laser(f, t, sweep$1(t));
	if (t > 13.18) scar(f, t, sweep$1(t));
}
//#endregion
//#region src/packs/atlas/flameFlow.js
const { PI: PI$19, asin, atan2: atan2$1, cos: cos$20, hypot, max: max$12, min: min$7, sin: sin$20, sqrt: sqrt$5 } = Math;
const TAU$1 = 2 * PI$19;
const nozzle = -2.35;
const height$1 = 1.48;
const cx = .75;
const radius = .91;
const offset = cx - nozzle;
const start = .55;
const stop = 3.19;
const speed = (offset - radius) / (1.25 - start);
const rate = 14;
const lifetime = 2.45;
const strands = 6;
const cache = /* @__PURE__ */ new WeakMap();
function ramp(a, b, x) {
	const u = min$7(1, max$12(0, (x - a) / (b - a)));
	return u * u * (3 - 2 * u);
}
function trace(f, prev, i, x, y, z, width, color, alpha) {
	const k = 3 * i, X = prev[k], Y = prev[k + 1], Z = prev[k + 2];
	if ((x - X) ** 2 + (y - Y) ** 2 + (z - Z) ** 2 < .24) f.line(X, Y, Z, x, y, z, width, color, alpha);
	prev[k] = x;
	prev[k + 1] = y;
	prev[k + 2] = z;
}
function target(f, time) {
	f.gem(cx, height$1, 0, radius, radius, radius, "#253c57", 1, 0, time * .33, 0, "orb");
	f.fog(cx, height$1, 0, 1.05, 1.05, 1.05, "#559ed3", .54, 3);
	for (let i = 0; i < 3; i++) {
		const spin = i * TAU$1 / 3 + .31 * time;
		f.ring(cx, height$1, 0, .926, .008, "#92d8ff", .46, .17, spin, 1.09);
		f.ring(cx, height$1, 0, .9480000000000001, .013, "#c7f5ff", .58, .17, spin, 1.09, 2 * time + i, .32);
	}
	const fire = ramp(0, start, time) * (1 - ramp(stop, 3.52, time));
	const size = .13 + fire * (.14 + .023 * sin$20(30 * time));
	f.fog(nozzle, height$1, 0, size * 1.35, size, size, 2, fire, 2);
	f.ring(nozzle, height$1, 0, size, .014, 1, .76 * fire, 0, 0, PI$19 / 2);
}
function shock(f, time, x, y, z) {
	const p = max$12(0, time - 1.25) % 1.22;
	const life = (1 - ramp(.02, .53, p)) * (1 - ramp(3.8899999999999997, 4.359999999999999, time));
	if (life <= 0) return;
	const reach = .17 + 1.28 * ramp(0, .64, p);
	const ax = atan2$1(z, y), az = -asin(max$12(-1, min$7(1, x)));
	for (let i = 0; i < 3; i++) {
		const a = TAU$1 * i / 3 + time * 3;
		f.ring(cx + x * radius, height$1 + y * radius, z * radius, reach, .014 + .012 * life, 2, life * .74, ax, 0, az, a, 1.64);
	}
	f.fog(cx + x, height$1 + y, z, .49, .59, .56, 2, life * .79);
}
function feed(f, prev, time, age, key, x, y, z, free) {
	const travel = age * speed;
	const cooling = free ? ramp(1.02, 1.81, age) : 0;
	const life = 1 - ramp(1.43, 2.13, age);
	if (life <= 0) return;
	const spread = .078 + travel * .069;
	const b = key * .44 + time * 2.7;
	const X = nozzle + x * travel, Y = height$1 + y * travel + cooling * .54, Z = z * travel;
	const core = .14 + spread * (.88 + .18 * sin$20(b * 2.13));
	f.fog(X, Y, Z, .41 + spread * .63, core, core, cooling > .54 ? "#414154" : 1, .82 * life, cooling > .54 ? 1 : 2, 0, -asin(z), atan2$1(y, x));
	trace(f, prev, 0, X, Y, Z, .026, 2, life * (1 - cooling) * .58);
	for (let k = 0; k < 2; k++) {
		const a = b + PI$19 * k, r = spread * (1.12 + .33 * sin$20(b * 2.51 + k));
		const dx = -y * r * cos$20(a), dy = x * r * cos$20(a), dz = r * sin$20(a);
		const w = core * (.65 + .21 * cos$20(key * .61 + k));
		const shade = cooling > .54 ? "#575160" : k ? 1 : 0;
		f.fog(X + dx, Y + dy, Z + dz, .36 + spread * .61, w, w, shade, life * .78, cooling > .54 ? 1 : 2, a, 0, atan2$1(y, x));
		trace(f, prev, k + 1, X + dx, Y + dy, Z + dz, .014, k ? 1 : 2, .49 * life * (1 - cooling));
	}
}
function embers$2(f, key, time, x, y, z, dx, dy, dz, heat) {
	const n = f.count(3);
	for (let j = 0; j < n; j++) {
		const index = key * 7 + j;
		const age = (time * 1.81 + f.rand(index)) % 1;
		const length = .05 + age * (.26 + f.rand(index + 71) * .81);
		const vx = dx + f.rand(index + 218) - .24, vy = dy + f.rand(index + 332) - .33, vz = dz + f.rand(index + 518) - .5;
		const X = x + vx * length, Y = max$12(.05, y + vy * length + .36 * age * age), Z = z + vz * length;
		const tail = .05 + .13 * (1 - age);
		f.line(X, Y, Z, X - vx * tail, Y - vy * tail, Z - vz * tail, .006 + .009 * f.rand(index + 712), j % 2 ? 1 : 2, heat * (1 - age));
	}
}
function wrap(f, prev, time, age, key, nx, ny, nz, dx, dy, dz) {
	const h = hypot(nx, ny) || 1, ux = ny / h, uy = -nx / h;
	const vx = -nz * uy, vy = nz * ux, vz = -h;
	const dot = nx * dx + ny * dy + nz * dz;
	const biasX = (dx - dot * nx) * .91, biasY = (dy - dot * ny) * .91, biasZ = (dz - dot * nz) * .91;
	const release = ramp(.49, 1.42, age);
	const tail = 1 - ramp(1.08, 1.73, age);
	const fadeIn = ramp(-.04, .22, age);
	if (tail <= 0) return;
	for (let k = 0; k < strands; k++) {
		const seed = k * 37 + key, pulse = sin$20(key * .87 + 2.6 * k - time * 3.1);
		const a = TAU$1 * k / strands + .32 * sin$20(time * 2.38) + age * .57 + pulse * .11;
		const tx = ux * cos$20(a) + vx * sin$20(a) + biasX, ty = uy * cos$20(a) + vy * sin$20(a) + biasY, tz = vz * sin$20(a) + biasZ;
		const inv = 1 / hypot(tx, ty, tz);
		const theta = min$7(2.26, age * (3.25 + .49 * sin$20(k * 3.4) + .19 * pulse));
		const c = cos$20(theta), s = sin$20(theta) * inv;
		const rx = c * nx + s * tx, ry = c * ny + s * ty, rz = c * nz + s * tz;
		const r = .99 + fadeIn * (.14 + .084 * pulse) + release * .46;
		const X = cx + r * rx + release * (.73 + .22 * dx);
		const Y = max$12(.09, height$1 + r * ry + release * (1.17 + .28 * dy));
		const Z = r * rz + release * .38 * dz;
		const heat = 1 - ramp(.38, .93, age + .07 * sin$20(2 * k));
		const w = (.22 + fadeIn * .21 + .21 * release) * (.94 + .26 * pulse);
		const alpha = tail * (.25 + .64 * fadeIn);
		const angle = atan2$1(ry, rx);
		if (heat > .02) {
			f.fog(X, Y, Z, w * .92, w * 1.52, w * .92, pulse < -.64 ? 0 : 1, alpha * heat, 2, 0, -asin(max$12(-1, min$7(1, rz))), angle);
			if ((key + k) % 4 === 0) embers$2(f, seed, time, X, Y, Z, rx, ry, rz, heat);
		}
		if (heat < .98 && (heat <= .02 || (key + k) % 2 === 0)) f.fog(X, Y, Z, w * 1.08, w * 1.32, w, heat > .5 ? "#b34322" : "#58525e", alpha * (1 - heat), 1, a, 0, angle);
		trace(f, prev, k + 3, X, Y, Z, .009 + .019 * heat, pulse > .53 ? 2 : 1, heat * .76);
	}
}
function deflect(f, t) {
	const time = t * 5;
	target(f, time);
	let prev = cache.get(f);
	if (!prev) {
		prev = /* @__PURE__ */ new Float32Array(27);
		cache.set(f, prev);
	}
	prev.fill(Infinity);
	let flash = false;
	const first = max$12(0, Math.ceil((time - start - lifetime) * rate));
	const last = Math.floor((min$7(time, stop) - start) * rate);
	for (let key = last; key >= first; key--) {
		const age = time - start - key / rate;
		const aim = f.history ? f.history(age) : f.pointer;
		const x = (aim?.x ?? cx) - nozzle, y = (aim?.y ?? height$1) - height$1, z = aim?.z ?? 0;
		const length = hypot(x, y, z);
		const dx = length > 1e-5 ? x / length : 1, dy = length > 1e-5 ? y / length : 0, dz = length > 1e-5 ? z / length : 0;
		const along = offset * dx, disc = radius * radius - offset * offset + along * along;
		const hit = disc >= 0 && along > 0 ? along - sqrt$5(disc) : Infinity;
		if (age * speed < hit) {
			feed(f, prev, time, age, key, dx, dy, dz, hit === Infinity);
			continue;
		}
		const nx = (dx * hit - offset) / radius, ny = dy * hit / radius, nz = dz * hit / radius;
		const since = age - hit / speed;
		if (!flash && since < .15) {
			shock(f, time, nx, ny, nz);
			flash = true;
		}
		wrap(f, prev, time, since, key, nx, ny, nz, dx, dy, dz);
	}
}
//#endregion
//#region src/packs/atlas/flightBeams.js
const { PI: PI$18, sin: sin$19, cos: cos$19 } = Math;
const left = -2.23;
const right = 2.23;
const height = 1.48;
function well(f, x, r, c = 1) {
	f.fog(x, height, 0, r, r, r, c, .89);
	f.gem(x, height, 0, .36 * r, .36 * r, .36 * r, 2, .95, 0, 0, 0, "orb");
	halo(f, x, height, 0, r * .87, c);
}
function channel(f, r, c = 1) {
	f.fog(0, height, 0, 2.77, r, r, c, .85);
	f.line(left, height, 0, right, height, 0, r * .18, 2, .89);
}
function loom$1(f, t) {
	well(f, left, .37);
	well(f, right, .23, 2);
	channel(f, .138);
	f.ring(left, height, 0, .59, .009, 1, .75, .3, .13, 1.21, 6 * t, 4.7);
	for (let strand = 0; strand < 3; strand++) {
		let y = height, z = 0;
		for (let i = 1; i <= 64; i++) {
			const u = i / 64, x = left + u * 4.46, b = t * 22 + u * 23 + strand * tau$2 / 3, r = .11 + .22 * sin$19(u * PI$18) ** 2 + .05 * sin$19(b * .5);
			const Y = height + r * cos$19(b), Z = r * sin$19(b);
			f.line(x - 4.46 / 64, y, z, x, Y, Z, .012, strand % 2 + 1, .78);
			if (i % 6 === 0) f.fog(x, Y, Z, .24, .093, .093, 1, .42);
			y = Y;
			z = Z;
		}
	}
	sparks$1(f, right, height, 0, t * 4, 32);
}
function relay(f, t) {
	const n = f.variant ? 4 + Math.floor(f.rand(54) * 6) : 6;
	channel(f, .09);
	for (let i = 0; i < n; i++) {
		const x = left + 4.46 * i / (n - 1), r = .16 + .25 * (.5 + .5 * cos$19(tau$2 * (t * 3 - i * .43))) ** 4;
		well(f, x, r, i % 2 + 1);
		const p = (t * 2 + i / n) % 1;
		halo(f, left + p * 4.46, height, 0, .26 + .36 * sin$19(PI$18 * p), "#57fcd8");
		f.fog(x, height, 0, r * 1.17, r * 1.17, r * 1.17, "#23edbe", .42, 3);
	}
}
function lens$1(f, t) {
	channel(f, .18);
	well(f, left, .46);
	halo(f, left, height, 0, .84);
	halo(f, -2.05, height, 0, .63, 1);
	for (let i = 0; i < 12; i++) {
		const a = i * tau$2 / 12 + t * 4, b = .75 + .21 * sin$19(t * 16 + i * 3);
		const y = height + .76 * cos$19(a), z = .76 * sin$19(a);
		f.gem(left, y, z, .063, .17, .071, 2, .95, a);
		f.line(left, y, z, left, height + .44 * cos$19(a + .42), .44 * sin$19(a + .42), .009, 2);
		const curl = .33 * cos$19(a) + .21;
		f.fog(right - curl, height + b * .63 * cos$19(a), b * .63 * sin$19(a), .24, b, .16, 1, .72, 0, a, 0, .32);
		f.gem(right - curl, height + b * cos$19(a), b * sin$19(a), .062, b * .46, .094, 2, .78, a, 0, curl);
		f.line(right, height, 0, right - curl, height + b * cos$19(a), b * sin$19(a), .014, 2, .87);
	}
	sparks$1(f, right, height, 0, t * 3, 22);
}
function arc(f, t, tether = false) {
	well(f, left, tether ? .49 : .27);
	well(f, right, tether ? .49 : .29);
	f.fog(0, height, 0, 2.65, .24, .24, 1, .46, 1);
	const offset = tether ? .44 : .12;
	for (let i = 0; i < (tether ? 3 : 2); i++) {
		const y = height + offset * cos$19(i * 2 + t * 9), z = offset * sin$19(i * 2 + t * 9);
		const color = i === 0 ? 3 : tether ? "#7b84ff" : 1;
		bolt(f, left, height, 0, 0, y, z, t, .92, color, i + 5, true);
		bolt(f, 0, y, z, right, height, 0, t, .92, color, i, true);
		if (tether) {
			const x = left + (t * 3 + i / 4) % 1 * 4.46;
			f.fog(x, y, z, .43, .21, .23, 1, .67);
			f.ring(i % 2 ? left : right, height, 0, .45, .012, 1, .88, t * 8, i + t * 10);
		}
	}
	if (!tether) sparks$1(f, right, height, 0, t * 6, 33);
}
function drain(f, t) {
	const progress = ease$1(t);
	well(f, left, .21 + progress * .62);
	well(f, right, .21 + (1 - progress) * .53);
	const front = ease$1((t - .7) / .3);
	for (let k = 0; k < 3; k++) {
		let y = height, z = 0;
		for (let i = 1; i <= 40 * (1 - front); i++) {
			const u = i / 40, b = k * tau$2 / 3 + t * 11 + u * 7;
			const x = left + u * 4.46, r = .56 * sin$19(u * PI$18);
			const Y = height + r * cos$19(b), Z = r * sin$19(b), pulse = (t * 2 + u + k / 3) % 1;
			f.line(x - .1115, y, z, x, Y, Z, .014, 2, .72);
			if (i % 2 === 0) {
				const radius = .07 + .28 * (1 - pulse) ** 4;
				f.fog(x, Y, Z, .24, radius, radius, 1, .78, 1);
				if (pulse < .09) f.gem(x, Y, Z, .22, .123, .123, "#c6a9ff", .92, 0, 0, 0, "orb");
			}
			y = Y;
			z = Z;
		}
	}
}
function venom$1(f, t) {
	const back = ease$1((t - .61) / .34);
	for (let i = Math.ceil(back * 41); i < 42; i++) {
		const u = i / 41, a = u * 18 - t * 25;
		const x = left + 4.46 * u, y = height + .72 * sin$19(PI$18 * u) - 1.21 * u + .14 * cos$19(a), z = .14 * sin$19(a);
		f.fog(x, y, z, .27, .25, .25, 1, .62, 1);
		f.gem(x, y, z, .17, .092, .099, i % 4 ? 1 : 2, .91, a, 0, 0, "orb");
		if (i % 3 === 0) f.fog(x, y + .22 * sin$19(2 * a), z + .21 * cos$19(a), .16, .11, .14, 2, .69, 3);
	}
	const n = f.count(41);
	for (let i = 0; i < n; i++) {
		const u = (f.rand(i) + t * 2.7) % 1, a = f.rand(i + 56) * tau$2;
		f.gem(right + u * .88 * cos$19(a), .12 + sin$19(PI$18 * u) * f.rand(i + 99), u * .88 * sin$19(a), .054, .077, .054, 2, 1 - u, a, u * 8, 0, "orb");
	}
	f.fog(right, .12, 0, .78, .26, .78, 1, .63, 1);
	f.ring(right, .04, 0, .24 + .73 * (t * 4 % 1), .027, 1, 1 - t * 4 % 1);
}
function trench(f, t, dark) {
	const front = ease$1(t * 6);
	f.fog(0, .15, 0, 2.48, .21, .36, dark ? "#da1046" : "#ff6119", .8, 2);
	for (let i = 0; i < 26; i++) {
		const x = left + 4.46 * i / 26, d = f.rand(i + 15) - .5;
		if (i / 26 > front) break;
		const y = .1 + sin$19(PI$18 * clamp(t * 1.36 - i * .011)) * f.rand(i) * 1.02;
		f.gem(x, y, d * 2, .11, .14, .12, 4, .93, i, t * 8, d, "rock");
		f.line(x, .03, 0, x + .15, .046, d, .023, 1, .94);
		if (i % 4 === 0) f.fog(x, .34, 0, .38, .67, .26, 1, .66, 2);
	}
}
function discharge(f, t, dark = false) {
	const r = .16 + ease$1(t * 10) * (dark ? .41 : .26);
	if (dark) {
		f.fog(0, height, 0, 2.74, r * 1.36, r * 1.36, "#ff154e", .78);
		f.gem(0, height, 0, 2.56, r * .65, r * .65, 4, 1, 0, 0, 0, "orb");
		bolt(f, left, height - r, 0, right, height - r, 0, t, .82, "#ff3e91", 1, true);
	} else channel(f, r);
	for (let i = 0; i < 5; i++) {
		const u = (i / 5 + t * 3) % 1, x = left + 4.46 * u;
		f.fog(x, height, 0, .54, r * 1.23, r * 1.23, dark ? "#ff1757" : 2, .21, 0);
		if (!dark) halo(f, x, height, 0, r * (1.15 + .62 * sin$19(u * PI$18)), 2, .73);
	}
	well(f, right, .61);
	halo(f, right, height, 0, .31 + 1.01 * (t * 4 % 1), 2, 1 - t * 4 % 1);
	sparks$1(f, right, height, 0, t * 3, 54, true);
}
function charge(f, t, hit, dark) {
	const p = ease$1(t / hit);
	if (dark) {
		f.fog(left, height, 0, .95, .95, .95, "#ed1f75", .93, 3);
		f.gem(left, height, 0, .72, .72, .72, 4, 1, 0, 0, 0, "orb");
	} else well(f, left, .21 + p * .62);
	for (let i = 0; i < 4; i++) {
		const a = i * PI$18 / 2 + t * 7;
		f.ring(left, height, 0, .77 + .15 * sin$19(i + t * 13), .016, i % 2 + 1, .94, a, t * 4, .19, t * 9, 4);
	}
	const n = f.count(68);
	for (let i = 0; i < n; i++) {
		const a = tau$2 * f.rand(i) + t * 5, u = 1 - (f.rand(i + 70) + t * 3) % 1;
		f.gem(left + u * f.rand(i + 189) * 1.65, height + 1.37 * u * cos$19(a), 1.37 * u * sin$19(a), .034, .058, .032, 2, 1 - u, a);
	}
}
function cannon(f, t, { hit }) {
	charge(f, t, hit, false);
	if (t > hit) discharge(f, (t - hit) / (1 - hit));
}
function horizon(f, t, { hit }) {
	charge(f, t, hit, true);
	for (let j = 0; j < 3; j++) {
		const a = j * tau$2 / 3 + t * 11;
		f.ring(left, height, 0, .89 + .12 * j, .021, j === 0 ? "#ff145f" : 1, .81, PI$18 / 2, a, .26, a, 3.8);
	}
	if (t <= hit) return;
	const u = (t - hit) / (1 - hit);
	discharge(f, u, true);
	for (let j = 0; j < 4; j++) {
		let py = height, pz = 0;
		for (let i = 1; i <= 48; i++) {
			const v = i / 48, x = left + 4.46 * v, b = v * 11 - u * 17 + j * PI$18 / 2;
			const r = .41 + .28 * sin$19(v * PI$18) + .086 * cos$19(4 * b);
			const y = height + r * cos$19(b), z = r * sin$19(b);
			f.line(x - 4.46 / 48, py, pz, x, y, z, .032, j % 2 ? "#ff075d" : "#aa25ff", .89);
			if (i % 3 === 0) f.fog(x, y, z, .31, .18, .18, "#ff0c61", .69);
			py = y;
			pz = z;
		}
	}
	trench(f, u, true);
}
const beams = {
	loom: loom$1,
	relay,
	lens: lens$1,
	drain,
	venom: venom$1,
	deflect,
	cannon,
	crucible,
	horizon,
	fork: (f, t) => arc(f, t),
	tether: (f, t) => arc(f, t, true)
};
//#endregion
//#region src/packs/atlas/weaponScale.js
function weaponScale(f, x, y, z, k) {
	const local = Object.create(f);
	const X = (v) => x + (v - x) * k, Y = (v) => y + (v - y) * k, Z = (v) => z + (v - z) * k;
	local.gem = (a, b, c, w, h, d, ...rest) => f.gem(X(a), Y(b), Z(c), w * k, h * k, d * k, ...rest);
	local.fog = (a, b, c, w, h, d, ...rest) => f.fog(X(a), Y(b), Z(c), w * k, h * k, d * k, ...rest);
	local.line = (a, b, c, p, q, r, w, ...rest) => f.line(X(a), Y(b), Z(c), X(p), Y(q), Z(r), w * k, ...rest);
	local.ring = (a, b, c, r, w, ...rest) => f.ring(X(a), Y(b), Z(c), r * k, w * k, ...rest);
	return local;
}
//#endregion
//#region src/packs/atlas/flightCuts.js
const { PI: PI$17, sin: sin$18, cos: cos$18 } = Math;
function divide(f, t) {
	const gap = sin$18(PI$17 * t) ** 2;
	f.fog(0, 1.51, 0, 1.77, .16 + gap * .33, .56, 1, .91, 0, .4, 0, -.52);
	for (let i = 0; i < 17; i++) {
		const a = 3.1 * f.rand(i), x = f.rand(i + 19) * 2 - 1, y = .71 + f.rand(i + 46) * 1.58, z = f.rand(i + 73) - .5;
		const v = ease$1(6 * t - i * .16), L = 1.14 * v;
		f.line(x - L * cos$18(a), y - L * sin$18(a), z, x + L * cos$18(a), y + L * sin$18(a), z + v * .49, .011, 2, .92);
		f.line(x, y, z + .245, x - L * cos$18(a + .6), y - L * sin$18(a + .6), z - .5, .006, 1, .74);
		if (i % 3 === 0) f.fog(x, y, z, .92, .11, .14, 2, v * .68, 0, 0, -.19, a);
	}
	const n = f.count(68);
	for (let i = 0; i < n; i++) {
		const x = (f.rand(i) - .5) * 2.8, y = (f.rand(i + 94) - .5) * 1.96;
		const side = x * .58 + y > 0 ? 1 : -1, z = (f.rand(i + 221) - .5) * (.35 + gap * 2.7);
		f.gem(x + side * gap * .44, 1.5 + y + side * gap * .46, z, .13, .24, .044, i % 3, .29 + gap * .58, i * gap, side * gap, i * 2.4);
	}
}
function sweep(f, t, glass, weapon) {
	if (weapon) f = weaponScale(f, 0, 1.47, 0, .62);
	const head = ease$1(t / (weapon ? .79 : .54));
	const tail = weapon ? ease$1((t - .21) / .79) : ease$1((t - .61) / .39);
	const span = weapon ? 4.44 : 5.79, end = span * head - 1.18;
	const len = .21 + span * (head - tail);
	const pitch = glass ? -.37 : !weapon && f.variant ? -.09 - .46 * f.rand(74) : -.19, cy = cos$18(pitch), sy = sin$18(pitch);
	let px, py, pz;
	for (let i = 0; i <= 64; i++) {
		const u = i / 64, b = end - len * u, r = 2.06 + (glass ? .11 * sin$18(b * 14 + t * 7) : 0);
		const x = cos$18(b) * r, y = 1.47 + sin$18(b) * r * sy, z = sin$18(b) * r * cy;
		const a = 1 - .89 * u, thick = glass ? .016 : .031;
		if (i) {
			f.line(px, py, pz, x, y, z, thick * a, 2, a);
			const breadth = (weapon ? .64 : .24) * sin$18(PI$17 * (.13 + .87 * u));
			for (let j = 1; j <= 6; j++) {
				const k = 1 - breadth * j / 6;
				const dy = glass ? .051 * sin$18(14 * b + j + t * 14) : .037 * sin$18(PI$17 * j / 6);
				const alpha = glass ? .12 : .29;
				f.line(px * k, 1.47 + (py - 1.47) * k + dy, pz * k, x * k, 1.47 + (y - 1.47) * k + dy, z * k, .018 + .035 * breadth, j < 4 ? 1 : 0, alpha * a);
			}
			if (glass) f.line(px * .91, py + .094, pz * .91, x * .91, y + .094, z * .91, .012, 1, a);
			if (weapon && i % 2 === 0) f.line(x * .45, 1.47 + (y - 1.47) * .45, z * .45, x, y, z, .012, 1, a * .32);
		}
		if (i % 2 === 0) {
			const k = weapon ? .72 : .94;
			f.fog(x * k, 1.47 + (y - 1.47) * k, z * k, weapon ? .69 : .36, .143, .26, 1, a * (glass ? .41 : .8), 0, -pitch, -b);
			if (glass) {
				f.gem(x * .87, y, z * .87, weapon ? .39 : .18, .088, .054, 2, .55 * a, -pitch, -b, b * .09);
				const q = 1 - .4 * f.rand(i + 8);
				f.line(x, y, z, x * q, 1.47 + (y - 1.47) * q + .09, z * q, .011, "#3fefff", a * .7);
			}
		}
		px = x;
		py = y;
		pz = z;
	}
	if (weapon) {
		const c = cos$18(end), s = sin$18(end);
		f.line(-.29 * c, 1.47 - .29 * s * sy, -.29 * s * cy, .42 * c, 1.47 + .42 * s * sy, .42 * s * cy, .063, 0);
		f.line(.32 * c, 1.2 + .32 * s * sy, .32 * s * cy, .32 * c, 1.74 + .32 * s * sy, .32 * s * cy, .057, 1);
		f.line(.32 * c, 1.47 + .32 * s * sy, .32 * s * cy, 2.1 * c, 1.47 + 2.1 * s * sy, 2.1 * s * cy, .049, 3);
		if (!glass) sparks$1(f, 2 * c, 1.47 + 2 * s * sy, 2 * s * cy, t * 4, 11);
	}
}
function flurry(f, t) {
	const power = ease$1(t * 3);
	f.fog(0, 1.23, 0, 1.56, 1.16, 1.49, 0, .46, 1);
	for (let k = 0; k < 11; k++) {
		const u = (t * 2.8 + f.rand(k)) % 1;
		const a = 2.3 * k + .82 * t, p = 3.6 * k - 1.7 * t, bend = sin$18(a) * .93;
		let px, py, pz;
		for (let i = 0; i <= 20; i++) {
			const v = i / 20, d = 3.97 * (v - .5) + u - .5;
			const x = d * cos$18(a), y = d * sin$18(a), z = bend * (d * d * .42 - 1);
			const X = x * cos$18(p) - z * sin$18(p), Y = 1.52 + .71 * y, Z = x * sin$18(p) + z * cos$18(p);
			const w = sin$18(PI$17 * v) * sin$18(PI$17 * u);
			if (i) {
				f.line(px, py, pz, X, Y, Z, .054 * w, k % 2 + 1, 1 - u);
				f.line(px, py + .07 * w, pz, X, Y + .07 * w, Z, .011 * w, 3, 1 - u);
				f.gem((px + X) * .5, (py + Y) * .5 - .09 * w, (pz + Z) * .5, .19, .162 * w, .047, 4, 1 - u, 0, -p, a);
			}
			if (i % 3 === 1) f.fog(X, Y, Z, .26, .124, .16, 1, w * .89, 0, 0, -p, a);
			px = X;
			py = Y;
			pz = Z;
		}
	}
	cracks$2(f, 0, 0, t * .73);
	sparks$1(f, 0, .48, 0, t * 3, 26 + power * 26, true);
}
function crescent(f, x, z, yaw, r, alpha, tilt) {
	let px, py, pz;
	for (let i = 0; i <= 29; i++) {
		const u = i / 29, a = (u - .5) * 3.11, h = sin$18(PI$17 * u);
		const dx = r * (cos$18(a) - .56), dz = .28 * r * sin$18(a) * tilt;
		const X = x + cos$18(yaw) * dx - sin$18(yaw) * dz, Y = 1.17 + r * sin$18(a), Z = z + sin$18(yaw) * dx + cos$18(yaw) * dz;
		if (i) {
			f.line(px, py, pz, X, Y, Z, .048 * h + .006, 2, alpha);
			const depth = .62 * h;
			for (let k = 1; k <= 5; k++) {
				const w = k / 5;
				f.line(px - w * depth, py, pz, X - w * depth, Y, Z, .032 * h + .003, 1, alpha * (1.07 - w));
			}
			if (i % 3 === 0) f.line(X, Y, Z, X - .5 - f.rand(i), Y + .041, Z, .011, 2, .47 * h * alpha);
		}
		if (i % 2 === 0) f.fog(X - .18, Y, Z, .46, .24, .18, 1, alpha * h, 0, 0, -yaw, -a);
		px = X;
		py = Y;
		pz = Z;
	}
}
function barrage(f, t) {
	for (let i = 0; i < 5; i++) {
		const u = clamp((t - .114 * i) / .54), z = .91 * sin$18(2.51 * i);
		if (u <= 0 || u >= 1) continue;
		const x = -1.94 + 3.24 * clamp(u / .72);
		const q = ease$1((u - .72) / .28);
		crescent(f, x, z, .13 * i, 1.1, 1 - q, sin$18(i * 3.93) * 2.8);
		if (u > .72) {
			sparks$1(f, x, .83, z, u, 26, true);
			for (let j = 0; j < 3; j++) {
				const a = tau$2 * j / 3;
				f.ring(x, 1.17, z, .11 + q * .71, .024, 2, 1 - q, a, a, 1.24, a, 2.1);
				f.fog(x + q * .66 * cos$18(a), 1.17 + q * .66 * sin$18(a), z, .44, .49, .43, 1, 1 - q, 1);
				f.line(x, 1.17, z, x + 1.3 * q * cos$18(a), 1.17 + 1.3 * q * sin$18(a), z + .29, .016, "#ffb040", 1 - q);
			}
		}
	}
	f.fog(1.37, 1.1, 0, .51, .79, .97, 1, .49 * ease$1(t * 2), 1);
}
const cuts = {
	divide,
	flurry,
	furrows,
	barrage,
	orbit: (f, t) => sweep(f, t, false, false),
	sword: (f, t) => sweep(f, t, false, true),
	parallax: (f, t) => sweep(f, t, true, false),
	afterstroke: (f, t) => sweep(f, t, true, true)
};
//#endregion
//#region src/packs/atlas/flightImpacts.js
const { PI: PI$16, sin: sin$17, cos: cos$17, max: max$11 } = Math;
function inferno(f, x, y, t, u) {
	const front = ease$1(u * 3.4), life = 1 - u;
	cracks$2(f, x, 0, u);
	f.fog(x, y, 0, 1.32, .37, .98, 2, life, 2);
	f.ring(x, .08, 0, .24 + front * 1.41, .044 * life, 1, life);
	for (let i = 0; i < 14; i++) {
		const a = tau$2 * i / 14, r = (.32 + .94 * f.rand(i)) * front;
		const h = (.63 + f.rand(i + 19)) * sin$17(PI$16 * (.15 + .85 * u));
		const X = x + r * cos$17(a), Z = r * sin$17(a);
		f.fog(X, .14 + u * .57, Z, .43, .32 + .44 * u, .41, 0, life * .7, 1);
		f.fog(X, .19 + h * .63, Z, .38, h, .32, i % 3 ? 1 : 2, life * .95, 2, cos$17(a) * .41, 0, -sin$17(a) * .38);
		const b = a + u * 1.63;
		f.ring(x, y, 0, .28 + r, .016 + life * .02, i % 2 + 1, life, b, t * .4, a, PI$16, 1.18);
		f.line(x, .12, 0, X, .26 + h * 1.07, Z, .033 * life, 2, life);
	}
	sparks$1(f, x, .55, 0, u, 87, true);
}
function shatter(f, x, y, u, lance) {
	const life = 1 - u, d = ease$1(u * 4), n = f.count(lance ? 84 : 52);
	f.fog(x, y, 0, .96, .26, .45, 2, life);
	for (let i = 0; i < n; i++) {
		const a = f.rand(i) * tau$2, r = d * (.37 + f.rand(i + 83) * 1.21);
		const Y = max$11(.09, y + r * cos$17(a) - 1.9 * u * u), Z = r * sin$17(a);
		const X = x + d * (.78 - 2.2 * f.rand(i + 161));
		const w = .026 + .073 * f.rand(i + 45);
		f.gem(X, Y, Z, w, w * (2.5 + i % 4), w * .88, i % 3, life, a + u * 4, u * 6, a + u);
		f.line(X, Y, Z, X - .18 * (X - x), max$11(Y * .8, Y - (Y - y) * .34), Z * .83, .009, 2, life);
		if (i % 4 === 0) f.fog(X, Y, Z, .37, .21, .28, 1, .48 * life, 1);
	}
	if (!lance) return;
	const spread = ease$1(u * 2.7);
	f.ring(x, .04, 0, 1.61 * spread, .035, 1, life);
	for (let i = 0; i < 12; i++) {
		const a = i * tau$2 / 12, h = (.29 + f.rand(i) * .67) * spread;
		const X = x + cos$17(a) * 1.18 * spread, Z = sin$17(a) * 1.18 * spread;
		f.gem(X, h, Z, .18, h, .14, i % 2 + 1, life, .44 * sin$17(a), 0, -.44 * cos$17(a));
		f.fog(X, .21, Z, .53, .42, .55, 2, .81 * life, 1);
	}
}
const frost = (f, x, y, t, u) => shatter(f, x, y, u, false);
const glacier$1 = (f, x, y, t, u) => shatter(f, x, y, u, true);
function rotor(f, x, y, t, u) {
	const d = ease$1(u * 3), life = 1 - u, r = .74 + d * .72;
	for (let i = 0; i < 12; i++) {
		const a = tau$2 * i / 12 - t * 16 + u * 3, c = cos$17(a), s = sin$17(a);
		const Z = sin$17(a * 3) * d * .63, X = x + r * c, Y = max$11(.07, y + r * s - .28 * u * u);
		f.gem(X, Y, Z, .13, .33, .15, i % 2 + 1, life, 2 * u, 0, a - 1.83, "cone");
		f.ring(x, y, Z, r, .046, 1, life, PI$16 / 2, 0, 0, -a, .39 - .25 * d);
		f.fog(X, Y, Z, .23, .49, .21, 1, .75 * life, 1, 0, 0, a);
		f.line(X, Y, Z, X - .38 * c, Y - .38 * s, Z * .74, .012, 2, life);
	}
	sparks$1(f, x, y, 0, u, 34);
}
function singularity(f, x, y, t, u) {
	const life = 1 - u, d = ease$1(u * 4) * (.4 + .6 * life);
	f.fog(x, y, 0, .41, 1.43, .67, 0, .97 * life, 1);
	for (let k = 0; k < 4; k++) {
		const roll = k * .91 + t * 7;
		let px, py, pz;
		for (let i = 0; i <= 26; i++) {
			const v = i / 26, b = roll + v * 3.8, h = sin$17(v * PI$16), r = .15 + (1.42 - .73 * v) * d;
			const X = x + cos$17(b) * r - .51 * u, Y = y + sin$17(b) * r, Z = .85 * cos$17(roll) * h;
			if (i) f.line(px, py, pz, X, Y, Z, .059 * h + .01, k % 2 + 1, life);
			if (i % 2 === 0) f.fog(X, Y, Z, .32, .28, .21, k % 2, .89 * life, 1);
			if (i % 3 === 0) f.gem(X - .28 * d, Y, Z + .29, .27, .055, .16, 0, life, roll, u, b);
			px = X;
			py = Y;
			pz = Z;
		}
	}
}
function runeGate(f, x, y, t, u) {
	const life = 1 - u, r = .32 + ease$1(u * 3.7);
	f.fog(x, y, 0, r, .96 * r, .28, 0, .82 * life, 1);
	for (let k = 0; k < 3; k++) {
		const a = k * tau$2 / 3 + u * 2.6, X = x + r * cos$17(a), Y = y + r * sin$17(a), Z = .39 * sin$17(a * 2);
		const b = a + tau$2 / 3;
		f.line(X, Y, Z, x + r * cos$17(b), y + r * sin$17(b), .39 * sin$17(2 * b), .023, 2, life);
		f.gem(X, Y, Z, .14, .41, .19, 2, life, t * 5, t * 12, a);
		f.fog(X, Y, Z, .43, .61, .41, 1, .88 * life, 0, 0, 0, a);
		f.ring(X, Y, Z, .34, .018, 1, life, PI$16 / 2, a * .2);
	}
	for (let k = 0; k < 18; k++) {
		const a = k * tau$2 / 18 - u * 2;
		f.ring(x, y, .23, r * .78, .014, 2, life, PI$16 / 2, 0, 0, a, .23);
		f.gem(x + r * .96 * cos$17(a), y + r * .96 * sin$17(a), -.25, .048, .12, .038, 1, life, 0, 0, a);
	}
	sparks$1(f, x, y, 0, u, 32);
}
function cyclone(f, x, y, t, u) {
	const life = 1 - u;
	for (let j = 0; j < 4; j++) {
		let px, py, pz;
		for (let i = 0; i <= 48; i++) {
			const v = i / 48, a = v * 11.3 + j * PI$16 / 2 + t * 21;
			const r = .18 + (.3 + ease$1(u * 4)) * (1 - v * .83);
			const X = x + .51 - v * (1.16 + 1.94 * u), Y = y + cos$17(a) * r, Z = sin$17(a) * r;
			if (i) f.line(px, py, pz, X, Y, Z, .033 - v * .026, j % 2 + 1, life);
			if (i % 2 === 0) f.fog(X, Y, Z, .33, .15, .13, 1, life * .62, 1);
			px = X;
			py = Y;
			pz = Z;
		}
	}
	f.fog(x - .51, y, 0, 1.62, .26, .26, 2, .62 * life);
}
function arcBloom(f, x, y, t, u, gold) {
	const life = 1 - u, d = ease$1(u * 4), r = .26 + d * 1.14;
	f.fog(x, y, 0, 1.63, .19, .24, 2, life);
	f.fog(x, y, 0, .26, 1.48, .29, 1, life);
	if (gold) {
		halo(f, x, y, 0, r, 2, life);
		f.ring(x, y, 0, r * .91, .035, 1, life, .59);
		f.gem(x - .27, y, 0, .91, .14, .14, 2, life, u * 13);
	}
	for (let i = 0; i < 8; i++) {
		const a = tau$2 * i / 8 + f.rand(i + 83) * .37;
		const R = r * (.66 + .56 * f.rand(i));
		const X = x + R * cos$17(a) - .27 * d, Y = y + R * sin$17(a), Z = R * (f.rand(i + 74) - .5);
		bolt(f, x, y, 0, X, Y, Z, t, .19 + .27 * life, i % 3 ? 1 : 2, i, false, life);
		f.fog(X, Y, Z, .42, .13, .19, 1, life * .83, 0, 0, 0, a);
		f.line(X, Y, Z, X + .39 * cos$17(a), Y + .39 * sin$17(a), Z * 1.24, .014, 2, life);
	}
	sparks$1(f, x, y, 0, u, 58);
}
const lightning = (f, x, y, t, u) => arcBloom(f, x, y, t, u, false);
const thunder = (f, x, y, t, u) => arcBloom(f, x, y, t, u, true);
function starfall(f, x, y, t, u) {
	const life = 1 - u, d = ease$1(u * 4);
	f.fog(x, y, 0, .72, .72, .72, 1, life, 2);
	for (let i = 0; i < 16; i++) {
		const a = tau$2 * i / 16 + u * .47, b = i % 4 === 0 ? 1.69 : i % 2 === 0 ? .97 : .56;
		const X = x + cos$17(a) * b * d, Y = y + sin$17(a) * b * d, Z = sin$17(3 * a) * .69 * d;
		f.line(x, y, 0, X, Y, Z, b * .036, 2, life);
		f.fog(X, Y + .44 * u, Z, .34, .49, .32, i % 3 ? 0 : "#8c23da", life * .8, 1);
		f.gem(X, Y, Z, .041, .19, .058, 2, life, 0, 0, a + PI$16 / 2);
	}
	sparks$1(f, x, y, 0, u, 83);
}
//#endregion
//#region src/packs/atlas/flightShots.js
const { PI: PI$15, sin: sin$16, cos: cos$16 } = Math;
function fire(f, x, y, t, u, stars = false) {
	const c = stars ? "#ac3dff" : 1;
	for (let i = 0; i < 16; i++) {
		const a = i / 16, b = t * 22 + a * 9, r = (1 - a * .7) * (.34 + .05 * sin$16(i + t * 35));
		f.fog(x - 2 * a, y + sin$16(b) * a * .24 + a * .16, cos$16(b) * a * .24, r * 1.6, r, r, i % 4 ? c : 2, .78 - a * .58, 2);
	}
	f.gem(x, y, 0, .37, .31, .31, 2, .97, t * 8, 0, t * 6, "orb");
	f.fog(x, y, 0, .54, .49, .49, 1, .71, 2);
	for (let i = 0; i < 32; i++) {
		const v = (f.rand(i + 5) + t * 3) % 1, a = tau$2 * f.rand(i + 73) + t * 11;
		const r = (.24 + .32 * sin$16(PI$15 * v)) * (.62 + f.rand(i + 130) * .56);
		const X = x - v * 2.15, Y = y + cos$16(a) * r + .31 * v, Z = sin$16(a) * r;
		f.fog(X, Y, Z, .46 * (1 - v) + .09, .12, .15, i % 3 ? c : 1, (1 - v) * .86, 2);
		f.line(X, Y, Z, X - .22, Y + .054, Z, .012, 2, 1 - v);
	}
	if (stars) for (let i = 0; i < 3; i++) {
		const b = t * 17 + tau$2 * i / 3, Y = y + .52 * sin$16(b), Z = .52 * cos$16(b);
		f.gem(x - .27, Y, Z, .09, .09, .09, "#ffb331", 1, 0, 0, 0, "orb");
		f.fog(x - .41, Y, Z, .41, .13, .13, 1, .95, 2);
	}
	sparks$1(f, x - .22, y, 0, t * 3, 20);
}
function needle$1(f, x, y, t) {
	f.gem(x, y, 0, .73, .11, .11, 3);
	for (let i = 0; i < 4; i++) {
		const a = PI$15 * i * .5 + t * 12;
		f.gem(x - .27, y + .12 * cos$16(a), .12 * sin$16(a), .33, .092, .032, 1, 1, a, 0, -.52);
	}
	f.fog(x - .49, y, 0, 1.3, .24, .24, 1, .93);
	for (let j = 0; j < 4; j++) bolt(f, x - 1.6, y, 0, x + .32, y, 0, t, .56, j % 2 + 1, j, false);
	sparks$1(f, x - .48, y, 0, t * 4, 15);
}
function splinter(f, x, y, t) {
	f.fog(x - .48, y, 0, 1.27, .33, .33, 1, .76, 1);
	f.gem(x, y, 0, .72, .16, .16, 2, 1, t * 13);
	for (let i = 0; i < 6; i++) {
		const a = i * tau$2 / 6 + t * 12;
		f.gem(x - .32, y + .21 * cos$16(a), .21 * sin$16(a), .49, .081, .081, 1, .93, a, 0, -.28);
	}
	const n = f.count(36);
	for (let i = 0; i < n; i++) {
		const u = (t * 4 + f.rand(i + 29)) % 1, b = f.rand(i) * tau$2;
		f.gem(x - u * 1.9, y + u * .44 * sin$16(b), u * .44 * cos$16(b), .091, .028, .018, 2, 1 - u, b, u * 6, b);
	}
}
function braid(f, x, y, t, u, wind = false) {
	for (let i = 0; i < (wind ? 5 : 3); i++) {
		const a = t * 17 + i * tau$2 / (wind ? 5 : 3), r = wind ? .02 : .43 * (1 - ease$1((u - .8) * 5));
		let py = y + r * cos$16(a), pz = r * sin$16(a);
		if (!wind) f.gem(x, py, pz, .37, .12, .12, 2, .98, a);
		for (let j = 1; j <= 36; j++) {
			const v = j / 36, b = a - v * (wind ? 5 : 8), q = wind ? .54 * sin$16(PI$15 * v) : r;
			const Y = y + cos$16(b) * q, Z = sin$16(b) * q, X = x - 2.67 * v;
			f.line(X + 2.67 / 36, py, pz, X, Y, Z, .024 - .018 * v, i % 2 + 1, 1 - v * .83);
			if (j % 4 === 1) f.fog(X, Y, Z, .36, .15, .15, 1, .69 * (1 - v));
			if (!wind && j % 6 === 1) f.gem(X, Y, Z, .061, .061, .061, 2, 1 - v, b, b);
			py = Y;
			pz = Z;
		}
	}
	f.fog(x - .45, y, 0, .98, .18, .18, 2, wind ? .84 : .25);
	if (wind) f.gem(x - .21, y, 0, .48, .082, .082, 2);
}
function wheel(f, x, y, t) {
	f.ring(x, y, 0, .74, .082, 1, 1, PI$15 / 2);
	f.ring(x, y, 0, .64, .029, 2, .96, PI$15 / 2);
	for (let i = 0; i < 12; i++) {
		const a = i * tau$2 / 12 - t * 16, c = cos$16(a), s = sin$16(a);
		f.gem(x + c * .84, y + s * .84, 0, .15, .28, .11, 2, .96, 0, 0, a - 1.83, "cone");
		f.fog(x + c * .74, y + s * .74, 0, .25, .35, .19, 1, .78, 0, 0, 0, a);
		const v = (t * 4 + i / 12) % 1;
		f.fog(x - v * 2, y + sin$16(i) * .67, 0, .32, .14, .26, 2, (1 - v) * .55, 1);
	}
	sparks$1(f, x - .35, y, 0, t * 2, 28);
}
function glaive(f, x, y, t) {
	for (let k = 0; k < 4; k++) {
		const b = t * 13 - k * .94;
		let px, py, pz;
		for (let i = 0; i <= 24; i++) {
			const u = i / 24, a = (u - .5) * 3.54;
			const X = x - .49 * k + .68 * cos$16(a), Y = y + .78 * sin$16(a) * cos$16(b), Z = .78 * sin$16(a) * sin$16(b);
			if (i) f.line(px, py, pz, X, Y, Z, .017 + .122 * sin$16(PI$15 * u), k ? 0 : 1, 1 - k * .22);
			if (i % 3 === 0) f.fog(X, Y, Z, .28, .28, .28, 1, .83 - k * .18, 1);
			if (k > 1) f.gem(X - .24 * f.rand(i), Y + .31 * f.rand(i + 28), Z, .11, .02, .025, 1, .51, t * 7, k);
			px = X;
			py = Y;
			pz = Z;
		}
	}
}
function arrow$1(f, x, y, t, u) {
	const d = ease$1(t * 6);
	f.line(x - .97, y, 0, x + .34, y, 0, .037, 2);
	f.gem(x + .32, y, 0, .22, .46, .22, 1, 1, t * 14, 0, -PI$15 / 2, "cone");
	f.fog(x - .32, y, 0, 1.54, .35, .35, 1, .94);
	for (let i = 0; i < 3; i++) {
		const a = t * 16 + i * tau$2 / 3, Y = y + .52 * cos$16(a) * d, Z = .52 * sin$16(a) * d;
		bolt(f, x - 1.5, Y, Z, x + .47, y, 0, t, .48, 2, i, false);
		f.gem(x - .81, y + .11 * cos$16(a), .11 * sin$16(a), .21, .098, .032, 1, 1, a, 0, -.5);
	}
	if (!u) halo(f, x, y, 0, .17 + d * .72, 2);
}
function pike(f, x, y, t, u) {
	const d = 1 - ease$1(t * 3.4);
	f.fog(x - .16, y, 0, 1.46, .46, .46, 1, .67, 1);
	f.gem(x, y, 0, 1.31, .2, .2, 2, 1 - d, t * 7);
	f.line(x - 1.57, y, 0, x + .14, y, 0, .046, 2, 1 - d);
	for (let i = 0; i < 4; i++) {
		const a = PI$15 * i / 2 + t * 9;
		f.gem(x - .64, y + .24 * cos$16(a), .24 * sin$16(a), .68, .112, .093, 1, 1 - d, a, 0, -.28);
		f.line(x - 1.19, y + .48 * cos$16(a), .48 * sin$16(a), x + .81, y, 0, .019, 2, 1 - d);
	}
	for (let i = 0; i < 18; i++) {
		const a = i * 2.4 + t * 8, r = .16 + d * (.3 + f.rand(i) * .93);
		const Y = y + r * cos$16(a), Z = r * sin$16(a), X = x - .61 + i * .054;
		f.gem(X, Y, Z, .47, .074, .069, i % 2 + 1, .97, a, d * 3, -.24 - d * 4);
		if (!u) f.line(X, Y, Z, X + .096, y + (r + .14) * cos$16(a - .19), (r + .14) * sin$16(a - .19), .008, 2, .6);
	}
	if (u) halo(f, x - .74, y, 0, .43, 2);
}
function shot(head, impact, delay = 0, ground = false) {
	return (f, t, { hit }) => {
		const u = clamp((t - delay) / (hit - delay));
		const y = ground ? 1.68 - 1.33 * u * u : 1.47 + .25 * sin$16(PI$15 * u);
		const x = -1.85 + 3.46 * u;
		if (t < hit) head(weaponScale(f, x, y, 0, head === pike || head === arrow$1 ? .61 : .75), x, y, t, u);
		else impact(f, x, y, t, (t - hit) / (1 - hit));
	};
}
//#endregion
//#region src/packs/atlas/flight.js
const painters$4 = {
	comet: shot(fire, inferno, 0, true),
	vesper: shot((f, x, y, t, u) => fire(f, x, y, t, u, true), starfall),
	needle: shot(needle$1, lightning),
	splinter: shot(splinter, frost),
	cipher: shot(braid, runeGate),
	wheel: shot(wheel, rotor),
	glaive: shot(glaive, singularity),
	drill: shot((f, x, y, t, u) => braid(f, x, y, t, u, true), cyclone),
	arrow: shot(arrow$1, thunder, .21),
	pike: shot(pike, glacier$1, .3),
	...beams,
	...cuts
};
//#endregion
//#region src/packs/atlas/fieldsMotifs.js
const { sin: sin$15, cos: cos$15, min: min$6, max: max$10, PI: PI$14 } = Math;
const tau$1 = 2 * PI$14;
const sat$1 = (x) => min$6(1, max$10(0, x));
function ease(x) {
	const u = sat$1(x);
	return u * u * (3 - 2 * u);
}
function seal$1(f, t, r, y = .05) {
	f.ring(0, y, 0, r, .014, 1, .85);
	f.ring(0, y, 0, r * .81, .009, 2, .75);
	f.ring(0, y, 0, r * .97, .006, 2, .55);
	for (let i = 0; i < 36; i++) {
		const a = i * tau$1 / 36 + t, b = a + .046, x = r * cos$15(a), z = r * sin$15(a);
		const inner = i % 3 ? .87 : .82;
		f.line(x * inner, y, z * inner, x * .94, y, z * .94, .008, 2, .8);
		if (i % 2) f.line(x * .94, y, z * .94, r * .88 * cos$15(b), y, r * .88 * sin$15(b), .009, 2, .92);
		else f.line(x * .89, y, z * .89, r * .89 * cos$15(b), y, r * .89 * sin$15(b), .008, 1, .9);
	}
}
function sparks(f, t, r, h, n, c = 2) {
	const count = f.count(n);
	for (let i = 0; i < count; i++) {
		const s = (t + f.rand(i + 307)) % 1, a = 3 * s + tau$1 * f.rand(i + 500);
		const w = r * (.3 + .7 * f.rand(i + 12)), l = .038 * sin$15(s * PI$14);
		f.gem(w * cos$15(a), .18 + h * s, w * sin$15(a), l, l * 1.6, l, c, .92);
	}
}
function cracks$1(f, t, r) {
	for (let i = 0; i < 10; i++) {
		let x = 0, z = 0;
		for (let j = 1; j <= 7; j++) {
			const a = i * tau$1 / 10 + .25 * f.rand(i * 7 + j), d = j * r / 7;
			const u = d * cos$15(a), v = d * sin$15(a);
			f.line(x, .04, z, u, .04, v, .006 * (8 - j), j < 3 ? 2 : 1, .6 + .35 * sin$15(t * 24 + j + i));
			if (j === 5) f.line(x, .04, z, d * cos$15(a - .2), .04, d * sin$15(a - .2), .012, 1, .7);
			x = u;
			z = v;
		}
	}
}
function wave(f, t, y, r, c = 2) {
	const q = sat$1(t), w = .1 + r * (1 - (1 - q) ** 2);
	f.ring(0, y, 0, w, .012 + .025 * (1 - q), c, 1 - q);
	f.ring(0, y + .045, 0, w * .93, .01, 1, 1 - q);
	for (let i = 0; i < 12; i++) {
		const a = tau$1 * i / 12;
		f.fog(w * cos$15(a), y + .08, w * sin$15(a), .34, .18 + .38 * q, .6, c, .4 * (1 - q), 1, 0, -a);
	}
}
//#endregion
//#region src/packs/atlas/fogFlow.js
const { sin: sin$14, cos: cos$14, min: min$5, max: max$9, sqrt: sqrt$4, exp, atan2, PI: PI$13 } = Math;
const count = 32;
const step = .05;
const scratch = /* @__PURE__ */ new WeakMap();
const burstAt = [.92, 2.62];
function pathFor(f) {
	let path = scratch.get(f);
	if (!path) {
		const channel = () => /* @__PURE__ */ new Float32Array(33);
		path = {
			x: channel(),
			z: channel(),
			tx: channel(),
			tz: channel(),
			speed: channel(),
			weight: channel()
		};
		scratch.set(f, path);
	}
	return path;
}
const routeX = (s) => 1.34 * s - 2.68 + .19 * sin$14(2.83 * s);
const routeZ = (s) => .75 * sin$14(2.42 * s - 1.6) + .25 * sin$14(4.09 * s + .5);
function readPath(f, path, seconds) {
	const { x, z, weight, tx, tz, speed } = path;
	let first = -1;
	for (let i = 0; i <= count; i++) {
		const p = i === 0 ? f.pointer : f.history?.(i * step);
		const valid = Number.isFinite(p?.x) && Number.isFinite(p?.z);
		weight[i] = valid ? 1 : 0;
		if (!valid) continue;
		if (first < 0) first = i;
		x[i] = p.x;
		z[i] = p.z;
	}
	const blend = first < 0 ? 1 : ease((first * step - .93) / .67);
	path.auto = blend;
	if (path.auto) {
		const anchorX = first < 0 ? 0 : x[first], anchorZ = first < 0 ? 0 : z[first];
		first = 0;
		for (let i = 0; i <= count; i++) {
			const s = seconds - i * step;
			x[i] = anchorX + (routeX(s) - anchorX) * blend;
			z[i] = anchorZ + (routeZ(s) - anchorZ) * blend;
			weight[i] = ease((s + .32) * 3.125) * (.31 + .69 * blend);
		}
	}
	path.first = first;
	for (let i = 0; i <= count; i++) {
		if (!weight[i]) continue;
		const a = weight[i - 1] ? i - 1 : i, b = weight[i + 1] ? i + 1 : i;
		const dx = x[a] - x[b], dz = z[a] - z[b];
		const len = sqrt$4(dx * dx + dz * dz);
		speed[i] = sat$1(len / (max$9(1, b - a) * step * 2.7));
		tx[i] = len > 1e-4 ? dx / len : 1;
		tz[i] = len > 1e-4 ? dz / len : 0;
		weight[i] *= 1 - ease(i / count);
	}
}
function shear(path, x, z) {
	const { weight, tx, tz, speed } = path;
	let sx = 0, sz = 0, total = 0, crest = 0;
	for (let i = path.first; i < count; i++) {
		if (!weight[i]) continue;
		const dx = x - path.x[i], dz = z - path.z[i], d2 = dx * dx + dz * dz;
		if (d2 > 2.56) continue;
		const across = dz * tx[i] - dx * tz[i];
		const age = i * step;
		const pressure = weight[i] * exp(-2.39 * d2);
		const drag = speed[i] * (1 - exp(-age * 5));
		const roll = drag * across * sin$14(age * 6.2);
		const k = drag * .82;
		const vx = (1 - k) * dx - k * tz[i] * across;
		const vz = (1 - k) * dz + k * tx[i] * across;
		sx += pressure * (vx + .29 * drag * tx[i] - .33 * roll * dz);
		sz += pressure * (vz + .29 * drag * tz[i] + .33 * roll * dx);
		total += pressure;
		crest = max$9(crest, pressure);
	}
	const gain = 1.09 * sqrt$4(crest) / sqrt$4(sx * sx + sz * sz + .054 * total * total + 1e-4);
	path.u = x + sx * gain;
	path.v = z + sz * gain;
	path.crest = crest;
}
function gust(path, seconds, index) {
	const start = burstAt[index], age = seconds - start;
	if (age < 0 || age > 1.3) return;
	const dx = path.u - routeX(start), dz = path.v - routeZ(start);
	const d = sqrt$4(dx * dx + dz * dz + .01);
	const radius = .24 + 1.79 * (1 - exp(-age * 2.67));
	const wave = path.auto * exp(-3.2 * (d - radius) ** 2) * ease(age * 7) * (1 - ease(age / 1.3));
	const out = wave * (.95 - age), turn = (index ? 1 : -1) * .84 * wave;
	path.u += (dx * out - dz * turn) / d;
	path.v += (dz * out + dx * turn) / d;
	path.crest = max$9(path.crest, wave);
}
function cloud$1(f, path, x, y, z, width, height, depth, color, opacity, spin) {
	const i = path.first;
	const dx = x - path.x[i], dz = z - path.z[i], d = sqrt$4(dx * dx + dz * dz);
	const pressure = path.weight[i];
	const clearance = .51 * pressure;
	const offset = max$9(0, clearance + .31 - d);
	const angle = atan2(dz, dx), r = d + offset;
	const narrow = min$5(width, max$9(.02, r - clearance));
	const cover = min$5(1, d * 4 + 1 - pressure);
	const tilt = spin * ease((r - clearance - max$9(width, height, depth)) * 3);
	f.fog(x + offset * cos$14(angle), y, z + offset * sin$14(angle), narrow, height, depth, color, opacity * cover, 1, tilt, -angle);
}
function banks(f, path, seconds) {
	for (let i = 0; i < 160; i++) {
		const phase = tau$1 * f.rand(i), a = 2.84 * seconds + phase;
		shear(path, (i % 16 - 7.5) * .37 + .17 * sin$14(a * .54) + .13 * sin$14(phase), (Math.floor(i / 16) - 4.5) * .4 + .12 * cos$14(a * .71) + .09 * cos$14(phase));
		if (path.auto) {
			gust(path, seconds, 0);
			gust(path, seconds, 1);
		}
		const lift = path.crest, width = .51 + .26 * f.rand(i + 162);
		const h = .31 + .23 * f.rand(i + 370) + .071 * sin$14(a) + lift * .41;
		const y = .12 + .05 * cos$14(a * .79) + lift * .19;
		const color = i % 5 ? 1 : 2;
		cloud$1(f, path, path.u, y, path.v, width, h, width * 1.08, color, .49 + .14 * lift, .36 * sin$14(a) + lift * 1.5);
	}
}
function crests(f, path, seconds) {
	for (let sign = -1; sign <= 1; sign += 2) for (let i = 0; i < count; i++) {
		if (!path.weight[i]) continue;
		const speed = path.speed[i];
		const age = i * step, roll = age * 6.2 - seconds * .84;
		const radius = .6 + .35 * sin$14(2.9 * age) + .23 * cos$14(roll);
		const x = path.x[i] - sign * path.tz[i] * radius;
		const z = path.z[i] + sign * path.tx[i] * radius;
		const y = .24 + .29 * sin$14(PI$13 * i / count) + .18 * sin$14(roll);
		const w = .13 + .33 * age;
		const alpha = path.weight[i] * speed * ease(age * 6);
		cloud$1(f, path, x, y, z, w * 1.46, w, w * 1.33, i % 3 ? 2 : "#67ccec", .59 * alpha, sign * roll);
	}
}
function source(f, path, seconds) {
	const { x, z, first, weight } = path;
	const u = x[first], v = z[first], alpha = weight[first];
	const y = .41 + .066 * cos$14(seconds * 5);
	f.fog(u, y, v, .28, .25, .26, 2, .97 * alpha);
	f.fog(u, y, v, .44, .38, .42, "#63dcff", .63 * alpha, 3);
	const rest = 1 - path.speed[first];
	if (rest > .01) {
		let px = u, py = y, pz = v;
		for (let i = 1; i <= 29; i++) {
			const p = i / 29, a = tau$1 * p + seconds * 4;
			const X = u + .35 * cos$14(a), Y = y + .08 * sin$14(2 * a), Z = v + .35 * sin$14(a);
			if (i > 1) f.line(px, py, pz, X, Y, Z, .009, "#8de1ff", sin$14(PI$13 * p) * alpha * rest);
			px = X;
			py = Y;
			pz = Z;
		}
	}
	for (let j = 0; j < 3; j++) {
		let px = u, py = y, pz = v;
		for (let i = 1; i <= 12; i++) {
			const k = first + i;
			if (!weight[k]) break;
			const p = i / 12, a = 2.1 * j - 12 * p + 5 * seconds;
			const h = y + p * (.22 + .16 * cos$14(a)), s = .17 * p * sin$14(a);
			const X = x[k] - path.tz[k] * s, Z = z[k] + path.tx[k] * s;
			f.line(px, py, pz, X, h, Z, .017 * (1 - p), j ? 2 : "#52ceff", weight[k] * (1 - p));
			px = X;
			py = h;
			pz = Z;
		}
	}
}
function wake(f, t) {
	const path = pathFor(f), seconds = t * 4;
	readPath(f, path, seconds);
	banks(f, path, seconds);
	crests(f, path, seconds);
	source(f, path, seconds);
}
//#endregion
//#region src/packs/atlas/fieldsGlyphs.js
const { cos: cos$13, sin: sin$13, PI: PI$12, max: max$8, min: min$4 } = Math;
function wellspring(f, t) {
	seal$1(f, t, 2.1);
	wave(f, 2 * t % 1, .11, 1.96);
	f.fog(0, .92, 0, 1.4, 1.98, 1.4, 1, .43);
	for (let i = 0; i < 9; i++) {
		const a = tau$1 * i / 9 + t;
		f.ring(.63 * cos$13(a), .08, .63 * sin$13(a), .62, .009, 1, .65);
		const p = (t * 1.6 + i * .38) % 1, x = 1.27 * cos$13(a), y = .2 + 2.9 * p, z = 1.27 * sin$13(a);
		const w = sin$13(PI$12 * p) * .15;
		f.line(x, y - w, z, x, y + w, z, .032, 2, w * 6);
		f.line(x - w, y, z, x + w, y, z, .032, 2, w * 6);
		f.fog(x, y, z, .26, .26, .26, 1, w * 4);
	}
	sparks(f, t, 1.8, 3, 44);
}
function embers$1(f, t) {
	seal$1(f, t, 2.05);
	cracks$1(f, t, 1.64);
	for (let i = 0; i < 42; i++) {
		const a = tau$1 * i / 42, r = .3 + 1.24 * f.rand(i), p = (f.rand(i + 112) + 3 * t) % 1;
		const h = .29 + sin$13(p * PI$12) * (.34 + .91 * f.rand(i + 300));
		const x = r * cos$13(a), z = r * sin$13(a);
		f.fog(x, .35 * h, z, .31, h, .29, 1, .68, 2, .17 * sin$13(21 * t + i), 0, .22 * cos$13(a));
		f.fog(x, .15, z, .14, h * .43, .14, 2, .85, 2);
	}
	sparks(f, 2 * t, 1.62, 2.4, 110);
}
function compass(f, t) {
	seal$1(f, -t, 2.08);
	f.fog(0, .11, 0, 2.1, .52, 2.1, 1, .37, 1);
	for (let i = 0; i < 6; i++) {
		const a = i * tau$1 / 6, c = cos$13(a), s = sin$13(a), h = .52 + .72 * sin$13(PI$12 * t);
		const r = 1.6 * ease(t * 4);
		f.line(0, .1, 0, r * c, .1, r * s, .022, 2);
		for (let j = 1; j <= 3; j++) for (let k = -1; k <= 1; k += 2) {
			const x = r * c * j / 4, z = r * s * j / 4;
			f.line(x, .1, z, x + r * .23 * cos$13(a + k), .1, z + r * .23 * sin$13(a + k), .015, 2);
		}
		const p = (t * 1.7 + i * .37) % 1;
		f.fog(c * r, .16, s * r, .29, h, .29, 1, .65);
		f.gem(c * r, .26 + p * h, s * r, .09, .26, .09, 2, sin$13(p * PI$12), .15, t * 8);
	}
	sparks(f, t, 1.75, 2.3, 96);
}
function matrix(f, t) {
	const reach = 3.4 * ease(t * 3), y = .43 + .19 * sin$13(6 * t);
	f.fog(0, y, 0, 2.3, .46, 2.3, 1, .35);
	for (let i = 0; i <= 5; i++) {
		const d = i * .68 - 1.7;
		f.line(-1.7, y, d, reach - 1.7, y, d, .013, 1);
		f.line(d, y, -1.7, d, y, reach - 1.7, .013, 1);
	}
	for (let i = 0; i < 9; i++) {
		const step = t * 3 + i * .3 + (f.variant ? f.rand(71 + i) : 0), p = step % 1, column = (i + Math.floor(step)) % 3;
		const x = (column - 1 + ease(p) * (column === 2 ? -2 : 1)) * 1.13;
		const z = (Math.floor(i / 3) - 1) * 1.13, h = y + .42 + .96 * sin$13(PI$12 * p);
		f.line(x, y, z, x, h, z, .008, 2, .39);
		f.fog(x, h, z, .34, .49, .34, 1, .64);
		f.gem(x, h, z, .12, .27, .12, 2, .84, 0, t * 8);
		for (let k = 0; k < 4; k++) {
			const a = k * PI$12 / 2 + step;
			f.line(x + .29 * cos$13(a), h, z + .29 * sin$13(a), x - .29 * sin$13(a), h, z + .29 * cos$13(a), .019, 2);
		}
	}
}
function bind(f, t) {
	const r = 1.66 - 1.12 * ease(t * 1.5);
	f.fog(0, 1.16, 0, r, 1.53, r, 1, .6, 1);
	for (let i = 0; i < 3; i++) {
		const a = tau$1 * i / 3 + 2 * t;
		const u = 1.4 * cos$13(a), v = 1.4 * sin$13(a);
		f.ring(u, .08, v, .47, .036, 2, 1, 0, 0, 0, a, PI$12 * 1.6);
		f.line(u + .47 * cos$13(a), .08, v + .47 * sin$13(a), .65 * cos$13(a - 1), .08, .65 * sin$13(a - 1), .034, 1);
		let x = u, y = .08, z = v;
		for (let k = 1; k <= 51; k++) {
			const p = k / 51, b = a + p * 8, w = r * (1 - .46 * sin$13(PI$12 * p));
			const X = cos$13(b) * w, Y = 2.65 * p, Z = sin$13(b) * w;
			f.line(x, y, z, X, Y, Z, .034, 1);
			if (k % 3 === 0) f.gem(X, Y, Z, .076, .13, .076, 2, .89, b, b, 0, "box");
			x = X;
			y = Y;
			z = Z;
		}
	}
}
function dunes(f, t) {
	for (let i = 0; i < 3; i++) {
		const a = tau$1 * i / 3, b = a + tau$1 / 3, p = (2 * t + i / 3) % 1;
		for (let j = 0; j < 2; j++) {
			const r = 2.3 - .23 * j;
			f.line(r * cos$13(a), .07, r * sin$13(a), r * cos$13(b), .07, r * sin$13(b), .027, j + 1);
		}
		const h = .24 + sin$13(PI$12 * p) ** 2;
		for (let j = 0; j < 9; j++) {
			const x = cos$13(a) + .47 * cos$13(j * 2.4), z = sin$13(a) + .47 * sin$13(j * 2.4);
			f.fog(x, .08, z, .59, h * (.42 + .45 * f.rand(j)), .6, 1, .73, 1);
		}
		f.gem(cos$13(a), 0, sin$13(a), .77, h * .71, .76, 1, .83, 0, t, 0, "rock");
	}
	const n = f.count(154);
	for (let i = 0; i < n; i++) {
		const p = (f.rand(i) + 1.4 * t) % 1, a = 3 * p + 10 * i, r = 2.4 * (1 - p);
		f.gem(r * cos$13(a), .08 + p * f.rand(i + 12), r * sin$13(a), .028, .024, .044, 2, .82, a, t);
	}
}
function venom(f, t) {
	seal$1(f, t, 1.94);
	f.fog(0, .12, 0, 2.18, .68, 2.18, 1, .74, 1);
	for (let i = 0; i < 13; i++) {
		const a = tau$1 * i / 13, r = 1.42 * f.rand(i + 30);
		const p = (1.87 * t + f.rand(i)) % 1, x = r * cos$13(a), z = r * sin$13(a);
		const h = .08 + min$4(.77, p) * 1.1, w = (.14 + .31 * f.rand(i + 100)) * ease(p * 4);
		if (p < .77) {
			f.fog(x, h, z, w, w, w, 1, .82, 3);
			f.ring(x, h, z, w * .81, .008, 2, .73, 1.36, 0, 0, .4, 1.49);
		} else {
			const k = (p - .77) / .23;
			f.ring(x, .11, z, w + k * .54, .018, 2, 1 - k);
			for (let j = 0; j < 6; j++) f.gem(x + k * .5 * cos$13(j), h + .34 * sin$13(4 * k), z + k * .5 * sin$13(j), .036, .07, .036, 2, 1 - k);
		}
	}
}
function relic(f, t) {
	seal$1(f, t, 2.14);
	const p = sat$1((t - .38) / .62), y = .78 + 2.57 * (1 - ease(t / .38));
	f.fog(0, y, 0, .89, 1.22, .89, 1, .54);
	f.gem(0, y, 0, .45, .76, .45, 2, 1, PI$12, t * 3, 0, "cone");
	for (let j = 0; j < 3; j++) {
		const a = t * 3 + j * tau$1 / 3, b = a + tau$1 / 3;
		f.line(0, y - .76, 0, .89 * cos$13(a), y + .76, .89 * sin$13(a), .018, 1);
		f.line(.89 * cos$13(a), y + .76, .89 * sin$13(a), .89 * cos$13(b), y + .76, .89 * sin$13(b), .018, 1);
		for (let i = 1; i <= 13; i++) {
			const d = i / 14, u = y - .76 + 1.52 * d;
			f.line(d * .89 * cos$13(a), u, d * .89 * sin$13(a), d * .89 * cos$13(b), u, d * .89 * sin$13(b), .011, 1, .6);
		}
		f.ring(0, .1 + .16 * j, 0, 1.28 - j * .21, .014, j % 2 + 1);
	}
	if (p > 0) {
		wave(f, p, .11, 2.52);
		wave(f, max$8(0, p * 1.49 - .49), .17, 2.14);
		for (let i = 0; i < 36; i++) {
			const d = .44 + 1.91 * p, h = (.31 + 1.58 * f.rand(i)) * sin$13(PI$12 * p);
			f.gem(d * cos$13(i * 7), h, d * sin$13(i * 7), .09, .12, .08, 0, 1 - p, p * 12 + i, p * 4, 0, "rock");
		}
	}
}
//#endregion
//#region src/packs/atlas/fieldsIce.js
const { cos: cos$12, sin: sin$12, PI: PI$11, max: max$7, min: min$3, abs: abs$1 } = Math;
function vault(f, t) {
	const rows = f.variant ? 5 + Math.floor(6 * f.rand(17)) : 7;
	const h = .19 + 1.84 * ease(t * 3.1);
	seal$1(f, t, 2.1);
	f.fog(0, .01, 0, 1.9, h, 1.9, 1, .54, 3);
	for (let j = 0; j < rows; j++) {
		const a = 1.48 * j / rows, y = .08 + h * sin$12(a), r = 1.88 * cos$12(a);
		const n = 28 - Math.floor(j * 21 / rows);
		for (let i = 0; i < n; i++) {
			const b = tau$1 * i / n + t * (j % 2 ? 1 : -1) * .52;
			const w = r * 2.7 / n, c = cos$12(b), s = sin$12(b);
			const glow = .5 + .4 * cos$12(i * 13 + t * 12 - j * .6);
			f.gem(r * c, y, r * s, .018, .089, w, 1, glow, 0, -b, a, "box");
			if (i % 3 === 0) f.line(r * c - w * s, y, r * s + w * c, r * c + w * s, y, r * s - w * c, .012, 2, glow);
		}
	}
}
function mantle(f, t) {
	const r = 1.62 * (.9 + .1 * ease(t * 8)), y = 1.64;
	f.fog(0, y, 0, r, r, r, 1, .69, 3);
	for (let i = -1; i <= 1; i++) {
		const angle = i * .7;
		f.ring(0, y + r * sin$12(angle), 0, r * cos$12(angle), .013, 1, .84);
		const b = t * 6 + 4 * i;
		f.fog(r * cos$12(angle) * cos$12(b), y + r * sin$12(angle), r * cos$12(angle) * sin$12(b), .23, .23, .23, 2, .86);
	}
	f.ring(0, y, 0, r, .01, 2, .5, 1.4, t * 4);
	let x = 0, h = y, z = r;
	for (let i = 1; i <= 160; i++) {
		const a = tau$1 * i / 160, s = sin$12(a * 14);
		const u = .29 * max$7(0, cos$12(a * 3 - 14 * t)) ** 7 * s, radius = r * cos$12(u);
		const X = radius * sin$12(a), Y = y + r * sin$12(u), Z = radius * cos$12(a);
		f.line(x, h, z, X, Y, Z, .015, 2, .92);
		x = X;
		h = Y;
		z = Z;
	}
	sparks(f, t, 1.38, 2.81, 31);
}
function plates(f, t, scale, breakup, fold) {
	const n = 3;
	for (let j = -1; j <= 1; j++) {
		const side = j !== 0;
		for (let i = -3; i <= (side ? n - 1 : n); i++) {
			const slot = (j + 1) * 9 + i + n, a = (i + (side ? .5 : 0)) * .419;
			const k = ease((t - .015 * abs$1(i) - .023 * (j + 1)) * 6) * (fold ? 1 - ease((t - .76 - abs$1(i) * .02) * 6) : 1);
			if (!k) continue;
			const w = .448 * scale * k;
			const x = (1.94 * scale + breakup * f.rand(slot)) * sin$12(a), y = 1.54 + j * .76 * scale + (1 - k) * .94 + breakup * (1 - 3.1 * breakup);
			const z = scale * (1.94 - 1.94 * cos$12(a)) - breakup * f.rand(slot + 39);
			const rot = a + (1 - k) * 1.7 + breakup * 6;
			const alpha = k * (1 - breakup);
			const glint = .5 + .5 * cos$12(t * 13 - a * 3 + j * .9);
			f.gem(x, y, z, w, w * 1.06, w * .37, 1, alpha, 0, -rot, 0, "crystal");
			f.gem(x - .135 * scale * sin$12(rot), y, z + .135 * scale * cos$12(rot), w * .69, w * .73, w * .11, 2, alpha * (.22 + .24 * glint), 0, -rot, 0, "crystal");
			f.fog(x, y, z, w * 1.28, w * 1.28, w, 1, alpha * .43);
			for (let edge = 0; edge < 6; edge++) {
				const b = edge * PI$11 / 3 + PI$11 / 2, s = w * cos$12(b), v = w * sin$12(b);
				const X = x + cos$12(rot) * s - .07 * sin$12(rot), Z = z + sin$12(rot) * s + .07 * cos$12(rot);
				f.fog(X, y + v, Z, .076, .084, .076, 2, .61 * glint * alpha);
			}
		}
	}
}
function rampart(f, t) {
	f.fog(0, 1.54, .48, 1.88, 1.36, .62, 1, .33, 1);
	plates(f, t, 1.09, 0, true);
	f.ring(0, .18, 2.11, 2.11, .014, 2, .84, 0, 0, 0, -PI$11 + .16, PI$11 - .32);
}
function parry(f, t) {
	const q = sat$1((t - .46) * 2.5), p = ease(t / .46), h = 1.51;
	plates(f, t, .65, 0, true);
	f.fog(0, h, .28, 1.15, .84, .59, 1, .27 + .57 * (1 - q));
	if (t < .46) {
		f.line(-2.44 + 2.42 * p, h + .45 * (1 - p), 2.6 - 2.36 * p, -1.66 + 1.66 * p, h, 1.91 - 1.71 * p, .05, 2);
		return;
	}
	for (let i = 0; i < 14; i++) {
		const a = i * PI$11 / 7 + .1, w = i % 7 === 0 ? 2.22 : .58 + .42 * f.rand(i);
		let x = 0, y = h;
		for (let j = 1; j <= 7; j++) {
			const k = j / 7, X = k * w * cos$12(a), Y = h + k * w * sin$12(a);
			f.line(x, y, .42, X, Y, .42, .046 * (1 - .89 * k), 2, (1 - q) ** 4 * (1 - .54 * k));
			x = X;
			y = Y;
		}
	}
	f.fog(0, h, .36, .79, .79, .79, 2, .81 * (1 - q) ** 3);
	const n = f.count(69);
	for (let i = 0; i < n; i++) {
		const travel = q * (.36 + 1.47 * f.rand(i)), a = i * 2.4;
		const x = travel * cos$12(a), y = travel * sin$12(a) - q * q, z = travel * f.rand(i + 78);
		f.line(x, h + y, z + .34, x * 1.12, h + 1.12 * y, z * 1.12 + .34, .017, 2, 1 - q);
	}
}
function splinters(f, p, x, y, z, n) {
	for (let i = 0; i < n; i++) {
		const r = p * (.47 + f.rand(i + 39) * 1.24), a = i * 2.4 + x;
		const h = max$7(.04, y * (1 - p) + sin$12(PI$11 * p) * f.rand(i + 14) * 1.52);
		const w = .024 + .046 * f.rand(i);
		f.gem(x + r * cos$12(a), h, z + r * sin$12(a), w, w * 3.25, w, i % 2 + 1, 1 - p, a + 9 * p, i, 5 * p);
	}
}
function buckler(f, t) {
	const p = sat$1((t - .66) / .34), r = .61 + .88 * ease(t * 4);
	f.fog(0, 1.51, 0, r, r, r, 1, .81 * (1 - p), 3);
	f.fog(0, .21, 0, 1.87, .37 + .6 * p, 1.35, 2, .48, 1);
	plates(f, t, .86, p, false);
	for (let i = 0; i < 24; i++) {
		const a = tau$1 * i / 24, d = r + .11;
		f.gem(d * cos$12(a), 1.53 + d * sin$12(a) - p * p * 3, p * cos$12(i * 4), .15, .26 + .36 * f.rand(i), .18, 2, 1 - p, p * 7, 0, a - 1.57);
	}
	if (p > 0) splinters(f, p, 0, 1.53, .1, 81);
}
function spire(f, x, z, a, h, w, u, p) {
	const size = (1 - p) * ease(u);
	f.fog(x, .15, z, .76, .53, .7, 2, .41, 1);
	if (size > 0) {
		const y = h * size;
		f.gem(x, .71 * y, z, w * size, y, w * .76 * size, 1, .98, .14 * sin$12(a), 0, -.27 * cos$12(a));
		f.gem(x, .71 * y, z + .09, w * .54 * size, y * .91, w * .49 * size, 2, .64, .14 * sin$12(a), 0, -.27 * cos$12(a));
		f.fog(x, .47 * y, z, w * 1.38, y * .86, w * 1.38, 1, .51);
	}
	if (p > 0 && p < 1) splinters(f, p, x, .88 * h, z, 13);
}
function glacier(f, t) {
	for (let i = 0; i < 18; i++) {
		const a = i * 2.4, d = 1.71 * (i / 18) ** .6, p = sat$1((t - .61 - .04 * d) * 3.4);
		spire(f, d * cos$12(a), d * sin$12(a), a, (2.21 - .89 * d) * (.67 + .34 * f.rand(i)), .31 + .17 * f.rand(i + 5), 4.6 * t - d * .44, p);
	}
}
function march(f, t) {
	for (let i = 0; i < 17; i++) {
		const u = i / 16, x = (u - .5) * 4.63, z = .48 * sin$12(6 * u) + .33 * sin$12(i * 8), b = t - u * .52;
		spire(f, x, z, .41, 1.82 - .89 * u, .31, b * 8, sat$1((b - .32) * 5.7));
	}
}
function door(f, t) {
	const u = ease(t * 4) * (1 - ease((t - .77) * 4.3)), r = .17 + 1.24 * u, y = 1.65;
	f.fog(0, y, -.55, r, r, 1.32, 0, .92, 1);
	f.fog(0, y, -.18, r * .82, r * .82, .87, 1, .61);
	for (let j = 0; j < 6; j++) {
		const p = (j / 6 + t * 1.8) % 1;
		f.ring(0, y, -1.52 * p, r * (1 - p * .71), .012, 1, 1 - p, PI$11 / 2, 0, 0, t * 3 + j, 4.7);
	}
	for (let i = 0; i < 24; i++) {
		const a = tau$1 * i / 24 + t * .44, b = ease((t - i * .009) * 9) * u;
		const d = r + .16 + .78 * (1 - b);
		f.gem(d * cos$12(a), y + d * sin$12(a), 0, .136, .172, .17, i % 3 ? 1 : 2, b, 0, 1.57 * (1 - b), a, "box");
		f.gem(r * cos$12(a), y + r * sin$12(a), .12, .06, .076, .08, 2, b, 0, t * 3, a);
	}
	const n = f.count(110);
	for (let i = 0; i < n; i++) {
		const p = (f.rand(i) + 1.4 * t) % 1, a = 7 * p + i, d = r * p;
		f.gem(d * cos$12(a), y + d * sin$12(a), -1 + p * 1.54, .017, .024, .044, 2, 4 * p * (1 - p));
	}
}
//#endregion
//#region src/packs/atlas/fieldsGarden.js
const { cos: cos$11, sin: sin$11, PI: PI$10 } = Math;
function daisy(f, x, y, z, w, c) {
	for (let i = 0; i < 5; i++) {
		const a = tau$1 * i / 5;
		f.gem(x + w * cos$11(a), y + .25 * w, z + w * sin$11(a), 1.2 * w, .34 * w, .59 * w, c, .96, 0, -a, .2, "rock");
	}
	f.gem(x, y + .69 * w, z, .61 * w, .58 * w, .61 * w, "#ffd957", 1, 0, 0, 0, "orb");
	f.fog(x, y, z, 3.8 * w, 2.7 * w, 3.8 * w, c, .59);
}
function briar(f, t) {
	seal$1(f, -t, 1.63);
	f.fog(0, .52, 0, 1.4, 1.22, 1.35, 1, .39, 1);
	for (let i = 0; i < 7; i++) {
		const a = i * tau$1 / 7, u = ease(2 * t - i * .061), h = 1.94 + .72 * sin$11(8 * i);
		let x = .7 * cos$11(a), y = .09, z = .7 * sin$11(a);
		for (let j = 1; j <= 33; j++) {
			const p = u * j / 33, b = a + p * 2.7, d = .7 + .61 * sin$11(PI$10 * p) + .33 * p;
			const X = d * cos$11(b), Y = .09 + p * h, Z = d * sin$11(b);
			f.line(x, y, z, X, Y, Z, .043 - .024 * p, 1);
			if (j % 4 === 0) {
				f.gem(X + .088 * cos$11(b), Y, Z + .088 * sin$11(b), .036 * u, .19 * u, .036 * u, 2, .97, 0, -b, -1);
				f.gem(X + .06 * sin$11(b), Y + .09, Z - .06 * cos$11(b), .088 * u, .27 * u, .05 * u, 1, .92, 0, PI$10 / 2 - b, -.84);
			}
			x = X;
			y = Y;
			z = Z;
		}
		daisy(f, x, y, z, .135 * ease((u - .61) * 3), 2);
	}
	sparks(f, t, 1.72, 3.1, 56);
}
function meadow(f, t) {
	f.gem(0, .022, 0, 2.29, .047, 2.29, 0, .91, 0, 0, 0, "orb");
	for (let i = 0; i < 11; i++) {
		const d = .57 * (i % 4);
		f.fog(d * cos$11(i * 7), .12, d * sin$11(i * 7), .95, .36, .83, 1, .18, 1);
	}
	const n = f.count(217);
	for (let i = 0; i < n; i++) {
		const r = 2.26 * (i / n) ** .5, a = 2.4 * i, x = r * cos$11(a), z = r * sin$11(a);
		const h = .31 + .44 * f.rand(i), wind = .29 * sin$11(t * 13 + x * 2.07 + z) + .061 * f.wx;
		const sway = .21 * sin$11(t * 8 + i) + .1 * f.wz;
		f.gem(x + .27 * wind * h, .41 * h, z, .14, h * .69, .115, i % 4 ? 1 : 0, .97, sway, a, wind, "cone");
		if (i % 11 === 0) {
			const X = x - wind * h * .58, Z = z + sway * h * .37;
			f.line(x, .03, z, X, h, Z, .012, 0);
			daisy(f, X, h, Z, .054, 3);
		}
	}
}
function restore(f, t) {
	seal$1(f, t, 1.29);
	f.fog(0, 1.41, 0, 1.23, 1.85, 1.23, 1, .43);
	for (let i = 0; i < 2; i++) {
		const a = i * PI$10 + t * 6;
		let x = 0, y = .15, z = 0;
		for (let j = 1; j <= 86; j++) {
			const p = j / 86, b = a + p * 9, r = .36 + .84 * sin$11(p * PI$10);
			const X = r * cos$11(b), Y = .15 + p * 3.1, Z = r * sin$11(b);
			f.line(x, y, z, X, Y, Z, .012 + .019 * sin$11(PI$10 * p), i + 1, .89);
			if (j % 8 === 0) f.fog(X, Y, Z, .21, .24, .21, 1, .55);
			x = X;
			y = Y;
			z = Z;
		}
	}
	const n = f.count(26);
	for (let i = 0; i < n; i++) {
		const p = (t * 1.29 + f.rand(i)) % 1, b = 7 * p + i, r = 1.1 + .51 * f.rand(i + 39);
		f.gem(r * cos$11(b), .19 + p * 3.2, r * sin$11(b), .069, .17, .023, i % 2 + 1, sin$11(p * PI$10), b, t * 4 + b, .7);
	}
	sparks(f, t, 1.6, 3.52, 51);
}
function revive(f, t) {
	const u = ease((t - .05) * 2.1), y = .11 + .98 * u;
	f.fog(0, y, 0, 1.17, .54 + 1.23 * u, 1.17, 1, .71);
	wave(f, t * 1.6 % 1, .08, 1.84);
	for (let j = 0; j < 3; j++) {
		const opening = ease(t * 2.9 - j * .32);
		for (let i = 0; i < 11; i++) {
			const a = i * tau$1 / 11 + j + t * .6, d = .21 + opening * (.51 - .15 * j);
			const tilt = .18 + opening * (1.12 - .33 * j);
			const x = d * cos$11(a), z = d * sin$11(a), h = .13 + cos$11(tilt) * u * 1.32;
			f.gem(x, h, z, .16, u + .09, .44, j % 2 + 1, .89, 0, -a, -tilt);
			f.fog(x, h, z, .22, u + .2, .42, 1, .49, 0, 0, -a, -tilt);
		}
	}
	sparks(f, t, .71, 3.3 * u, 102);
}
function rose(f, x, y, z, size, t) {
	const growth = ease(t * 2.35);
	f.fog(x, y, z, size, size, size * .8, 1, .57, 2);
	for (let i = 0; i < 30; i++) {
		const a = i * 2.4 + t * .38, p = i / 30, k = size * (.18 + .82 * growth), r = k * p * .84;
		const width = k * (.15 + .38 * p);
		const X = x + r * cos$11(a), Y = y + r * sin$11(a), Z = z + (.4 - .42 * p) * k;
		const color = i % 4 === 0 ? "#ab183d" : i % 3 === 0 ? "#ed375c" : "#d11a48";
		f.gem(X, Y, Z, k * .27, width, k * .17, color, .98, .18, -.21, a + .31, "orb");
		f.ring(X, Y, Z + .11 * k, k * .248, .009, 2, .72, -PI$10 / 2, 0, 0, a - .95, 2.01);
	}
	for (let i = 0; i < 6; i++) {
		const a = tau$1 * i / 6 + t * .67;
		f.gem(x + .72 * size * cos$11(a), y + .72 * size * sin$11(a), z - .26, .22 * size, .84 * size, .13 * size, "#1a885e", .98, .2, 0, a - 1.6);
	}
}
function roses(f, t) {
	for (let i = 0; i < 3; i++) {
		const x = (i - 1) * 1.27, h = i === 1 ? 2.16 : .98 + .21 * i, z = i === 1 ? 0 : .46;
		const y = h * (.26 + .74 * ease(t * 2.5)) + .07 * sin$11(8 * t + i);
		f.line(0, .07, 0, x, y, z - .19, .041, "#217553");
		f.fog(x, .61 * y, z, .46, .88 * y, .57, 1, .36, 2);
		rose(f, x, y, z, i === 1 ? 1.14 : .52, t - .054 * i);
	}
	sparks(f, t, 2.2, 3.67, 108, "#ffda83");
}
function pyre(f, t) {
	seal$1(f, t * 3, 1.96);
	const flare = .56 + .72 * sin$11(t * PI$10) ** 6;
	for (let i = 0; i < 24; i++) {
		const a = i * tau$1 / 24 - 3 * t;
		f.ring(0, .29, 0, 1.74, .026, f.hue(i / 24), .95, 0, 0, 0, a, tau$1 / 24);
		f.ring(0, .51, 0, 1.63, .012, f.hue(i / 24), .86, 0, 0, 0, -a, tau$1 / 24);
	}
	for (let i = 0; i < 25; i++) {
		const a = i * 2.4 + t * 3, p = (t * 2.8 + f.rand(i)) % 1;
		const r = 1.36 * (i / 25) ** .5, h = (.77 + 1.04 * sin$11(PI$10 * p)) * flare;
		const x = r * cos$11(a), z = r * sin$11(a), c = f.hue((i / 25 + t) % 1);
		f.fog(x, .43 * h, z, .46, h, .41, c, .76, 2, .27 * sin$11(a), 0, -.27 * cos$11(a));
		f.fog(x, .21 * h, z, .17, h * .6, .19, 2, .51, 2);
	}
	const n = f.count(54);
	for (let i = 0; i < n; i++) {
		const p = (t * 1.6 + f.rand(i)) % 1, a = i * 2.4 + t * 3;
		const r = .71 + .84 * f.rand(i + 19), x = r * cos$11(a), z = r * sin$11(a), y = .26 + 3.36 * p;
		const w = sin$11(p * PI$10) * .121, c = f.hue(i / n);
		f.gem(x, y, z, .023, w * 1.34, .023, 3, .94);
		f.gem(x, y, z, w, .024, .024, c, .98, 0, t * 3 + i);
	}
}
//#endregion
//#region src/packs/atlas/fieldsVoid.js
const { cos: cos$10, sin: sin$10, PI: PI$9, max: max$6, min: min$2 } = Math;
function core(f, y, r, c) {
	f.gem(0, y, 0, .92 * r, .92 * r, .92 * r, 4, 1, 0, 0, 0, "orb");
	f.fog(0, y, 0, 1.13 * r, 1.13 * r, 1.13 * r, c, .27, 3);
	f.ring(0, y, .09, r, .03, 2, .81, PI$9 / 2);
}
function disk(f, t, y, r, spectral) {
	const tilt = spectral ? .57 : f.variant ? .85 * f.rand(49) - .42 : .06;
	for (let i = 0; i < 13; i++) {
		let x = 0, h = 0, z = 0;
		for (let j = 0; j <= 81; j++) {
			const p = j / 81, a = t * 7 + i * 2.4 + p * 7, radius = r * (1.09 + (1 - p) * 2.09);
			const u = radius * cos$10(a), v = radius * sin$10(a);
			const lift = (i % 2 ? 1 : -1) * r * max$6(0, -sin$10(a)) ** 4;
			const X = u * cos$10(tilt) - lift * sin$10(tilt), Y = y + lift * cos$10(tilt) + u * sin$10(tilt) + .062 * sin$10(3 * a + i), Z = v * .78;
			const c = spectral ? f.hue(p + t + i * .08) : i % 3 ? 1 : 2;
			if (j > 0) f.line(x, h, z, X, Y, Z, .009 + .019 * p, c, .31 + .57 * p);
			if (j % 17 === 0) f.fog(X, Y, Z, .31, .16, .29, c, .36);
			x = X;
			h = Y;
			z = Z;
		}
	}
}
function lens(f, t) {
	const r = (f.variant ? .51 + .32 * f.rand(12) : .68) + .04 * sin$10(t * 12);
	core(f, 1.55, r, 2);
	disk(f, t, 1.55, r, false);
	f.fog(0, 1.55, 0, 2.52, .15, 1.97, 1, .25);
}
function quasar(f, t) {
	const p = sat$1((t - .73) / .27), y = 1.79, r = .67 * (1 - .82 * ease(p * 1.72));
	core(f, y, r, 1);
	disk(f, t, y, r, true);
	for (let j = -1; j <= 1; j += 2) for (let i = 0; i < 16; i++) {
		const h = (.3 + 1.54 * i / 16) * j, w = .16 + i * .011;
		f.fog(-.54 * h, y + .84 * h, 0, w, .39, w, f.hue(t + i * .06), .61 * (1 - p), 2, 0, 0, .57);
	}
	const n = f.count(134);
	for (let i = 0; i < n; i++) {
		const u = (f.rand(i) + 1.85 * min$2(t, .73)) % 1, a = i * 2.4 + 4 * u;
		const d = (2.51 - 2.12 * u) * (1 - p) + 2.71 * p;
		const h = (f.rand(i + 300) - .5) * d;
		const x = d * cos$10(a), z = d * sin$10(a), c = f.hue(i / n);
		f.gem(x, y + h, z, .028, .087, .033, c, 1 - p * .71, a, t * 7, i);
		if (p > 0) {
			const heat = sin$10(PI$9 * p);
			f.line(x, y + h, z, x * 1.18, y + 1.18 * h, z * 1.18, .014, c, heat);
			if (i < 83) f.fog(x, y + h, z, .176, .179, .176, c, .63 * heat);
		}
	}
}
function arcs(f, t, y, width, height, k, count = 9) {
	for (let i = 0; i < count; i++) {
		const a = 2.4 * i;
		let x = 0, h = y, z = 0;
		for (let j = 1; j <= 12; j++) {
			const p = j / 12, idx = 300 * i + j + Math.floor(t * 28) * 12;
			const X = width * p * cos$10(a) + .38 * (f.rand(idx) - .5);
			const Y = y + (height - y) * p + .61 * (f.rand(idx + 4) - .5);
			const Z = width * p * sin$10(a) + .38 * (f.rand(idx + 8) - .5);
			f.line(x, h, z, X, Y, Z, .027, 1, k);
			if (j % 4 === 0) f.line(x, h, z, X + .22 * cos$10(a + 2), Y - .39, Z + .22 * sin$10(a + 2), .013, 2, k);
			x = X;
			h = Y;
			z = Z;
		}
	}
}
function chains(f, t) {
	const p = sat$1((t - .64) / .36), r = .95 - .81 * ease((t - .45) * 5);
	seal$1(f, t, 1.96);
	seal$1(f, -t, 1.89, 3.24);
	core(f, 1.61, r, 1);
	f.fog(0, 1.61, 0, r + .76, 1.73, r + .73, 0, .76, 1);
	for (let i = 0; i < 6; i++) {
		const a = i * tau$1 / 6 + t * .43;
		for (let j = 0; j < 21; j++) {
			const u = 1 - (j + t * 14 % 2) / 21, d = 1.76 * u + p * 1.1;
			const x = d * cos$10(a), z = d * sin$10(a), y = 1.64 + (i % 2 ? 1 : -1) * 1.57 * u;
			const k = (1 - p) * sat$1(u * 5);
			let X = 0, Y = 0, Z = 0;
			for (let m = 0; m <= 6; m++) {
				const s = tau$1 * m / 6, radial = .103 * cos$10(s), side = .068 * sin$10(s);
				const U = x + cos$10(a) * radial - sin$10(a) * side * (j % 2);
				const H = y + (i % 2 ? 1 : -1) * (radial + side * (1 - j % 2));
				const V = z + sin$10(a) * radial + cos$10(a) * side * (j % 2);
				if (m) f.line(X, Y, Z, U, H, V, .012, j % 2 ? 1 : "#b73480", k);
				X = U;
				Y = H;
				Z = V;
			}
		}
	}
	if (p > 0) {
		arcs(f, t, 1.62, 2.36, .41, 1 - p);
		wave(f, p, .14, 2.21);
	}
}
function gravity(f, t, _study, lod = 2, orbit) {
	const p = sat$1((t - .62) / .38);
	const y = 2.36 - 1.86 * ease((t - .42) / .2), r = (.36 + .66 * ease(t * 3)) * (1 - p * .92);
	core(f, y, r, 1);
	f.fog(0, y, 0, r * 1.69, r * 1.59, r * 1.69, 1, .45, 1);
	arcs(f, t, y, 1.65 + p, .05, 1 - p, 3 + lod * 3);
	orbit?.(f, t, y, r, lod);
	for (let i = 0; i < 16 + lod * 24; i++) {
		const u = (f.rand(i) + 1.53 * min$2(t, .62)) % 1, a = 7 * u + i;
		const d = 2.3 - 1.92 * u + 1.01 * p, h = y * u + sin$10(PI$9 * p) * f.rand(i + 65) * 1.93;
		const w = .063 + .093 * f.rand(i + 120);
		f.gem(d * cos$10(a), h, d * sin$10(a), w, w * .74, w * .86, 0, 1 - p, a + t * 6, i, 2 * t, "rock");
	}
	if (p > 0) {
		cracks$1(f, t, ease(p * 4) * 2.31);
		wave(f, p, .18, 2.21);
		if (p > .2) wave(f, (p - .2) * 1.25, .42, 1.86);
	}
}
//#endregion
//#region src/packs/atlas/fieldsSurfaces.js
const { sin: sin$9, cos: cos$9, PI: PI$8 } = Math;
function cutPrism(mesh) {
	const vertices = [];
	function rim(side, r, z) {
		const a = PI$8 * (side / 3 + .5);
		return [
			r * cos$9(a),
			r * sin$9(a),
			z
		];
	}
	const bevels = [
		[.59, -.84],
		[.93, -.33],
		[1, -.18],
		[1, .18],
		[.91, .37],
		[.76, .86],
		[.71, .9]
	];
	for (let i = 0; i < 6; i++) {
		for (let j = 1; j < bevels.length; j++) {
			const lo = bevels[j - 1], hi = bevels[j];
			const a = rim(i, ...lo), b = rim(i + 1, ...lo), c = rim(i + 1, ...hi), d = rim(i, ...hi);
			vertices.push(...a, ...b, ...c, ...c, ...d, ...a);
		}
		vertices.push(...rim(i, .71, .9), ...rim(i + 1, .71, .9), 0, 0, 1.08);
		vertices.push(...rim(i + 1, .59, -.84), ...rim(i, .59, -.84), 0, 0, -1.04);
	}
	surface(mesh, vertices);
}
function surface(mesh, vertices) {
	const geo = mesh.geometry;
	geo.setIndex(null);
	geo.deleteAttribute("normal");
	geo.deleteAttribute("uv");
	geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
	geo.computeVertexNormals();
}
function grasses(mesh) {
	const vertices = [];
	function edge(a, k, side) {
		const height = 1.3 + .67 * sin$9(a * 8);
		const lateral = side * .51 * (1 - k);
		const bend = .26 + 1.33 * k * k;
		return [
			bend * cos$9(a) - lateral * sin$9(a),
			k * height - 1 - .11 * lateral * lateral,
			bend * sin$9(a) + lateral * cos$9(a)
		];
	}
	for (let i = 0; i < 8; i++) {
		const a = 2.4 * i;
		for (let j = 0; j < 4; j++) {
			const lo = j / 4, hi = (j + 1) / 4;
			const u = edge(a, lo, -1), v = edge(a, lo, 1), x = edge(a, hi, -1), y = edge(a, hi, 1);
			vertices.push(...u, ...v, ...x, ...v, ...y, ...x);
		}
	}
	surface(mesh, vertices);
	mesh.material.side = T.DoubleSide;
	mesh.material.forceSinglePass = true;
}
function iceShard(mesh) {
	const vertices = [];
	for (let i = 0; i < 6; i++) {
		const a = i * PI$8 / 3, b = (i + 1) * PI$8 / 3;
		const U = [
			cos$9(a),
			-.66,
			sin$9(a)
		], V = [
			cos$9(b),
			-.66,
			sin$9(b)
		];
		const X = [
			.77 * cos$9(a),
			.52 + .16 * cos$9(a),
			.77 * sin$9(a)
		];
		const Y = [
			.77 * cos$9(b),
			.52 + .16 * cos$9(b),
			.77 * sin$9(b)
		];
		vertices.push(...U, ...X, ...V, ...X, ...Y, ...V, ...X, .13, 1, -.28, ...Y, ...U, ...V, 0, -1, 0);
	}
	surface(mesh, vertices);
}
const vertex = `
  varying vec2 floorUV;
  uniform float t;
  uniform vec3 field;
  uniform float power,morph,gravity,eddy;
  uniform vec2 breeze;
  void main(){
    vec3 p=position;
    floorUV=p.xz;
    p.y=.07+.018*p.y;
    float angle=morph*(.51+.27*t)*p.y/(1.+.17*p.y);
    float c=cos(angle),s=sin(angle);
    p.xz=(1.-.23*morph)*mat2(c,-s,s,c)*p.xz;
    p.y*=1.+.38*morph;
    vec3 d=p-field;
    float response=1.-exp(-4.*t);
    p+=d*power*.43*response/(1.+.5*dot(d,d));
    float fall=gravity*1.65*t*t;
    p.y-=fall>0.?p.y*fall/(fall+.22+max(0.,p.y)):fall;
    float wind=.62+.16*p.y+eddy*sin(p.y*1.35-t*7.);
    p.xz+=breeze*.044*.24*response*wind;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`;
const fragment = `
  varying vec2 floorUV;
  uniform float t;
  uniform vec3 hot,edgeColor;
  void main(){
    vec2 p=floorUV;
    float progress=min(1.,t/.94);
    #ifdef LANE
      float border=min(2.32-abs(p.x),1.-abs(p.y));
      float dist=p.x+2.32;
      float radius=4.64;
    #else
      #ifdef FAN
        p.y-=1.52;
        float radius=3.54;
        float border=min(radius-length(p),-p.y*sin(.76)-abs(p.x)*cos(.76));
      #else
        float radius=2.1;
        float border=radius-length(p);
      #endif
      float dist=length(p);
    #endif
    float front=dist-radius*progress;
    float wave=1.-smoothstep(-.018,.02,front);
    float line=exp(-19.*abs(front));
    float glow=exp(-13.*abs(border));
    float grain=fbm(3.9*p+vec2(.23,-.52)*t);
    float flicker=sin(10.*dist-13.*t+2.*grain);
    float pulse=smoothstep(.86,.95,t);
    float density=.17+.37*wave+.08*grain+.06*wave*flicker+.35*glow+.23*line;
    vec3 dye=hot*(.68+.46*grain+.12*flicker+.36*wave);
    dye=mix(dye,edgeColor,.62*line+glow*(.21+.53*pulse));
    float alpha=smoothstep(-.009,.006,border)*density;
    gl_FragColor=vec4(dye,alpha*smoothstep(0.,.06,t)*(1.-smoothstep(.94,1.,t)));
  }
`;
function installFields(group, r, study) {
	if (study.paint === "meadow") grasses(group.getObjectByName("cone"));
	if (study.paint === "glacier" || study.paint === "march") iceShard(group.getObjectByName("crystal"));
	if (study.paint === "rampart" || study.paint === "parry") cutPrism(group.getObjectByName("crystal"));
	if (study.type !== "ground-mark") return null;
	const uniforms = {
		t: { value: 0 },
		hot: { value: new T.Color(r.colors[1]) },
		edgeColor: { value: new T.Color(r.colors[2]) },
		field: { value: new T.Vector3(r.atlasX ?? 0, r.atlasY ?? 1.5, r.atlasZ ?? 0) },
		power: { value: r.atlasForce ?? 0 },
		morph: { value: (r.atlasMorph ?? 1) - 1 },
		gravity: { value: r.atlasGravity ?? 0 },
		breeze: { value: new T.Vector2() },
		eddy: { value: (r.turbulence ?? 1) * .11 }
	};
	const defines = study.paint === "lane" ? { LANE: 1 } : study.paint === "sector" ? { FAN: 1 } : {};
	const material = fxMaterial({
		vertex,
		fragment,
		uniforms,
		defines,
		transparent: true,
		depthWrite: false,
		fragmentChunks: [
			"hash21_a",
			"noise2d",
			"fbm3"
		]
	});
	const base = new T.Mesh(new T.BoxGeometry(4.96, 2, 4.32, 32, 1, 32), material);
	base.name = "Warning footprint";
	base.renderOrder = 1;
	group.add(base);
	return (t, wx = 0, wz = 0) => {
		base.visible = t > 0 && t < 1;
		uniforms.t.value = t;
		uniforms.breeze.value.set(wx, wz);
	};
}
//#endregion
//#region src/packs/atlas/fields.js
const { sin: sin$8, cos: cos$8, PI: PI$7, abs, max: max$5 } = Math;
function polar(f, t, span, z, r) {
	const u = sat$1(t / .94), start = -PI$7 / 2 - span / 2;
	f.ring(0, .068, z, r, .026, 1, 1, 0, 0, 0, start, span);
	f.ring(0, .079, z, r * u, .027, 2, .97, 0, 0, 0, start, span);
	const closed = span === tau$1, n = closed ? 36 : 20;
	for (let i = 0; i < (closed ? n : n + 1); i++) {
		const a = start + i * span / n, x = r * cos$8(a), v = r * sin$8(a);
		if (!closed && (i === 0 || i === n)) f.line(0, .068, z, x, .068, z + v, .026, 1);
		const h = .14 + .51 * u ** 4;
		const pulse = .55 + .45 * sin$8(i * 7 + 18 * t);
		f.line(x, .05, z + v, x, h + .19 * pulse, z + v, .009, 1, .61);
		f.fog(x * u, .11, z + v * u, .24, .47 + .51 * u * pulse, .24, 1, .31);
		f.fog(x, .12, z + v, .24, h + .17, .24, 1, .34);
		const lift = (f.rand(i) + t * 1.6) % 1;
		f.line(x * u, lift * .84, z + v * u, x * u, lift * .84 + .059, z + v * u, .012, 2, (1 - lift) * u);
	}
}
function circle(f, t) {
	polar(f, t, tau$1, 0, 2.1);
	f.fog(0, .13, 0, 2.01 * t, .52, 2.01 * t, 1, .49);
}
function sector(f, t) {
	polar(f, t, 1.52, 1.52, 3.54);
}
function lane(f, t) {
	const p = sat$1(t / .94), x = 4.64 * (p - .5);
	for (let j = -1; j <= 1; j += 2) {
		f.line(-2.32, .05, j, 2.32, .05, j, .028, 1);
		f.line(j * 2.32, .05, -1, j * 2.32, .05, 1, .028, 1);
	}
	for (let i = 0; i <= 26; i++) {
		const u = i / 26, d = 4.64 * (u - .5), q = max$5(0, 1 - 7 * abs(p - u));
		for (let j = -1; j <= 1; j += 2) {
			f.line(d, .04, j, d, .14 + q * .37, j, .009, 1);
			f.fog(d, .11, j, .25, .32 + .44 * q, .27, 1, .29);
		}
		const rise = (f.rand(i) + t * 1.42) % 1, z = 2 * u - 1;
		f.line(x, rise * .89, z, x, rise * .89 + .12, z, .011, 2, 1 - rise);
		f.fog(x, .12, z, .19, .32 + .65 * f.rand(i), .18, 1, .28);
	}
	f.line(x, .13, -1, x, .13, 1, .028, 2);
	f.fog(x, .22, 0, .42, .71, 1.64, 1, .89);
	f.fog((x - 2.32) / 2, .05, 0, 2.32 * p, .43, 1.26, 1, .63);
}
const painters$3 = {
	wellspring,
	embers: embers$1,
	compass,
	vault,
	matrix,
	bind,
	briar,
	dunes,
	venom,
	rampart,
	parry,
	door,
	revive,
	meadow,
	lens,
	chains,
	circle,
	sector,
	lane,
	relic,
	restore,
	mantle,
	wake,
	buckler,
	glacier,
	march,
	gravity,
	quasar,
	roses,
	pyre
};
//#endregion
//#region src/packs/atlas/air.js
const { sin: sin$7, cos: cos$7, PI: PI$6, pow, sqrt: sqrt$3, min: min$1, max: max$4 } = Math;
const TAU = 2 * PI$6;
function funnel(f, t, s) {
	const reach = min$1(1, .16 + 4 * t, .3 + 5 * (1 - t));
	const width = s.storm ? 1.32 : s.sand ? 1.18 : .94;
	const twist = TAU * (s.runes ? 1.1 : 1.55);
	const speed = t * (s.sand ? 10 : 17);
	const lean = sin$7(5 * t) * .35 + f.wx * .11;
	for (let i = 0; i < 18; i++) {
		const a = TAU * i / 18 + t * 2, d = .7 + f.rand(i) * .78;
		f.fog(cos$7(a) * d, .16, sin$7(a) * d, .74, .19 + .21 * f.rand(i + 12), .6, s.burn ? 0 : 1, .32, 1);
	}
	for (let j = 0; j < 3; j++) {
		let px, py, pz;
		for (let i = 0; i <= 64; i++) {
			const u = i / 64, h = reach * u, a = speed + j * TAU / 3 - twist * u;
			const d = (.14 + pow(h, 1.35) * 1.12 + .05 * sin$7(17 * h + speed)) * width;
			const x = d * cos$7(a) + lean * h, y = .09 + 3.45 * h, z = d * sin$7(a);
			const w = (.2 + .22 * h) * sin$7(PI$6 * u) ** .38;
			if (i % 2 === 1) f.fog(x, y, z, w, w * (s.burn ? 2.45 : 1.45), w, s.burn && j === 0 ? 2 : 1, s.burn ? .66 : .43, s.burn ? 2 : 1, cos$7(a) * .58, 0, -sin$7(a) * .56);
			if (i) f.line(px, py, pz, x, y, z, w * (s.sand ? .042 : .1), j === 1 ? 2 : 1, s.sand ? .34 : .73);
			px = x;
			py = y;
			pz = z;
		}
	}
	for (let i = 0; i < 62; i++) {
		const u = (f.rand(i + 60) + t * .78) % 1, h = reach * u, a = speed * 1.4 - twist * 1.7 * u + i * 2.4;
		const radius = width * (.15 + .93 * h ** 1.4), w = (.21 + .34 * h) * sin$7(PI$6 * u) ** .38;
		const x = radius * cos$7(a) + lean * h, z = radius * sin$7(a);
		f.fog(x, h * 3.51, z, w, w * (s.burn ? 2.45 : 1.55), w, s.burn ? i % 6 ? 1 : 0 : i % 3 ? 1 : 2, s.sand ? .67 : s.burn ? .59 : .31, s.burn ? 2 : 1, cos$7(a) * .67, 0, -sin$7(a) * .67);
	}
	if (s.runes) for (let k = 0; k < 4; k++) {
		const h = (k + t * 3) % 4 / 4, r = .42 + h * 1.14, y = 3.45 * h * reach + .12;
		f.ring(lean * h, y, 0, r, .024, 2, .75, .13, 0, 0, speed + h, 5.3);
		for (let i = 0; i < 7; i++) {
			const a = i * TAU / 7 + speed / 2;
			f.gem(lean * h + cos$7(a) * r, y - .13 * r * sin$7(a), sin$7(a) * r, .074, .13, .06, 2, .95, 0, -a, t);
		}
	}
	const count = f.count(s.sand ? 160 : 79);
	for (let i = 0; i < count; i++) {
		const h = (f.rand(i + 840) + t * (.74 + f.rand(i + 402))) % 1;
		const a = f.rand(i + 80) * TAU + speed - h * 5;
		const d = (.24 + h * f.rand(i + 510) * 1.57) * width;
		const x = cos$7(a) * d + lean * h, y = .15 + 3.6 * h * reach, z = sin$7(a) * d;
		const w = (.012 + .033 * f.rand(i + 201)) * sin$7(h * PI$6);
		if (s.burn) f.line(x, y, z, x - w * sin$7(a), y + 3 * w, z + w * cos$7(a), w * .34, 2);
		else f.gem(x, y, z, w, s.leaves ? 3 * w : w, s.leaves ? w * .26 : w, i % 3 ? 1 : 2, .93, a, 4 * h, a + h * 9);
	}
	if (s.storm) storm(f, t);
}
function storm(f, t) {
	f.ring(0, .15, 0, .4 + t * 3 % 1 * 2.1, .033, 2, 1 - t * 3 % 1);
	const seed = Math.floor(t * 33) * 90;
	for (let k = 0; k < 3; k++) {
		let x = 0, y = 3.7, z = 0;
		for (let j = 0; j <= 23; j++) {
			const u = j / 23, a = TAU * k / 3 + t * 12 - u * 5, d = 1.56 - .7 * sin$7(PI$6 * u) + .5 * f.rand(seed + 26 * k + j);
			const X = cos$7(a) * d, Y = 3.66 * (1 - u), Z = sin$7(a) * d;
			if (j) f.line(x, y, z, X, Y, Z, .02, "#51bfff", .98);
			x = X;
			y = Y;
			z = Z;
		}
	}
}
function plume(f, t, s) {
	const n = s.steam ? 55 : 82;
	for (let i = 0; i < n; i++) {
		const u = (i / n + t * (s.steam ? 2.32 : .93)) % 1;
		const d = (.08 + .46 * u) * f.rand(i) * (.65 + .35 * sin$7(t * 4 + i));
		const y = .08 + 3.5 * u, a = i * 2.4 + t * 3;
		const w = s.steam ? .095 + u ** 3 * .92 : .18 + u * .88;
		f.fog(cos$7(a) * d * 1.58 + u * u * f.wx * .24, y, sin$7(a) * d * 1.58 + u * u * f.wz * .24, w, w * 1.28, w, s.steam ? 2 : i % 3 ? 1 : 0, (1 - u ** 2) * .52, 1, cos$7(a) * .3);
	}
	if (s.steam) for (let i = 0; i < f.count(45); i++) {
		const u = (t * 2 + f.rand(i)) % 1, a = i * 2.4;
		f.line(u * .4 * cos$7(a), u * 2, u * .4 * sin$7(a), u * .4 * cos$7(a), u * 2 + .11, u * .4 * sin$7(a), .008, 2, 1 - u);
	}
}
function bank(f, t) {
	for (let i = 0; i < 62; i++) {
		const a = i * 2.4 + t * .6, d = sqrt$3(f.rand(i)) * 2.4;
		const x = cos$7(a) * d + .47 * sin$7(i + t * 5), z = sin$7(a) * d;
		f.fog(x + f.wx * (t - .5) * .24, .12 + .23 * f.rand(i + 60), z + f.wz * t * .18, .66 + f.rand(i + 160) * .6, .18 + f.rand(i + 90) * .27, .56, i % 4 ? 1 : 2, .33, 1, 0, a);
	}
}
function puff(f, t) {
	const size = 1 - (1 - t) ** 5;
	for (let i = 0; i < 36; i++) {
		const a = i * 2.4, d = f.rand(i) * size * (1 + t), w = .1 + size * .74;
		f.fog(d * cos$7(a) + f.wx * t * t * .26, .38 + size * f.rand(96 + i) * 1.34 + .87 * t, d * sin$7(a) + f.wz * t * t * .26, w, w, w, i % 3 ? 1 : 2, .69 * (1 - t) ** 1.4, 1, a);
	}
}
function loom(f, t) {
	const strands = f.variant ? 2 + Math.floor(4 * f.rand(37)) : 3;
	const open = sin$7(PI$6 * t), r = .42 + open * 1.13;
	f.fog(0, 1.7, 0, r * .59, r * .59, r * .59, 2, .68, 3);
	f.gem(0, 1.7, 0, .39, r * .8, .39, 1, .95, 0, t * 8, .16);
	for (let j = 0; j < strands; j++) {
		let px, py, pz;
		for (let i = 0; i <= 72; i++) {
			const u = i / 72, a = u * TAU + (j % 2 ? -1 : 1) * t * 5 + TAU * j / strands;
			const d = r * (1 + .25 * sin$7(3 * a + 5 * t + j));
			const x = d * cos$7(a), y = 1.7 + 1.23 * sin$7(2 * a + t * 7 + j) * open, z = d * sin$7(a);
			const col = f.hue(u + t + j / strands);
			if (i) f.line(px, py, pz, x, y, z, .022, col);
			if (i % 3 === 0) f.fog(x, y, z, .24, .46, .24, col, .43, 0, 0, a, .4);
			if (i % 6 === 0) f.gem(x, y + t ** 5, z, .06, .12, .06, 2, 1, a, 0, t * 7);
			px = x;
			py = y;
			pz = z;
		}
	}
}
const painters$2 = {
	funnel,
	plume,
	bank,
	puff,
	loom
};
//#endregion
//#region src/packs/atlas/impactsKit.js
const { PI: PI$5, min, max: max$3, sin: sin$6, cos: cos$6, sqrt: sqrt$2, floor } = Math;
const tau = PI$5 * 2;
const turn = 2.39996323;
const sat = (x) => min(1, max$3(0, x));
const rise = (x) => 1 - (1 - sat(x)) ** 3;
const life = (x) => sat(8 * x) * sat(2 - 2 * x);
const remap = (t, start) => sat((t - start) / (1 - start));
function fork(f, t, x, y, z, X, Y, Z, color = 2, width = .021, alpha = 1, seed = 0) {
	let a = x, b = y, c = z;
	const k = seed * 47 + floor(t * 19) * 137;
	const dx = X - x, dy = Y - y, dz = Z - z, len = sqrt$2(dx * dx + dy * dy + dz * dz);
	const bend = min(.58, .14 + .14 * len), jag = min(.27, .076 * len);
	for (let i = 1; i <= 12; i++) {
		const u = i / 12, j = bend * sin$6(PI$5 * u);
		const p = x + dx * u + j * (f.rand(k + i) - .5);
		const q = y + dy * u + j * (f.rand(k + i + 20) - .5);
		const r = z + dz * u + j * (f.rand(k + i + 40) - .5);
		const w = width * (1 - .61 * u), gain = alpha * (.74 + .26 * f.rand(k + i + 87));
		f.line(a, b, c, p, q, r, w * 2.35, 1, gain * .32);
		const m = (a + p) * .5 + jag * (f.rand(k + i + 112) - .5);
		const n = (b + q) * .5 + jag * (f.rand(k + i + 144) - .5);
		const o = (c + r) * .5 + jag * (f.rand(k + i + 199) - .5);
		f.line(a, b, c, m, n, o, w, color, gain);
		f.line(m, n, o, p, q, r, w, 2, gain);
		if (i === 3 || i === 6 || i === 9) {
			const sx = (f.rand(k + i + 77) - .5) * len * .6, sz = (f.rand(k + i + 90) - .5) * len * .6;
			const sy = (f.rand(k + i + 33) - .58) * len * .58;
			let tx = m, ty = n, tz = o;
			for (let j = 1; j <= 6; j++) {
				const s = j / 6, wiggle = jag * .68;
				const ex = m + sx * s + wiggle * (f.rand(k + i * j) - .5);
				const ey = n + sy * s + wiggle * (f.rand(k + 33 + i * j) - .5);
				const ez = o + sz * s + wiggle * (f.rand(k + 44 + i * j) - .5);
				f.line(tx, ty, tz, ex, ey, ez, w * (.58 - .39 * s), j % 3 ? color : 2, gain);
				tx = ex;
				ty = ey;
				tz = ez;
			}
		}
		a = p;
		b = q;
		c = r;
	}
}
function debris(f, u, n = 42, x = 0, y = 0, z = 0, size = 1, shape = "rock", color = 0) {
	if (u <= 0 || u >= 1) return;
	const count = f.count(n);
	for (let i = 0; i < count; i++) {
		const a = turn * i, d = (.5 + 2.25 * f.rand(i)) * size * u;
		const h = y + size * u * (3 + 7 * f.rand(i + 150) - 9 * u);
		if (h < 0) continue;
		const w = (.025 + .115 * f.rand(i + 300)) * size;
		const X = x + d * cos$6(a), Z = z + d * sin$6(a);
		if (i % 3) f.line(X, h, Z, X - .18 * cos$6(a) * size, h + .15 * (4 * u - 1) * size, Z - .18 * sin$6(a) * size, w * .11, 2, life(u));
		else f.gem(X, h, Z, w, w * (shape === "rock" ? 1 : 2.6), w, color, life(u), a, u * 11, a + u * 5, shape);
	}
}
function ripple(f, u, size = 2.8, x = 0, z = 0, color = 2) {
	if (u <= 0 || u >= 1) return;
	const r = size * rise(u), alpha = life(u);
	for (let i = 0; i < 6; i++) f.ring(x, .075 + .065 * sin$6(u * 6 + i), z, r * (.78 + .04 * i), .007 + .003 * i, i % 2 ? 1 : color, .7 * alpha, .026 * sin$6(i), i * turn, .022 * cos$6(i), i + u * 3, .78 + .72 * sin$6(i) ** 2);
	f.ring(x, .075, z, r, .026, color, alpha);
	f.ring(x, .11, z, r * .93, .009, color, .7 * alpha);
	f.fog(x, .08, z, r, .19, r, 1, .29 * alpha, 3);
}
function cracks(f, u, n = 9, x = 0, z = 0, size = 1) {
	if (u <= 0) return;
	for (let i = 0; i < n; i++) {
		const a = turn * i, r = size * (1 + 1.6 * f.rand(i));
		let X = x, Z = z;
		for (let j = 1; j <= 6; j++) {
			const d = r * j / 6;
			if (d > r * rise(2 * u)) break;
			const b = a + .35 * (f.rand(i * 6 + j) - .5);
			const p = x + d * cos$6(b), q = z + d * sin$6(b);
			f.line(X, .037, Z, p, .037, q, (7 - j) * .007, j === 1 ? 2 : 1, 1 - u * u);
			if (j % 2) {
				const branch = b + (i % 2 ? .62 : -.62);
				f.line(p, .039, q, p + .31 * r * cos$6(branch), .039, q + .31 * r * sin$6(branch), .011, 1, 1 - u);
			}
			X = p;
			Z = q;
		}
	}
}
function cloud(f, u, y = .35, size = 1, color = 0) {
	for (let i = 0; i < 16; i++) {
		const a = i * turn, d = size * (.35 + rise(u) * 1.8) * (.65 + .45 * f.rand(i));
		const r = (.24 + u * .44) * size;
		f.fog(d * cos$6(a) + f.wx * u * .11, y + u * (.12 + f.rand(i + 50) * .5), d * sin$6(a) + f.wz * u * .11, r, r * .86, r, color, .84 * (1 - .7 * u), 1);
	}
}
function seal(f, t, x, y, z, r, color = 1, alpha = 1) {
	f.ring(x, y, z, r, .015, color, alpha);
	f.ring(x, y + .035, z, .84 * r, .009, 2, alpha);
	for (let i = 0; i < 24; i++) {
		const a = t + tau * i / 24, b = a + tau / 3;
		const d = (i % 2 ? .93 : .86) * r;
		f.line(x + d * cos$6(a), y, z + d * sin$6(a), x + r * cos$6(a), y, z + r * sin$6(a), .009, color, alpha);
		if (i % 4 === 0) f.line(x + d * cos$6(a), y, z + d * sin$6(a), x + d * cos$6(b), y, z + d * sin$6(b), .012, color, .72 * alpha);
	}
}
function star(f, x, y, z, r, color = 3, alpha = 1) {
	f.line(x - r, y, z, x + r, y, z, .009 + r * .04, color, alpha);
	f.line(x, y - r * 1.4, z, x, y + r * 1.4, z, .009 + r * .04, color, alpha);
	f.line(x, y, z - r * .7, x, y, z + r * .7, .008 + r * .03, color, alpha);
}
function rays(f, u, x, y, z, r, color = 2, n = 70) {
	if (u <= 0) return;
	const count = f.count(n);
	for (let i = 0; i < count; i++) {
		const a = i * turn, b = 2 * (i + .5) / count - 1, h = sqrt$2(1 - b * b);
		const d = r * (.45 + .55 * f.rand(i)) * rise(u);
		const dx = d * h * cos$6(a), dy = d * b, dz = d * h * sin$6(a), s = .25 + .7 * u;
		f.line(x + dx * s, y + dy * s, z + dz * s, x + dx, y + dy, z + dz, .004 + .017 * f.rand(i + 250), color, life(u));
	}
}
//#endregion
//#region src/packs/atlas/impactsHeat.js
const { cos: cos$5, sin: sin$5, PI: PI$4, max: max$2 } = Math;
function billows(f, u, x, y, z, size, count, air = false) {
	if (u <= 0) return;
	const spread = rise(2.23 * u);
	for (let i = 0; i < count; i++) {
		const v = (i + .5) / count, b = i * turn, d = size * (.87 + .28 * f.rand(i)) * spread * Math.sqrt(1 - v * v);
		const roll = 5.1 * u + f.rand(i + 133) * PI$4;
		const radius = size * (.29 + .17 * f.rand(i + 36)) * (.45 + .55 * spread);
		const h = y + size * (.15 + v * spread * 1.38 + u * .44 + .11 * cos$5(roll));
		const X = x + d * cos$5(b), Z = z + d * sin$5(b);
		const cool = sat((u - .26 - .3 * v - .12 * f.rand(i + 22)) * 2.4);
		const heat = (1 - cool) * sat(16 * u);
		const e = radius * .51 * sin$5(roll);
		const facing = air ? "#452634" : "#6d3535";
		f.fog(X, h, Z, radius * 1.23, radius, radius * 1.23, cool > .47 ? "#393240" : facing, .53 + cool * .45, 1);
		f.fog(X + e * cos$5(b), h - .27 * radius, Z + e * sin$5(b), radius, radius * 1.26, radius, i % 3 ? "#fe4012" : 1, heat * .93, 2);
		if (i % 2 === 0) f.fog(X + .67 * radius * cos$5(b), h - .28 * radius, Z + .67 * radius * sin$5(b), radius * .78, radius * .61, radius * .78, i % 4 ? 2 : "#ff8115", heat * .97, 0);
	}
}
function embers(f, u, x, y, z, radius, number = 108) {
	if (u <= 0) return;
	const n = f.count(number);
	for (let i = 0; i < n; i++) {
		const b = turn * i, v = sat((u - f.rand(i + 360) * .23) * 1.31);
		if (!v || v === 1) continue;
		const spread = radius * (.37 + .91 * f.rand(i));
		const height = radius * (.46 + 1.25 * f.rand(i + 155)), dx = cos$5(b) * spread, dz = sin$5(b) * spread;
		const p = max$2(0, v - .02 - .12 * (1 - v) * f.rand(i + 411)), heat = .55 + .45 * sin$5(i + u * 37);
		const color = i % 4 ? i % 2 ? "#ff6434" : "#ffaf26" : 2;
		f.line(x + dx * p, y + height * (2.83 * p - 2.65 * p * p), z + dz * p, x + dx * v, y + height * (2.83 * v - 2.65 * v * v), z + dz * v, .005 + .009 * heat, color, life(v) * (.43 + .57 * heat));
	}
}
function ejecta(f, u, size = 1) {
	if (u <= 0) return;
	const front = rise(2.65 * u), a = sat(1.46 - u * 1.28);
	for (let i = 0; i < 27; i++) {
		const b = i * tau / 27, d = size * (1.09 + .66 * f.rand(i)) * front;
		const x = d * cos$5(b), z = d * sin$5(b), w = size * (.13 + .16 * f.rand(i + 80));
		const h = w * (.73 + 1.31 * f.rand(i + 55)) * a;
		f.gem(x, .074 + h * .28, z, w, h, .28 * size, i % 3 ? "#442737" : "#694235", a, -.54, -b + PI$4 * .5, .34 * sin$5(b), "rock");
		f.fog(x, .11, z, w * 1.9, .26, w * 1.9, 1, 1 - u, 2);
		const r = d * (1.37 + .35 * f.rand(i + 71)), y = front * size * (.21 + 1.43 * f.rand(i + 62));
		f.line(x, .08, z, r * cos$5(b), y, r * sin$5(b), .016 + .022 * f.rand(i + 101), i % 3 ? 1 : 2, life(u * 1.53));
	}
	embers(f, u, 0, .03, 0, 2.4 * size);
}
function spiral(f, t, x, z, r, h, turns, color, gain) {
	let X, Y, Z;
	for (let i = 0; i <= 42; i++) {
		const v = i / 42, b = t + tau * turns * v, d = r * (.88 + .16 * sin$5(v * 9 + t * .5));
		const p = x + d * cos$5(b), q = .03 + h * v, w = z + d * sin$5(b);
		if (i) f.line(X, Y, Z, p, q, w, .009 + .019 * sin$5(PI$4 * v), color, gain * sin$5(v * PI$4) ** .53);
		X = p;
		Y = q;
		Z = w;
	}
}
//#endregion
//#region src/packs/atlas/impactsGround.js
const { cos: cos$4, sin: sin$4, PI: PI$3, max: max$1 } = Math;
function bell(f, t, { hit }) {
	const u = remap(t, hit), r = .21 + .44 * sat(t / hit) + rise(2 * u);
	f.fog(0, .84 + .49 * u, 0, r, r, r, 2, .97 * (1 - u), 2);
	f.fog(0, .84 + .49 * u, 0, r, r, r, 1, .6 * (1 - u), 3);
	if (!u) return;
	ripple(f, u);
	cloud(f, u, .18, 1, "#674743");
	billows(f, u, 0, .16, 0, 1.56, 41);
	embers(f, u, 0, .09, 0, 2.11);
	for (let i = 0; i < 15; i++) {
		const b = turn * i, d = .88 * rise(u), h = .51 + u * (.68 + 1.31 * f.rand(i));
		f.fog(d * cos$4(b), h, d * sin$4(b), .66, .84, .66, "#553e3b", rise(u), 1);
	}
	debris(f, u, 111);
}
function urchin(f, t, { hit }) {
	const u = remap(t, hit), r = .2 + .49 * sat(t / hit) - .48 * u;
	f.fog(0, .34, 0, r, r, r, 2, 1);
	f.fog(0, .09, 0, 1.64, .21, 1.64, 1, .73, 3);
	if (!u) return;
	for (let i = 0; i < 16; i++) {
		const b = turn * i, d = rise(u * 2.7) * (1.13 + 1.46 * f.rand(i)), y = .41 + rise(2 * u) * 2.56 * f.rand(i + 32);
		const a = life(u) * sat(1.48 - u - .74 * f.rand(i + Math.floor(t * 27)));
		fork(f, t, 0, .29, 0, d * cos$4(b), y, d * sin$4(b), i % 2 ? 1 : 2, .036, a, i);
		f.fog(d * cos$4(b), y, d * sin$4(b), .23, .23, .23, 1, a);
	}
	ripple(f, u, 2.27);
	debris(f, u, 63, 0, .17, 0, .76, "crystal", 2);
}
function liftedStone(f, u) {
	const n = f.count(188);
	for (let i = 0; i < n; i++) {
		const b = i * turn, d = .29 + 1.66 * f.rand(i + 251);
		const v = (u - .073 * d) / (.46 + .32 * f.rand(i + 637));
		if (v <= 0) continue;
		const big = i % 5 === 0, w = big ? .12 + .096 * f.rand(i) : .019 + .061 * f.rand(i);
		const speed = .87 + .67 * f.rand(i + 141);
		const r = d + speed * rise(v * .54);
		const bounce = sat((v - 1) * 3.11);
		const lift = 4 * max$1(0, v * (1 - v)) + .58 * bounce * (1 - bounce);
		const y = .38 * w + lift * (big ? .73 : 1.04) * (1.12 + 1.81 * f.rand(i + 541));
		const x = r * cos$4(b), z = r * sin$4(b), roll = turn * i + rise(v * .75) * speed * 10;
		const gain = sat(16 * v) * sat((1 - u) * 4);
		f.gem(x, y, z, w, w * .73, w * 1.41, big ? "#745042" : i % 3 ? 0 : 1, gain, roll, b, roll * .5, "rock");
		if (v < 1) f.line(x, y, z, x - .076 * cos$4(b), y - .33 * (1 - 2 * v), z - .076 * sin$4(b), big ? .021 : .008, i % 3 ? 1 : 2, life(v) * .77);
		if (i % 11 === 0 && v < 1) f.fog(x, y - .23, z, .19, .53, .19, 1, life(v) * .51, 1);
	}
}
function tremor(f, t, { hit }) {
	const u = remap(t, hit), load = sat(t / hit);
	const front = .45 + 2.55 * rise(u * 1.42), strength = sat(11 * u) * sat((1 - u) * 2.1);
	const source = 1.65 - 1.21 * load + .92 * rise(u * 3);
	f.fog(0, .14, 0, source, .35 + .28 * load, source, 1, .65 * (1 - u), 1);
	f.fog(0, .17, 0, .62 + u, 1.56 * life(2 * u) + .2, .62 + u, 2, 1.18 * life(u * 1.86));
	for (let i = 0; i < 32; i++) {
		const b = tau * i / 32, dx = cos$4(b), dz = sin$4(b);
		const pulse = sin$4(21 * t + i), d = source * (.86 + .25 * f.rand(i));
		const h = .063 + load * .1 * (1 + pulse) * (1 - u) + life(u * 1.4) * (.16 + .39 * f.rand(i + 22));
		const w = .08 + .21 * load;
		f.gem(d * dx, h * .36, d * dz, w, h, .17, i % 3 ? "#765449" : "#b08053", 1 - u * u, .47 * load, -b, .43 * pulse, "rock");
		f.fog(d * dx, .09, d * dz, .32, .14, .32, 1, .41 * (1 - u), 1);
	}
	if (!u) return;
	ripple(f, u * 1.57, 3.32);
	ripple(f, (u - .098) * 1.48, 2.64, 0, 0, 1);
	cracks(f, u, 16, 0, 0, 1.15);
	liftedStone(f, u);
	for (let i = 0; i < 36; i++) {
		const b = tau * i / 36, d = front * (.94 + .08 * f.rand(i));
		const roll = 8 * u + i * turn, dx = cos$4(b), dz = sin$4(b);
		const width = .39 + .46 * f.rand(i + 63);
		const h = (.42 + .83 * f.rand(i + 86)) * sin$4(u * PI$3);
		for (let k = 0; k < 4; k++) {
			const a = roll + k * PI$3 * .5, r = d - .21 + .36 * cos$4(a);
			const y = .16 + h * (.6 + .48 * sin$4(a));
			const color = k === 0 ? 0 : k === 1 ? 1 : k === 2 ? "#e4bc88" : "#865841";
			f.fog(r * dx, y, r * dz, width, width * (.76 + .46 * u), width, color, .88 * strength, 1);
		}
		f.fog(d * dx, .13, d * dz, .74, .27, .74, 2, .61 * strength, 1);
		const mean = d * (1.17 + .12 * f.rand(i + 42));
		f.line(dx * d, .12, dz * d, dx * mean, .16 + .49 * f.rand(i + 43), dz * mean, .013, 2, strength * .76);
	}
}
function orchard(f, t, { hit }) {
	const u = remap(t, hit), g = rise(t / hit), a = sat(1 - u * 5);
	f.fog(0, .2, 0, 1.75, .49, 1.75, 1, .85, 1);
	for (let i = 0; i < 11; i++) {
		const b = i * turn, d = .15 + .092 * i, X = d * cos$4(b), Z = d * sin$4(b);
		const h = (1.74 + 1.38 * f.rand(i)) * g, r = .25 + .18 * f.rand(i + 50);
		f.gem(X, h * .47, Z, r, h * .61, r, i % 3 ? 1 : 2, a, .33 * Z, b * .13, -.31 * X);
		f.fog(X, h * .49, Z, r * 1.72, h * .61, r * 1.72, 2, .65 * a);
		if (t < hit) fork(f, t, X, .04, Z, X + .32 * X, h * g, Z + .32 * Z, 3, .019, g, i);
	}
	if (!u) return;
	cloud(f, u, .17, .81, 2);
	ripple(f, u);
	const n = f.count(129);
	for (let i = 0; i < n; i++) {
		const b = i * turn, d = (.16 + f.rand(i + 17)) * (1 + u * 1.24), r = .05 + .096 * f.rand(i);
		const h = max$1(.05, (.4 + 1.43 * f.rand(i + 49)) * (1 - u) + u * (7 * f.rand(i + 106) - 6 * u));
		f.gem(d * cos$4(b), h, d * sin$4(b), r, r * 2.34, r, i % 3 ? 1 : 2, 1 - u * u, t * 8, b, t * 11);
	}
}
function fan(f, t, { hit }) {
	const u = remap(t, hit);
	const growth = rise(t / hit);
	embers(f, u, 0, .23, 0, 2.39);
	for (let i = 0; i < 5; i++) {
		const b = (i - 2) * .49, d = .52 + rise(u) * 2.11;
		billows(f, u, d * sin$4(b), .21, d * cos$4(b) - 1.42, .84, 14);
	}
	for (let i = 0; i < 24; i++) {
		const b = (i / 23 - .5) * 2.23, d = .51 + rise(u) * 2.28;
		const h = (.61 + 1.31 * growth) * (.61 + .45 * f.rand(i)) * (1 - u * u);
		const x = d * sin$4(b), z = d * cos$4(b) - 1.21;
		f.fog(x, h * .47, z, .43, h, .52, i % 3 ? 1 : 2, .86, 2, .58 * u, 0, -.47 * b);
		f.fog(x, h * .18, z, .39, .39, .52, 1, .74, 1);
		if (i % 4 === 0) debris(f, u, 15, x, h * .69, z, .58, "crystal", 2);
	}
}
const breakerFront = (s, t) => -1.42 + 3.03 * t - .89 * s - .31 * s * s + .093 * sin$4(7 * s - 8 * t);
const breakerHeight = (s, t, hit) => {
	const phase = t - .072 * s;
	const shoulder = (1 - .59 * s * s) * (.96 + .085 * sin$4(s * 9 - 9 * t) + .049 * cos$4(s * 16 + 8 * t));
	const build = rise(phase / .44);
	const spent = rise((phase - hit + .04) / .48);
	return .11 + 1.53 * shoulder * build * (1 - spent);
};
const lipAngle = (s, t, hit) => {
	const a = sat((t - hit + .43 - s * .072) / .45);
	return -.24 + 4.72 * a * a * (3 - 2 * a);
};
function surf(f, t, hit) {
	const n = f.count(225);
	for (let i = 0; i < n; i++) {
		const s = f.rand(i + 73) * 2 - 1, burst = i % 3 === 0;
		const birth = (burst ? hit + .085 * f.rand(i) : .14 + .45 * f.rand(i)) + .072 * s;
		const v = (t - birth) / (.18 + .21 * f.rand(i + 501));
		if (v <= 0 || v >= 1) continue;
		const r = breakerHeight(s, birth, hit), a = lipAngle(s, birth, hit);
		const z = breakerFront(s, birth) - r * cos$4(a);
		const y = .07 + r * (1 + sin$4(a));
		const dx = .9 * (f.rand(i + 566) - .5), dz = .31 + f.rand(i + 697) * 1.13;
		const lift = (burst ? 6 : 3.72) * (.32 + .68 * f.rand(i + 281));
		const X = s * 2.85 + dx * v, Z = z + dz * v, Y = y * (1 - v * v) + lift * v * (1 - v);
		const w = .009 + .025 * f.rand(i + 42);
		f.gem(X, Y, Z, w, w * 1.6, w, i % 4 ? 2 : 3, life(v), v * 5, s, t * 4, "rock");
		if (i % 2 === 0) f.line(X, Y, Z, X - dx * .044, Y - .044 * (lift - 2 * v * (lift + y)), Z - dz * .044, .008, 3, life(v) * .82);
	}
}
function breaker(f, t, { hit }) {
	const n = 28;
	for (let i = 0; i < n; i++) {
		const s = i * 2 / (n - 1) - 1, x = s * 2.85, z = breakerFront(s, t);
		const r = breakerHeight(s, t, hit), a = lipAngle(s, t, hit);
		const wash = rise((t - hit - .072 * s + .04) / .41);
		const alpha = (1 - .42 * s * s) * sat((1 - t) * 4);
		for (let j = 0; j < 7; j++) {
			const u = j / 6, b = -1.36 + (a + 1.36) * u;
			const Y = .08 + r * (1 + sin$4(b)), Z = z - r * cos$4(b);
			const depth = .16 + r * (.46 - .31 * u);
			const along = .25 + r * (a + 1.36) * .156;
			const color = j < 2 ? 0 : j < 4 ? 1 : j < 6 ? "#18c7dc" : 2;
			f.fog(x, Y, Z, .39, along, depth, color, alpha * (1.31 - .46 * u), 0, b, 0, 0);
		}
		const p = z - r * cos$4(a), h = .08 + r * (1 + sin$4(a)), froth = .25 + .11 * sin$4(t * 24 + i * 3);
		f.fog(x, h, p, .43, froth, .36 + .17 * wash, 3, .94 * alpha, 1);
		f.fog(x, .11, z + .13 + .62 * wash, .41, .19 + .53 * wash * (1 - wash), .66 + wash * .38, i % 3 ? 2 : 1, alpha * (.24 + .65 * wash), 1);
		for (let k = 0; k < 2; k++) {
			const track = (f.rand(i * 2 + k) + t * 1.91) % 1;
			let X, Y, Z;
			for (let j = 0; j <= 13; j++) {
				const u = j / 13, b = -1.36 + (a + 1.36) * u;
				const d = r * .91, pX = x + .058 * sin$4(b * 3 + t * 12 + i) + k * .081;
				const pY = .08 + r + d * sin$4(b), pZ = z - d * cos$4(b);
				const weight = sat(1 - 4 * Math.abs(track - u)) * life(track);
				if (j) f.line(X, Y, Z, pX, pY, pZ, .008 + .01 * weight, k ? 2 : "#56d7fa", alpha * (.06 + .59 * weight) * (1 - wash));
				X = pX;
				Y = pY;
				Z = pZ;
			}
		}
		for (let k = 0; k < 6; k++) {
			const v = (f.rand(i * 6 + k) + t * 2.44) % 1;
			const q = p + .39 * v + .38 * wash;
			const Y = h + .19 * sin$4(v * PI$3) - .18 * v;
			f.line(x, Y, q, x + .024 + .105 * f.rand(i * 7 + k), Y + .09 * sin$4(i + v * 11), q + .063 * cos$4(t * 18 + k), .008, 3, alpha * life(v) * .55);
		}
	}
	surf(f, t, hit);
}
function rift(f, t, { hit }) {
	const u = remap(t, hit), g = rise(t / .68);
	let X = -2.54, Z = 0;
	for (let i = 0; i < 26; i++) {
		const x = -2.4 + i * .203, z = .27 * sin$4(i * .79) + .48 * (f.rand(i) - .5);
		const v = sat(13 * g - i * .5), h = .17 + v * (1 - u) * (.64 + .82 * f.rand(i));
		if (!v) break;
		f.line(X, .06, Z, x, .06, z, .063, 2, v);
		f.fog(x, h * .31, z, .29, h, .33, 1, .98 * v, 2);
		if (i % 2 === 0) cracks(f, .47 * v, 4, x, z, .36);
		for (let k = -1; k <= 1; k += 2) {
			const size = .16 + .18 * f.rand(i + 70);
			f.gem(x, .11 + sin$4(PI$3 * u) * h, z + k * .44, size, size * .84, size, "#392a31", v, 2 * h, i, k * u, "rock");
		}
		X = x;
		Z = z;
	}
	embers(f, u, 0, .03, 0, 1.82);
	debris(f, u, 85, 0, .23, 0, .91, "crystal", 1);
}
const ground = {
	bell,
	urchin,
	tremor,
	orchard,
	fan,
	breaker,
	rift
};
//#endregion
//#region src/packs/atlas/impactsRain.js
const { cos: cos$3, sin: sin$3, PI: PI$2 } = Math;
function rime(f, t, { hit }) {
	f.fog(0, .15, 0, 2.4, .28, 2.4, 1, .47, 1);
	for (let i = 0; i < 64; i++) {
		const a = turn * i, d = .42 + f.rand(i + 25) * 1.84;
		const h = (f.rand(i + 156) + t * 1.6) % 1;
		f.gem(d * cos$3(a), h * .68, d * sin$3(a), .024, .082, .026, 2, life(h), t * 3, a, t * 4);
	}
	for (let i = 0; i < 13; i++) {
		const a = turn * i, d = .18 + i * .149, x = d * cos$3(a), z = d * sin$3(a);
		const v = (t - hit - i * .049) / .24;
		if (v < -1) continue;
		if (v < 0) {
			const h = 3.63 * (1 - (1 + v) ** 2);
			f.gem(x, .47 + h, z, .11, .47, .11, 2, 1, 0, t * 8, 0);
			for (let j = 0; j < 4; j++) {
				const b = t * 7 + Math.PI * .5 * j;
				f.gem(x + .07 * cos$3(b), h + .56, z + .07 * sin$3(b), .063, .35, .063, j % 2 ? 1 : 2, .93, .13 * sin$3(b), b, -.13 * cos$3(b));
				f.line(x + .13 * cos$3(b), h + .68, z + .13 * sin$3(b), x + .21 * cos$3(b), h + 1.94, z + .21 * sin$3(b), .012, 2, .81);
			}
			f.fog(x, h + .74, z, .22, .85, .22, 1, .82);
			f.ring(x, .04, z, .29, .012, 1, 1 + v);
		} else {
			const r = .31 + .4 * sat(v);
			f.fog(x, .11, z, r, .23, r, 2, .81 * (1 - .18 * v), 1);
			debris(f, v, 20, x, .02, z, .36, "crystal", 2);
			if (v < 1) star(f, x, .13, z, .44, 2, life(v));
		}
	}
}
function fetters(f, t, { hit }) {
	f.fog(0, .17, 0, 2, .34, 2, 1, .46, 1);
	seal(f, -t, 0, .03, 0, 1.98, 1, .71);
	for (let i = 0; i < 3; i++) seal(f, t, 1.55 * cos$3(turn * i), 3.72, 1.55 * sin$3(turn * i), .51, 2, .74);
	for (let i = 0; i < 9; i++) {
		const b = tau * (i % 3) / 3 + i * .63, d = 1.42 - .08 * i, x = d * cos$3(b), z = d * sin$3(b);
		const v = (t - hit - .214 * Math.floor(i / 3) - .021 * (i % 3)) / .26;
		if (v < -1 || v > 1) continue;
		for (let j = 0; j < 20; j++) {
			const y = j * .23 - 4.1 * v;
			if (y < .08 || y > 4.5) continue;
			const X = x * (1 - y * .56), Z = z * (1 - y * .56), p = b + j % 2 * PI$2 * .5;
			const dx = .085 * cos$3(p), dz = .085 * sin$3(p), sx = .09 * x, sz = .09 * z;
			for (let k = -1; k <= 1; k += 2) {
				f.line(X + dx * k + sx, y - .16, Z + dz * k + sz, X + dx * k - sx, y + .16, Z + dz * k - sz, .023, 1);
				f.line(X + sx * k - dx, y - .16 * k, Z + sz * k - dz, X + sx * k + dx, y - .16 * k, Z + sz * k + dz, .023, 2);
			}
		}
		f.fog(x, .16, z, .5, .5, .5, 1, sat(1 - v));
		if (v > 0) {
			debris(f, v, 30, x, .05, z, .46, "crystal", 1);
			cracks(f, v, 5, x, z, .45);
			for (let j = 0; j < 6; j++) f.gem(x + sin$3(j) * .42, v * f.rand(i * 6 + j) * 1.32, z + cos$3(j) * .42, .045, .099, .045, 2, 1 - v, t, turn * j, t);
		}
	}
}
function arrow(f, x, h, z, s, c) {
	s *= .65;
	f.line(x, h + .23 * s, z, x, h + 1.48 * s, z, .025 * s, c);
	f.line(x, h + 1.38 * s, z, x, h + 2.42 * s, z, .011 * s, c, .44);
	f.gem(x, h + .19 * s, z, .092 * s, .31 * s, .083 * s, c);
	for (let j = -1; j <= 1; j += 2) {
		f.gem(x + j * .096 * s, h + .34 * s, z, .034 * s, .186 * s, .038 * s, 2, 1, 0, 0, -.52 * j);
		f.line(x, h + 1.25 * s, z, x + s * .16 * j, h + 1.64 * s, z, .026 * s, c);
	}
	f.gem(x, h + .21 * s, z, .115 * s, .25 * s, .115 * s, 2, 1, 0, 0, PI$2, "cone");
	for (let j = -1; j <= 1; j += 2) f.gem(x + j * .045 * s, h + 1.28 * s, z, .039 * s, .21 * s, .038 * s, c, 1, 0, 0, -.33 * j);
}
function quills(f, t, { hit }) {
	seal(f, -t, 0, .03, 0, 2.46, 1, .94);
	seal(f, t, 0, .16, 0, 1.76, "#9922ff", .72);
	for (let i = 0; i < 7; i++) {
		const b = t + i * tau / 7;
		f.gem(2.23 * cos$3(b), .14, 2.23 * sin$3(b), .23, .052, .11, "#ffb62c", .91, 0, -b, 0);
	}
	f.fog(0, .14, 0, 2.21, .47, 2.21, 1, .55, 1);
	for (let i = 0; i < 64; i++) {
		const a = turn * i, d = .12 + 1.97 * Math.sqrt(i / 63), x = d * cos$3(a), z = d * sin$3(a);
		const v = (t - hit - .45 * d / 2 - .078 * f.rand(i)) / .31;
		if (v < -1 || v >= 1) continue;
		if (v < 0) {
			arrow(f, x, -3.6 * v, z, .71, "#ffb631");
			f.fog(x, .43 - 3.6 * v, z, .063, .58, .063, 1, .84);
		} else {
			const y = v * (2.45 * f.rand(i) + .9);
			star(f, x, .21, z, .39 * (1 - v), 2);
			if (v < .62) arrow(f, x, -v * .22, z, .51, "#ffc429");
			f.fog(x, .22, z, .27, .68, .27, "#fdb255", life(v));
			f.gem(x + .26 * cos$3(a + t * 8), y, z + .29 * sin$3(a + t * 8), .065, .233, .025, "#ffbf57", life(v), t * 4, a, 1.24 * v);
		}
	}
	ripple(f, remap(t, .53), 2.9, 0, 0, 1);
}
function sovereign(f, t, { hit }) {
	const u = remap(t, hit), a = sat(1 - u * 1.6);
	seal(f, t, 0, .05, 0, 2.15, 1, a);
	seal(f, -t, 0, 3.54, 0, 1.7, "#399aff", a);
	f.fog(0, 3.5, 0, 1.9, .37, 1.9, "#409cff", .64 * a);
	for (let i = 0; i < 65; i++) {
		const b = i * turn, d = .75 + .96 * f.rand(i), x = d * cos$3(b), z = d * sin$3(b);
		const v = sat((t - .39 * f.rand(i)) / .25);
		if (!v) continue;
		arrow(f, x, 3.72 * (1 - v * v), z, .77, i % 3 ? "#3d9fff" : "#ffb51e");
		if (v === 1) f.fog(x, .34, z, .19, .68, .19, 1, .65 * a);
	}
	if (t > hit - .23) arrow(f, 0, 3.7 * (1 - sat((t - hit + .23) / .23) ** 2), 0, 2.11, 1);
	if (!u) return;
	f.fog(0, 1.78, 0, .81, 2.54, .81, 2, life(u));
	for (let i = 0; i < 4; i++) spiral(f, t * 8 + i * turn, 0, 0, .61 + .13 * i, 3.51, 1.73, i % 2 ? 1 : "#68bcff", life(u));
	ripple(f, u);
	cracks(f, u);
	debris(f, u);
}
function archers(f, t, { hit }) {
	f.fog(0, .14, 0, 1.59, .48, 1.59, 1, .48, 1);
	for (let i = 0; i < 3; i++) {
		const a = turn * i, x = 1.72 * cos$3(a), z = 1.72 * sin$3(a), h = 3.1 + .44 * sin$3(a);
		const c = i % 2 ? 1 : "#327dff", alpha = sat(4 - 4.5 * t);
		seal(f, t * 5, x, h, z, .69, c, alpha);
		f.fog(x, h, z, .72, .24, .72, 1, alpha);
		for (let k = 0; k < 11; k++) {
			const b = -t * 6 + tau * k / 11;
			f.gem(x + .59 * cos$3(b), h, z + .59 * sin$3(b), .041, .16, .041, k % 2 ? 1 : c, alpha, .6 * sin$3(b), b, -.6 * cos$3(b));
		}
		for (let j = 0; j < 3; j++) {
			const v = (t - hit - .205 * j - .044 * i) / .27;
			if (v < -1 || v > 1) continue;
			const X = .69 * cos$3(a + j), Z = .69 * sin$3(a + j);
			if (v < 0) {
				const p = X - (x - X) * v, q = Z - (z - Z) * v;
				f.line(p, -h * v, q, p + (x - X) * .26, h * (.26 - v), q + (z - Z) * .26, .029, 2);
				f.fog(p, -h * v, q, .21, .25, .21, c, .93);
				f.gem(p, -h * v, q, .094, .13, .094, 2);
				for (let l = 0; l < 12; l++) {
					const w = l / 12, b = t * 33 + l * .37;
					const px = p + (x - X) * .61 * w, pz = q + (z - Z) * .61 * w;
					f.fog(px + .12 * cos$3(b), h * (w * .61 - v), pz + .12 * sin$3(b), .15, .22, .15, l % 2 ? c : "#ff4ecb", 1 - w);
				}
			} else {
				f.fog(X, .32, Z, .62, .75, .62, c, life(v), 2);
				cracks(f, v, 5, X, Z, .58);
				debris(f, v, 22, X, .15, Z, .53);
			}
		}
	}
}
const volleys = {
	rime,
	fetters,
	quills,
	sovereign,
	archers
};
//#endregion
//#region src/packs/atlas/impactsSky.js
const { cos: cos$2, sin: sin$2, sqrt: sqrt$1 } = Math;
function meteor(f, t, hit, size, drift, prism = false) {
	const u = remap(t, hit), travel = 1 - sat(t / hit) ** 2;
	const x = drift * travel, y = 3.76 * travel + size * .7, z = -travel * .56;
	const a = sat(1 - u * 2.7), radius = size * (1 - .72 * u);
	if (a) {
		f.gem(x, y, z, radius, radius, radius, prism ? 1 : "#5a2926", a, t * 3, t * 2, t * 7, "rock");
		f.fog(x, y, z, size * 1.25, size * 1.31, size * 1.25, 1, a * .65, 3);
		for (let i = 0; i < 32; i++) {
			const b = turn * i + t * 3, h = i / 16 - 1, d = radius * sqrt$1(1 - h * h);
			const X = x + d * cos$2(b), Z = z + d * sin$2(b), Y = y + h * radius;
			const w = size * (.091 + .21 * f.rand(i + 165));
			f.gem(X, Y, Z, w, w * 1.4, w, prism ? f.hue(i * .117) : i % 2 ? "#502134" : "#271d2d", a, b, t * 4, b, "rock");
			f.fog(X, Y - .07, Z, w * 1.66, w * 1.62, w * 1.62, prism ? f.hue(i * .119) : i % 4 ? 1 : 2, .91 * a, 2);
			const v = (f.rand(i + 62) + t * 6) % 1;
			f.line(X, Y, Z, X + v * drift * .29, Y + v * 1.7, Z - .11 * v, .014, 2, a * (1 - v));
		}
		for (let i = 0; i < 17; i++) {
			const b = turn * i + t * 3, d = (.47 + .5 * f.rand(i)) * size, w = size * (.35 + .46 * f.rand(i + 66));
			const q = .26 + .89 * f.rand(i + 60);
			const X = x + d * cos$2(b), Z = z + d * sin$2(b), c = prism ? f.hue(i * turn) : i % 3 ? 1 : 2;
			f.fog(X + .31 * q * drift, y + q, Z, w, 1.4 * q, w, c, .83 * a, prism ? 0 : 2, 0, 0, -.24 * drift);
			f.line(X, y, Z, X + .59 * q * drift, y + 2.21 * q, Z - .22 * q, .018, c, a);
		}
	}
	if (!u) return;
	cracks(f, u, 13);
	ripple(f, u);
	debris(f, u, 112, 0, .1, 0, 1.2, prism ? "crystal" : "rock", prism ? 2 : "#432626");
}
function slag(f, t, { hit }) {
	const u = remap(t, hit);
	meteor(f, t, hit, .56, -2.16);
	if (!u) return;
	cloud(f, u, .17, 1, "#755657");
	ejecta(f, u);
	billows(f, u, 0, .16, 0, 1.34, 26);
	for (let i = 0; i < 14; i++) {
		const d = rise(2 * u) * (.4 + f.rand(i)), a = i * turn;
		const h = .45 + 1.6 * f.rand(i + 55);
		f.fog(d * cos$2(a), .25 + u * h, d * sin$2(a), .69, h * .77, .69, i % 2 ? 1 : 2, 1 - u, 2);
	}
}
function mountain(f, t, { hit }) {
	const u = remap(t, hit);
	cloud(f, rise(t / hit), 3.29, 1.31, "#896365");
	meteor(f, t, hit, 1.23, .33);
	if (!u) return;
	cloud(f, u, .31, 1.33, "#bb6954");
	ejecta(f, u, 1.29);
	billows(f, u, 0, .24, 0, 1.91, 33);
	for (let i = 0; i < 3; i++) spiral(f, t * 12 + i * 2, 0, 0, .95 + i * .27, 3.8, 1.53, i % 2 ? 1 : 2, life(u));
	f.fog(0, 1.33, 0, 1.32, 2.1, 1.32, 1, life(u), 2);
	f.fog(0, .66, 0, .89, 1.56, .89, 2, life(u));
	for (let i = 0; i < 26; i++) {
		const b = i * turn, d = 1.84 * rise(u), h = 1.4 + 2.34 * f.rand(i);
		f.line(d * .48 * cos$2(b), .1, d * .48 * sin$2(b), d * cos$2(b), h * rise(2 * u), d * sin$2(b), .02, 1, life(u));
	}
}
function sword(f, t, { hit }) {
	const u = remap(t, hit), y = 3.47 * (1 - sat(t / hit) ** 3), a = 1 - u * u;
	seal(f, -t, 0, 3.54, 0, 1.93, 1, a);
	seal(f, t, 0, 3.31, 0, 1.1, 2, a);
	f.fog(0, 3.43, 0, 2.12, .39, 2.12, 1, a, 1);
	const blade = weaponScale(f, 0, y, 0, .61);
	blade.gem(0, y + 1.35, 0, .39, 1.36, .14, 2, a, 0, .24, 0);
	for (let j = 0; j < 12; j++) {
		const v = j / 12, d = .1 + .29 * (1 - Math.abs(v * 2 - 1));
		blade.gem(0, y + v * 2.35 + .19, .054, d * .42, .23, .14, j % 2 ? 0 : 1, a, 0, 0, 0);
		for (let k = -1; k <= 1; k += 2) blade.fog(d * k, y + v * 2.35 + .19, 0, .16, .51, .17, 1, .85 * a, 2);
	}
	blade.gem(0, y + 2.51, 0, 1.01, .12, .19, 1, a, 0, 0, 0);
	blade.gem(0, y + 2.92, 0, .089, .51, .099, 0, a, 0, 0, 0, "box");
	for (let i = -1; i <= 1; i += 2) {
		blade.gem(.65 * i, y + 2.71, 0, .099, .46, .12, 2, a, 0, 0, -i * .81);
		blade.fog(.16 * i, y + 1.57, 0, .35, 1.7, .45, 1, a, 2);
	}
	if (!u) return;
	cracks(f, u, 16);
	ejecta(f, u, 1.05);
	for (let i = 0; i < 3; i++) spiral(f, t * 16 + turn * i, 0, 0, .63 + i * .24, 3.41, 1.32, 1, life(u));
	ripple(f, u);
	debris(f, u, 95);
	for (let i = 0; i < 8; i++) {
		const b = i * turn + t * 3, d = .78 * rise(2 * u);
		f.fog(d * cos$2(b), 1.31, d * sin$2(b), .54, 2.12, .54, 1, life(u), 2);
	}
}
function opal(f, t, { hit }) {
	const u = remap(t, hit);
	meteor(f, t, hit, .71, 2, true);
	if (!u) return;
	ripple(f, remap(u, .13), 2.61, 0, 0, 1);
	embers(f, u, 0, .12, 0, 2.4);
	for (let i = 0; i < 5; i++) spiral(f, t * 8 + i * turn, 0, 0, 1.84 * rise(u), 1.31, .86, f.hue(i * .2 + t), life(u));
	for (let i = 0; i < 23; i++) {
		const b = i * turn, d = (1.68 - i * .046) * rise(u * 1.38), r = .37 + .57 * rise(u);
		const x = d * cos$2(b), z = d * sin$2(b), y = .32 + i * .086 * rise(u * 1.26), c = f.hue(i * .134 + u * .44);
		f.fog(x, y, z, r, r, r, c, 1 - u * u, 1);
		f.fog(x, y, z, r, r, r, c, (1 - u) * .54, 3);
		if (i < 7) fork(f, t, x, y, z, 1.5 * x, y + 1.6, 1.5 * z, c, .019, life(u), i);
	}
}
function rocket(f, t, when, x, h, z, color) {
	const u = sat(1 + (t - when) / .31), fade = sat((when + .12 - t) / .12);
	if (!u || !fade) return;
	let X, Y, Z;
	for (let i = 0; i <= 22; i++) {
		const s = u * i / 22, y = h * (1 - (1 - s) ** 1.62);
		const p = x * (.51 + .49 * s) + .17 * sin$2(s * Math.PI), q = z * s;
		if (i) {
			f.line(X, Y, Z, p, y, q, .006 + .015 * s, color, fade * s);
			f.fog(p, y, q, .09, .19, .09, color, fade * s * .32, 1);
			const w = .08 * (1 - s);
			f.gem(p + w * sin$2(11 * i), y - .07, q + w * cos$2(11 * i), .015, .043, .015, 2, fade * s, 0, 0, 0, "rock");
		}
		X = p;
		Y = y;
		Z = q;
	}
	f.fog(X, Y, Z, .28, .28, .28, color, fade);
	star(f, X, Y, Z, .136, 3, fade);
}
function petals(f, u, x, y, z, size, color, seed, small) {
	const n = f.count(small ? 31 : 82), steps = small ? 2 : 4;
	for (let j = 0; j < n; j++) {
		const k = seed + j, angle = turn * j + seed;
		const vertical = 2 * (j + .5) / n - 1, w = sqrt$1(1 - vertical * vertical);
		const dx = w * cos$2(angle), dz = w * sin$2(angle);
		const inner = !small && j % 4 === 0;
		const speed = size * (inner ? .59 : .88 + .21 * f.rand(k));
		const age = u * (inner ? 1.57 : .89 + .28 * f.rand(k + 359));
		if (age >= 1) continue;
		const glint = sin$2(age * 41 + k) ** 2;
		const gain = sat((1 - age) * 3) * (.63 + .37 * glint);
		const shade = inner ? 2 : age > .62 ? "#ffb438" : j % 7 ? color : 3;
		let X, Y, Z;
		for (let i = 0; i <= steps; i++) {
			const v = age * (.37 + .63 * i / steps);
			const d = speed * (1 - Math.exp(-7.6 * v));
			const p = x + dx * d + .08 * v * v * f.wx, q = z + dz * d + .08 * v * v * f.wz;
			const h = y + vertical * d - v * v * size * (.83 + .47 * f.rand(k + 83));
			const alpha = gain * (i / steps) ** 1.6 * sat(h * 3);
			if (i) f.line(X, Y, Z, p, h, q, small ? .011 : .014, shade, alpha);
			X = p;
			Y = h;
			Z = q;
		}
		const point = .016 + .019 * glint, alpha = gain * sat(Y * 3);
		f.gem(X, Y, Z, point, point * (1 + age * 2), point, shade, alpha, 0, 0, 0, small ? "rock" : "crystal");
		if (!small && j % 11 === 0) star(f, X, Y, Z, .053, 3, alpha);
		if (!small && j % 7 === 0) f.fog(X, Y, Z, .18, .18, .18, color, .62 * alpha);
	}
}
function bloom(f, t, index, when, x, h, z, size, color, small = false) {
	const u = (t - when) / (small ? .36 : .68);
	rocket(f, t, when, x, h, z, color);
	if (u < 0 || u >= 1) return;
	const glow = .19 + size * rise(2.4 * u) * .73;
	f.fog(x, h, z, glow, glow, glow, color, .78 * (1 - u) ** 2);
	f.fog(x, h, z, glow * 1.38, glow * 1.38, glow * 1.38, color, .28 * life(u), 1);
	star(f, x, h, z, size * .49, 3, sat(1 - u * 8));
	petals(f, u, x, h, z, size, color, index * 420, small);
}
function festival(f, t, { hit }) {
	bloom(f, t, 0, hit, -1.55, 1.96, .29, 1.88, "#11f8eb");
	bloom(f, t, 1, hit + .049, .08, 2.52, -.72, 2.07, "#8b59ff");
	bloom(f, t, 2, hit + .087, 1.76, 1.86, .31, 1.83, "#ff3159");
	bloom(f, t, 3, hit + .232, -2.14, 2.96, -.13, 1.04, "#ffab2c", true);
	bloom(f, t, 4, hit + .293, 1.73, 3.18, -.34, 1.11, "#369cff", true);
	bloom(f, t, 5, hit + .354, -.14, 1.48, .76, 1.39, "#ffc844", true);
}
const sky = {
	slag,
	mountain,
	sword,
	opal,
	festival
};
//#endregion
//#region src/packs/atlas/impactsStorm.js
const { cos: cos$1, sin: sin$1, PI: PI$1 } = Math;
function needle(f, t, { hit }) {
	const u = remap(t, hit), a = sat(1.3 - 1.4 * u);
	f.fog(0, 3.55, 0, .65, .51, .65, 2, a);
	for (let i = 0; i < 24; i++) {
		const b = turn * i + t * 3, d = (.64 + f.rand(i)) * (1 - .56 * sat(t / hit)) + .84 * u;
		f.fog(d * cos$1(b), 3.49 + .15 * sin$1(b), d * sin$1(b), .52, .32, .49, i % 4 ? "#3452a4" : 1, a * .64, 1);
	}
	for (let i = 0; i < 6; i++) {
		const r = (.4 + i * .22) * (1 - .75 * sat(t / hit)) + .85 * u;
		f.ring(0, 3.32 + i * .091, 0, r, .014, 1, a, .1, .2, 0, t * 12 + i, PI$1 * 1.48);
	}
	f.fog(0, .1, 0, 1.3, .22, 1.3, 1, .45);
	if (!u) return;
	fork(f, t, 0, 3.54, 0, 0, .08, 0, 2, .068, a);
	for (let i = 0; i < 5; i++) {
		const b = i * turn + t * 5;
		fork(f, t, .38 * cos$1(b), 3.54, .38 * sin$1(b), .19 * cos$1(b), .08, .19 * sin$1(b), i % 2 ? 1 : 2, .029, a, i + 7);
		spiral(f, b, 0, 0, .17 + .056 * i, 3.64, 1.39, 1, a * .56);
	}
	f.fog(0, 1.76, 0, .17, 1.9, .17, 1, a);
	for (let i = 0; i < 7; i++) fork(f, t, 0, .07, 0, 1.6 * cos$1(i * turn), .6 * f.rand(i), 1.6 * sin$1(i * turn), 1, .018, a, i);
	debris(f, u);
	ripple(f, u);
}
function spindle(f, t, { hit }) {
	const u = remap(t, hit), a = sat(1.6 - 1.55 * u);
	for (let i = 0; i < 9; i++) {
		let x, y, z;
		for (let k = 0; k <= 25; k++) {
			const v = k / 25, r = .32 + (1 - v) ** 3 * 1.9 + v * v * .34;
			const b = turn * i + t * 11 + v * 5, d = r * (1 - .5 * u);
			const X = d * cos$1(b), Z = d * sin$1(b), Y = .04 + v * (.6 + 3.6 * rise(t / hit));
			if (k) f.line(x, y, z, X, Y, Z, .009, i % 3 ? 2 : 1, a);
			x = X;
			y = Y;
			z = Z;
		}
		if (u) fork(f, t, 0, 3.4, 0, 2 * cos$1(i * turn), 3 + f.rand(i), 2 * sin$1(i * turn), 1, .019, a, i);
	}
	f.fog(0, 1.78, 0, .66, 2, .66, 1, .83 * a, 1);
	for (let i = 0; i < 14; i++) {
		const b = i * turn + t * 6, d = .27 + .29 * f.rand(i);
		f.fog(d * cos$1(b), 1.85, d * sin$1(b), .18, 2.1, .19, i % 2 ? 4 : 1, .82 * a, 1);
		f.line(d * cos$1(b), .03, d * sin$1(b), d * cos$1(b), 3.84, d * sin$1(b), .016, i % 3 ? 2 : 1, a);
	}
	if (u) cloud(f, u, .12, 1, 1);
	f.gem(0, 1.85, 0, .23, 2, .23, 4, a, 0, 0, 0, "orb");
	for (let i = 0; i < 3; i++) ripple(f, (u - i * .18) / .65);
	debris(f, u, 86);
}
function weather(f, t, hit, raining) {
	const u = remap(t, hit);
	cloud(f, .65 + .12 * sin$1(6 * t), 3.12, 1.28, 4);
	for (let i = 0; i < 44; i++) {
		const b = i * turn + t * .34, d = .36 + 2.18 * f.rand(i + 69), h = 3.58 + .39 * f.rand(i + 35);
		const X = d * cos$1(b), Z = d * sin$1(b), r = .62 + .35 * f.rand(i + 97);
		f.fog(X, h, Z, r, r * .79, r, raining ? i % 3 ? "#5973a8" : "#a6bbdf" : i % 4 ? "#3d2539" : "#902233", .92, 1);
		if (i % 4 === 0) f.fog(X, h - .36, Z, .54, .42, .52, 1, .41 + .38 * sin$1(t * 53 + i));
	}
	f.fog(0, 3.38, 0, 2.4, .51, 2, 1, .25 + .18 * sin$1(t * 31), 1);
	const n = raining ? f.count(385) : 0;
	for (let i = 0; i < n; i++) {
		const x = 5 * (f.rand(i) - .5), z = 3.8 * (f.rand(i + 400) - .5), y = 3.48 * (1 - (f.rand(i + 660) + t * 5) % 1);
		f.line(x, y, z, x + .065, y + .44, z, .009, i % 3 ? 2 : 1, .58);
		if (i % 13 === 0) f.fog(x, .07, z, .36, .19, .41, 2, .39, 1);
	}
	for (let i = 0; i < (raining ? 4 : 1); i++) {
		const v = (u - i * .215) * (raining ? 2.45 : 1);
		if (v <= 0 || v >= 1) continue;
		const x = raining ? 1.38 * cos$1(turn * i) : 0, z = raining ? .86 * sin$1(turn * i) : 0;
		const a = life(v) * (.7 + .3 * sin$1(t * 101));
		fork(f, t, 0, 3.55, 0, x, .07, z, 2, .069, a, i);
		for (let j = 0; j < 4; j++) {
			const b = j * turn + t;
			fork(f, t, 1.44 * cos$1(b), 3.61, 1.44 * sin$1(b), x, .07, z, j % 2 ? 1 : 2, .032, a, i + j + 2);
		}
		for (let j = 0; j < 11; j++) {
			const b = j * turn + t * 3, d = rise(v) * 1.12;
			f.fog(x + d * cos$1(b), .17, z + d * sin$1(b), .51, .49, .51, raining ? 2 : 1, a * .69, 1);
		}
		for (let j = 0; j < 4; j++) fork(f, t, x, .07, z, x + 1.25 * cos$1(j * turn), 1 + 2 * f.rand(j), z + sin$1(j * turn), 1, .026, a * .89, j);
		f.fog(x, .34, z, .87, .94, .87, 1, a);
		ripple(f, v, raining ? 1.25 : 2.9, x, z);
		debris(f, v, 39, x, .05, z, raining ? .48 : 1);
	}
	if (!raining) cracks(f, u);
}
const squall = (f, t, s) => weather(f, t, s.hit, true);
const oxblood = (f, t, s) => weather(f, t, s.hit, false);
function nails(f, t, { hit }) {
	const u = remap(t, hit);
	seal(f, t * .3, 0, .04, 0, 1.98, 1, sat(.27 + t * 2));
	f.fog(0, .08, 0, 2, .28, 2, 1, .45, 3);
	for (let i = 0; i < 5; i++) {
		const v = sat((t - i * .091) / .19), b = i * tau / 5, x = 1.53 * cos$1(b), z = 1.53 * sin$1(b), y = .07 + 3.6 * (1 - v * v);
		if (!v) continue;
		f.gem(x, y + .61, z, .093, .65, .093, 2, 1 - u, 0, t * 9, 0);
		f.fog(x, y + .41, z, .18, .64, .18, 1, .8, 2);
		if (v === 1) f.ring(x, .07, z, .36, .013, 2, .89);
		if (!u) continue;
		const h = 4 * rise(2 * u);
		for (let j = 0; j < 3; j++) spiral(f, t * 9 + j * turn, x, z, .26 + j * .067, h, 1.96, j % 2 ? 1 : 2, life(u));
		for (let j = 0; j < 7; j++) {
			const b = turn * j, d = .21 + .28 * f.rand(i * 7 + j);
			f.line(x + d * cos$1(b), .05, z + d * sin$1(b), x + d * cos$1(b), h, z + d * sin$1(b), .011, 1, life(u));
		}
		f.fog(x, h * .5, z, .43, h * .58, .43, 1, life(u));
		fork(f, t, x, h, z, x, 0, z, 2, .035, life(u), i);
		fork(f, t, x + .23, h, z, x - .19, 0, z, 1, .016, life(u), i + 10);
		star(f, x, .14, z, .31, 3, life(u));
	}
}
function cascade(f, t, { hit }) {
	const u = remap(t, hit), a = 1 - rise(u);
	for (let i = 0; i < 5; i++) {
		const h = .29 + i * .79, r = (2.18 - i * .35) * (.44 + .56 * rise(t * 3));
		seal(f, (i % 2 ? 1 : -1) * t * 2, 0, h, 0, r, 1, a);
	}
	const h = 3.82 * rise((t - .25) / (hit - .25));
	f.fog(0, 3.7 - h * .5, 0, .44, .27 + h * .57, .44, 1, .96 * a);
	if (h) f.line(0, 3.78, 0, 0, 3.78 - h, 0, .047, 2, a);
	const stars = u ? 0 : f.count(48);
	for (let i = 0; i < stars; i++) {
		const d = (1.87 * f.rand(i) + .51) * (1 - sat(t / hit)), b = i * turn + t * 6;
		star(f, d * cos$1(b), 3.7 * (1 - t / hit) * f.rand(i + 64), d * sin$1(b), .035 + .067 * f.rand(i + 31), f.hue(f.rand(i)), a);
	}
	if (!u) return;
	cloud(f, u, .17, 1.15);
	billows(f, u, 0, .05, 0, 1.94, 28);
	f.fog(0, .59, 0, 2 * rise(u), 1.42, 2 * rise(u), 2, life(u));
	ripple(f, u);
	debris(f, u, 155, 0, .13, 0, 1.24);
}
function procession(f, t, { hit }) {
	const u = remap(t, hit), x = 3.35 * rise(.88 * u) - 1.72, z = .77 * u - .46;
	seal(f, t * 3, -1.72, .05, -.46, 1.1, 1, 1 - u);
	cracks(f, t * .8, 6, -1.72, -.46, .65);
	for (let i = 0; i < 13; i++) {
		const v = u - i / 15;
		if (v <= 0) continue;
		const X = 3.35 * rise(.88 * i / 15) - 1.72, Z = .77 * i / 15 - .46;
		f.fog(X, .21, Z, .42, .52, .52, 1, 1 - v, 2);
		f.line(X, .03, Z, X + f.rand(i) - .5, .04, Z + 1.2 * (f.rand(i + 60) - .5), .035, 1, 1 - v);
	}
	const h = .22 + 3.47 * rise(t / hit) * (1 - u ** 4);
	f.fog(x, h * .48, z, .79, h * .62, .79, 1, 1, 2);
	for (let i = 0; i < 36; i++) {
		const b = i * turn + t * 7, d = .43 + .19 * sin$1(i + 6 * t);
		f.fog(x + d * cos$1(b), h * i / 36, z + d * sin$1(b), .29, .79, .29, i % 2 ? 1 : "#e9250c", .91, 2, .31 * sin$1(b), 0, -.31 * cos$1(b));
	}
	f.fog(x, h * .4, z, .34, h * .49, .34, 2, .96);
	for (let i = 0; i < 3; i++) {
		let X, Z;
		for (let j = 0; j < 43; j++) {
			const b = t * 14 + i * tau / 3 + j * .26, d = .48 + .16 * sin$1(j * .27 + i);
			const p = x + d * cos$1(b), q = z + d * sin$1(b);
			if (j) f.line(X, h * (j - 1) / 42, Z, p, h * j / 42, q, .027, 2, .88);
			X = p;
			Z = q;
		}
	}
	debris(f, u, 57, x, .02, z, .76);
}
const storms = {
	needle,
	spindle,
	oxblood,
	squall,
	nails,
	cascade,
	procession
};
//#endregion
//#region src/packs/atlas/impacts.js
const { cos, sin, PI, max, sqrt } = Math;
function orrery(f, t, { hit }) {
	const u = remap(t, hit), q = sat(t / hit), collapse = 1 - q ** 3;
	const r = .31 + .41 * q + u * .44;
	for (let i = 0; i < 88; i++) {
		const a = turn * i + t * 9, b = 2 * i / 88 - 1, d = (1.74 + .53 * f.rand(i)) * collapse + rise(u) * 2.59;
		const w = d * sqrt(1 - b * b), x = w * cos(a), z = w * sin(a), y = 1.66 + b * d;
		f.gem(x, y, z, .026, .072, .026, i % 3 ? 2 : "#a787ff", 1 - u * u, a, t * 9, b);
		if (i % 4 === 0) f.fog(x, y, z, .18, .18, .18, 1, .6 * (1 - u));
	}
	f.fog(0, 1.66, 0, r, r, r, 2, .81 * (1 - .83 * u));
	for (let i = 0; i < 5; i++) {
		const d = (1.34 + .16 * i) * collapse + .06;
		f.ring(0, 1.66, 0, d, .012, 2, 1 - rise(u), .33 + i * .51, t * 4 + i, .1);
	}
	for (let i = 0; i < 38; i++) {
		const b = turn * i + t * 9, d = (.78 + 1.48 * f.rand(i)) * collapse + 2.39 * rise(u);
		const p = f.rand(i + 60) * 2 - 1, w = d * sqrt(1 - p * p);
		star(f, w * cos(b), 1.66 + d * p, w * sin(b), .033 + .11 * f.rand(i + 220), i % 3 ? 2 : 1, 1 - u * u);
	}
	rays(f, u, 0, 1.66, 0, 2.77, 2, 117);
	if (u) f.fog(0, 1.66, 0, 2.33 * rise(u), .22, 2.33 * rise(u), 1, life(u), 3, .25, .33, .31);
}
function airburst(f, t, { hit }) {
	const u = remap(t, hit), r = .21 + .44 * sat(t / hit) + .59 * rise(u);
	f.fog(0, 1.76, 0, r, r, r, 1, 1 - u, 2);
	if (!u) return;
	billows(f, u, 0, 1.26, 0, 1.14, 31, true);
	embers(f, u, 0, 1.34, 0, 1.58);
	for (let i = 0; i < 10; i++) {
		const b = turn * i, h = 2.8 * (f.rand(i) - .41), d = 1.35 + 1.24 * f.rand(i + 9);
		for (let j = 0; j <= 7; j++) {
			const v = u * j / 7, l = d * rise(v), y = 1.74 + h * v - v * v * 1.67, w = .31 + .22 * u - .021 * j;
			const heat = j === 7 && u < .72;
			f.fog(l * cos(b), y, l * sin(b), w, w, w, heat ? 1 : "#5b4647", .96 - u * .62, heat ? 2 : 1);
		}
	}
	rays(f, u, 0, 1.76, 0, 2.31);
}
function cross(f, t, { hit }) {
	const u = remap(t, hit), r = .19 + sat(t / hit) * .41 + .56 * rise(u);
	f.fog(0, 1.55, 0, r, r, r, 2, .99 * (1 - u), 2);
	for (let i = 0; i < 4; i++) {
		const a = PI * (.25 + i * .5), x = cos(a), y = sin(a), z = i % 2 ? .42 : -.42;
		const n = f.count(37);
		for (let j = 0; j < n; j++) {
			const k = i * 200 + j, d = (1.19 + 1.19 * f.rand(k)) * (1 - sat(t / hit) + rise(u));
			const q = .31 * (f.rand(k + 100) - .5) * d;
			f.line(d * x, 1.55 + d * y, d * z, (d + .15) * x + q, 1.55 + (d + .15) * y - q, d * z + q, .011, i % 2 ? 1 : 2, .93 - u * .82);
		}
		f.fog(r * x, 1.55 + r * y, r * z, .32, r, .31, 1, .69, 2, 0, 0, a - PI * .5);
	}
	if (!u) return;
	cracks(f, u);
	ejecta(f, u, .86);
	billows(f, u, 0, .43, 0, 1.37, 25);
	cloud(f, u, .12, 1, "#755861");
	debris(f, u);
}
function avalanche(f, t, { hit }) {
	const u = remap(t, hit), d = rise(t / hit) * .38 + 1.51 * rise(u);
	for (let i = 0; i < 30; i++) {
		const b = i * turn, v = i / 30, k = (1 - v * .74) * d, h = .12 + v * d * 1.44 + u * .61;
		const r = .29 + .5 * rise(u) + .17 * f.rand(i), cool = sat(u * 2.41 - v * .94);
		const x = k * cos(b), z = k * sin(b);
		f.fog(x, h, z, r, r, r, 1, 1 - cool, 2);
		f.fog(x, h, z, r, r, r, "#806264", cool * sat(2.28 + v - 2.6 * u), 1);
		if (i % 3 === 0) f.fog(x, h, z, r * .82, r * .74, r * .82, 2, .63 * (1 - cool));
	}
	for (let j = 0; j < 35; j++) {
		const a = turn * j, roll = 8 * u + .3 * j, x = (j / 17 - 1) * 2.71 * rise(u * 2);
		const w = .36 + .43 * f.rand(j + 572);
		const z = .37 * sin(a) + .52 * cos(roll), y = .17 + .49 * (1 + sin(roll));
		f.fog(x, y, z, w, w, w, "#381e29", .85, 1);
		f.fog(x, y * .7, z + .38, w * .89, w * 1.14, w, 1, .97 * (1 - u * u), 2);
		f.fog(x, .11, z + .55, w, .15, w, 2, .73 * (1 - u), 0);
	}
	embers(f, u, 0, .08, 0, 2.14);
	ripple(f, u);
	debris(f, u, 60);
}
function talons(f, t, { hit }) {
	const u = remap(t, hit);
	f.fog(0, .84, 0, 1.52, .88, 1.52, 4, .83, 1);
	f.fog(0, .47, 0, 1.72, .44, 1.72, 2, .14, 3);
	for (let i = 0; i < 8; i++) {
		const b = i * tau / 8, h = .63 + f.rand(i) * 1.89;
		let x, y, z;
		for (let j = 0; j <= 32; j++) {
			const v = j / 32, w = v * rise(t / hit), a = b + .94 * w + u;
			const d = .12 + w * (1.71 + u * .96);
			const X = d * cos(a), Y = .38 + h * sin(w * PI * .88), Z = d * sin(a);
			if (j) {
				const r = .008 + sin(v * PI) * (.072 + .079 * f.rand(i)) * (1 - u);
				f.gem(X, Y, Z, r * 1.22, r, r, 4, 1 - u * u, 0, 0, 0, "rock");
				f.line(x, y + r, z, X, Y + r, Z, .016, 3, 1 - u);
				f.line(x, y - r, z, X, Y - r, Z, .011, "#916096", 1 - u);
				f.line(x * .91, y * .96, z * .91, X * .91, Y * .96, Z * .91, .006, 2, 1 - u);
			}
			x = X;
			y = Y;
			z = Z;
		}
	}
}
function monochrome(f, t, hit, echo) {
	const u = remap(t, hit), v = echo ? remap(t, .66) : 0;
	const flash = echo ? max(life(u * 2), life(v)) : life(u);
	const r = .31 + 1.09 * (1 - sat(t / hit)) + .88 * flash;
	f.fog(0, 1.48, 0, r, r, r, 3, .44 + .56 * flash, 3);
	f.fog(0, 1.48, 0, r * .91, r * .91, r * .91, 4, .93, 1);
	f.gem(0, 1.48, 0, .37, .37, .37, 4, .95, t * 3, t * 4, .31, echo ? "box" : "orb");
	if (echo) {
		rays(f, u * 2, 0, 1.48, 0, 3.15, 1, 95);
		const d = .45 + 1.19 * flash;
		f.gem(0, 1.48, 0, d * .64, d * .64, d * .64, 4, .98, 0, 0, 0, "orb");
		for (let j = 0; j < 3; j++) f.ring(0, 1.48, 0, d * (.77 + .08 * j), .014 + .008 * j, 3, .88, PI * .49 + j * .16, .23, t * 4 + j, t * 8 + j * 2, 4.7);
		for (let j = 0; j < 41; j++) {
			const a = j * turn + u * .44, k = d * (.71 + .28 * f.rand(800 + j));
			f.gem(k * cos(a), 1.48 + k * sin(a), .31 * sin(a * 5), .084, d * (.21 + .42 * f.rand(j + 43)), .07, 4, .97, 0, .1, a - PI * .44);
		}
	} else {
		const tip = -3.1 + 6.6 * rise(t / (hit * 1.42));
		for (let j = 0; j < 5; j++) {
			const x = tip - .57 * j, y = 1.48 + .23 * x, z = -.14 * x;
			f.line(x, y, z, x - .83, y - .19, z + .116, .022 * (5 - j), j ? 1 : 3, 1 - u * u);
			const d = (.16 + .125 * j) * (.45 + flash);
			f.ring(x, y, z, d, .016, 3, 1 - u, 0, .14, PI * .5 + .23);
		}
		for (let j = 0; j < 123; j++) {
			const a = j * turn, spread = (.65 + 1.13 * f.rand(j + 34)) * rise(u);
			const x = (f.rand(j) - .38) * 5.45 * rise(u), y = 1.48 + .23 * x + cos(a) * spread, z = sin(a) * spread - .14 * x;
			f.line(x, y, z, x - .16 - .75 * f.rand(j + 56), y - .09, z + .07, .006 + .013 * f.rand(j + 110), j % 3 ? 3 : 1, life(u));
		}
	}
	for (let i = 0; i < (echo ? 49 : 23); i++) {
		const b = i * turn, d = .71 + 2.35 * rise(u) * f.rand(i);
		const x = d * cos(b), y = d * sin(b), z = 2.1 * f.rand(i + 166) - 1.05;
		f.line(x * .56, 1.48 + y * .56, z * .58, x, 1.48 + y, z, .014, 3, flash);
		f.gem(x, 1.48 + y, z, .04, .68, .038, 4, flash, 0, 0, b - PI * .5);
	}
	if (v) rays(f, v, 0, 1.48, 0, 3.33, 3, 84);
	for (let i = 0; i < 68; i++) {
		const a = i * turn, d = .23 + (.63 + 1.95 * f.rand(i)) * rise(u);
		const x = d * cos(a), y = 1.48 + d * sin(a), z = 2.26 * (f.rand(i + 77) - .5);
		if (i % 4 === 0) star(f, x, y, z, .17, 3, .28 + .72 * flash);
		else f.gem(x, y, z, .045, .58 * flash, .046, 4, flash, 0, 0, a - PI * .5);
	}
}
const punch = (f, t, s) => monochrome(f, t, s.hit, true);
const puncture = (f, t, s) => monochrome(f, t, s.hit, false);
//#endregion
//#region src/packs/atlas/runtime.js
const painters = {
	flight: painters$4,
	fields: painters$3,
	air: painters$2,
	impacts: {
		...sky,
		...ground,
		...storms,
		...volleys,
		orrery,
		airburst,
		cross,
		avalanche,
		talons,
		punch,
		puncture
	}
};
const groundPaints = /* @__PURE__ */ new Set([
	"meadow",
	"wake",
	"bank",
	"lens",
	"dunes",
	"venom"
]);
const widePaints = /* @__PURE__ */ new Set([
	"mountain",
	"sword",
	"slag",
	"quills",
	"rime",
	"squall",
	"march",
	"cascade",
	"nails",
	"sovereign",
	"fetters",
	"festival",
	"avalanche",
	"breaker",
	"tremor",
	"wake",
	"deflect"
]);
function render(group, r) {
	const study = atlas[r.variant ?? 0];
	if (study.paint === "roses" && !r.mini) {
		const roses = createRoses(group, r);
		return (seconds, wx, wz) => roses(Math.max(0, Math.min(1, seconds / (r.duration || 3))), wx, wz);
	}
	const draw = painters[study.family][study.paint];
	const frame = brush(group, r, r.mini ?? shapes[r.variant ?? 0]);
	const field = !r.mini && study.family === "fields" ? installFields(group, r, study) : null;
	const stars = study.paint === "crucible" && !r.mini ? stardust(group, r, frame.rand) : null;
	const steer = !r.mini && (study.paint === "wake" || study.paint === "deflect") ? pointerTrack(group, frame, study.paint === "wake") : null;
	const layer = r.mini ? isolate(frame, r.mini) : frame;
	return (seconds, wx = 0, wz = 0) => {
		const t = Math.max(0, Math.min(1, seconds / (r.duration || 3)));
		const start = r.miniFrom ?? 0, end = r.miniTo ?? 1;
		const phase = r.mini ? start + (end - start) * t : atlasTime(study, t);
		steer?.(seconds);
		frame.begin(t, wx, wz, 1, phase, stars ? .01 : .06);
		if (t > 0 && t < 1) draw(layer, phase, study);
		frame.end();
		stars?.(phase * 21, wx, wz);
		field?.(phase, wx, wz);
	};
}
function frame(s, t) {
	const { type, family, paint } = atlas[s.variant ?? 0];
	if (paint === "crucible" && !s.mini) return starCamera(s, t);
	const ground = groundPaints.has(paint) || type === "ground-mark" || type === "seal" || type === "growth";
	const elevation = paint === "furrows" ? .39 : paint === "roses" ? .58 : ground ? .65 : type === "slash" || type === "trail" ? .45 : family === "flight" ? .24 : family === "impacts" ? .36 : .29;
	const yaw = (paint === "furrows" ? -.75 : .21) + (s.viewMode === "normal" ? 0 : .26 * Math.sin(t * (paint === "roses" ? 2 * Math.PI : 5)) * (s.travel ?? 1));
	const y = paint === "festival" ? 2.17 : paint === "breaker" || paint === "tremor" ? 1.02 : paint === "roses" ? 1.57 : paint === "furrows" ? 1.04 : ground ? .78 : 1.55;
	const wide = widePaints.has(paint);
	const d = (paint === "roses" ? 6.45 : paint === "furrows" ? 8.1 : wide ? 9.25 : type === "projectile" ? 6.2 : family === "impacts" ? 7.75 : family === "flight" ? 6.6 : 6.96) * Math.max(1, s.girth ?? 1, s.stretch ?? 1);
	const radius = d * Math.cos(elevation);
	const x = paint === "furrows" ? -.75 * (1 - t) ** 2 : 0;
	return {
		eye: [
			x + radius * Math.sin(yaw),
			y + d * Math.sin(elevation),
			radius * Math.cos(yaw)
		],
		aim: [
			x,
			y,
			0
		],
		lens: 42,
		bank: 0,
		rush: 0,
		half: d * Math.tan(21 * Math.PI / 180),
		fitAspect: 1.28
	};
}
var runtime_default = definePackRuntime({
	key: "atlas",
	kinds: [defineRuntime({
		kind: "atlas",
		render,
		camera: {
			story: true,
			rail: true,
			frame,
			overview: (s) => frame({
				...s,
				travel: 0
			}, 0),
			shots: (s) => s.phases ?? [[0, "Establish"]],
			cuts: () => []
		},
		loopRestart: true
	})]
});
//#endregion
export { runtime_default as default, painters, render };
