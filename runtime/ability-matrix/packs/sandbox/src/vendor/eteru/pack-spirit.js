/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { t as gestureWindows } from "./catalog3.js";
import { t as spirit$1 } from "./spirit.js";
import * as T from "three";
//#region src/packs/spirit/motifs.js
function sevenShores(group, r, uniforms) {
	const pos = [];
	const corner = (i, z) => [
		Math.sin(i * Math.PI * 2 / 7),
		Math.cos(i * Math.PI * 2 / 7),
		z
	];
	for (let i = 0; i < 7; i++) {
		const a = corner(i, 1), b = corner(i + 1, 1), c = corner(i, -1), d = corner(i + 1, -1);
		pos.push(0, 0, -1, ...c, ...d, ...a, ...b, ...c, ...b, ...d, ...c, 0, 0, 1, ...b, ...a);
	}
	const geo = new T.BufferGeometry();
	geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
	const mat = fxMaterial({
		transparent: true,
		depthWrite: false,
		forceSinglePass: true,
		side: T.DoubleSide,
		uniforms,
		fragmentChunks: ["hash21_h", "noise2d"],
		vertex: `
      uniform float age;
      varying vec3 local;
      void main(){
        float lock=smoothstep(.04,.31,age);
        float release=smoothstep(.77,1.,age);
        float radius=2.49*lock*(1.-release);
        local=position;
        vec3 p=vec3(position.xy*radius,position.z*.78*lock);
        p.y+=2.53;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
		fragment: `
      uniform float age,time,mode;
      uniform vec3 lo,mid,hi;
      varying vec3 local;
      float line(float d,float w){
        float aa=clamp(.65*fwidth(d),.001,.036);
        return 1.-smoothstep(w-aa,w+aa,abs(d));
      }
      void main(){
        vec2 p=local.xy;
        float z=local.z;
        float a=atan(p.x,p.y+.00001),radius=length(p);
        float slice=.897597901;
        float angle=mod(a,slice)-.5*slice;
        float edge=.90096887-radius*cos(angle);

        float facet=step(.999,abs(z));
        float coast=mix((1.-abs(z))*.21,edge,facet);
        float enamel=line(coast-.015,.011)+.81*line(coast-.081,.004);
        float relief=line(coast-.043,.014)*smoothstep(.59,.78,cos(14.*a));
        float marks=line(coast-.053,.012)*line(sin(a*49.),.19);
        float studs=line(abs(angle)-.445,.029)*line(coast-.055,.053);
        float frame=max(enamel,marks+relief+studs);
        float t=time+.47*z;
        float winding=1.89*log(radius+.16)-t*1.17;
        vec2 whorl=vec2(cos(a+winding),sin(a+winding))*radius;
        float f=noise(whorl*5.7+z*2.7-t*.59);
        float g=noise(whorl*12.7+f*1.58+t*.34);
        float micro=${r.lod >= 2 ? "g" : "noise(whorl*39.+g*2.67+f*4.-t)"};
        float liquid=.49*f+.32*g+.19*micro;
        float spiral=sin(4.*a+8.9*log(radius+.146)-t*3.1+2.56*liquid);
        float peak=smoothstep(.73,1.,spiral);
        float foam=smoothstep(.58,.85,liquid+.18*peak+.11*smoothstep(.4,.96,radius));
        float light=pow(max(0.,spiral),8.)*(.25+.75*micro);
        float fill=smoothstep(.08,.44,age)*(1.-smoothstep(.63,.98,age));
        float level=.19+1.04*(2.*fill-1.)+.16*sin(4.5*p.x-3.*t)+.27*(f-.5);
        float body=1.-smoothstep(level-.044,level+.012,p.y);
        vec3 water=mix(lo*.47,mid,.074+.48*liquid+.24*peak);
        water+=hi*(foam*.79+light*.43)*(.45+.55*g);
        water*=.13+.84*smoothstep(.02,.7,radius);
        water+=hi*(.67*line(p.y-level,.017)+.31*line(radius-.17-.047*spiral,.014));
        water*=.63+.37*facet;
        float rim=exp(-19.*abs(coast));
        float opacity=.11+body*.74+.48*rim+frame;
        vec3 col=mix(lo,water,body)+mid*(.135+rim*.72);
        col+=hi*(frame*(1.73+.55*sin(a*7.+t*4.))+.18*rim);
        if(mode==3.)col=floor(col*5.+.5)/5.;
        float fade=smoothstep(.06,.27,age)*(1.-smoothstep(.79,.98,age));
        gl_FragColor=vec4(col,fade*min(1.,opacity));
      }`
	});
	const seal = new T.Mesh(geo, mat);
	seal.name = "Seven shores";
	seal.frustumCulled = false;
	seal.renderOrder = 5;
	group.add(seal);
}
function spiritMotif(group, r, uniforms, api) {
	const { stroke, ellipse, radial, burst, flash, particle, spin, random, jitter, window } = api;
	const { PI, cos, sin } = Math, tau = 2 * PI;
	const point = (a, d, z = 0) => [
		cos(a) * d,
		sin(a) * d,
		z
	];
	const quality = Math.min(1, r.density ?? 1);
	const wake = r.scaleTag === "epic" ? 2.74 : r.scaleTag === "medium" ? 2.16 : 1.75;
	for (let i = 0; i < 94 * quality; i++) {
		const a = random() * tau, h = jitter() * 1.34, d = (.56 + .61 * random()) * wake;
		const birth = .04 + random() * .68;
		particle(spin([
			cos(a) * d,
			h,
			sin(a) * d * .67
		]), [
			.28 * cos(a),
			.28 + random() * .73,
			.28 * sin(a)
		], birth, .16 + .23 * random(), .006 + .011 * random(), 0, .47);
	}
	if (r.motif === "seven-shores") {
		sevenShores(group, r, uniforms);
		window(.13, .74);
		radial(7, (a, i) => {
			const x = sin(a) * 2.46, y = cos(a) * 2.46 + .07;
			for (const s of [-1, 1]) ellipse(.131, .131, .8 * s, .045, 1, i * .011, x, y);
			stroke((t) => [
				x,
				y,
				1.7 * t - .85
			], .09, 1, .08, 18);
			flash([
				x,
				y,
				.87
			], .76, .18 + .024 * i);
			burst([
				x * .89,
				y * .89,
				.84
			], 17, 4, .27 + .018 * i, .84);
		});
		for (let i = 0; i < 4; i++) stroke((t) => {
			const a = i * PI / 2 + t * 7.14, d = 2 - 1.74 * t;
			return [
				cos(a) * d,
				sin(a) * d,
				.79 + .33 * sin(t * PI)
			];
		}, .04, 1, .048 * i, 87, 0, .35);
		window(.38, .57);
		for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
			stroke((t) => [
				s * (1.62 + 1.53 * t - .16 * i),
				-.86 + t * (3.74 - .34 * i) - 3.36 * t * t,
				.77 + 1.18 * t
			], .12 - .018 * i, i % 2, .034 * i, 40);
			burst([
				s * (2.37 - i * .14),
				.09 - i * .17,
				1.4
			], 27, 4, .42, 1.26);
		}
		for (let j = 0; j < 3; j++) ellipse(2.9 - j * .37, .07, 0, .049, 1, .068 * j, 0, -2.36, 2.14 - .21 * j);
	} else if (r.motif === "blooming-blades") {
		window(.135, .74);
		radial(11, (a, i) => {
			const path = (t, off) => {
				const arc = a - .52 + 1.37 * t, dist = .16 + 2.61 * t;
				return [
					cos(arc) * dist - sin(arc) * off,
					sin(arc) * dist * .89 + cos(arc) * off,
					.46 + 1.15 * sin(PI * t + a * 2)
				];
			};
			stroke((t) => path(t, 0), .32, 0, .016 * i, 67, .16);
			stroke((t) => path(t, .25 * sin(PI * t)), .041, 1, .016 * i, 55, .16);
			burst(path(.84, 0), 11, 4, .41 + .013 * i, 1.76);
		});
		for (let i = 0; i < 158 * quality; i++) {
			const a = random() * tau;
			particle(spin(point(a, .81 + 2.24 * random(), jitter() * 1.27)), [
				cos(a) * 1.12,
				-.5 - .85 * random(),
				sin(a)
			], .36 + .32 * random(), .28 + .26 * random(), .037 + .083 * random(), 4, random());
		}
	} else if (r.motif === "mist-blade") {
		window(.16, .76);
		for (let s of [-1, 1]) for (let j = 0; j < 5; j++) stroke((t) => [
			6.15 * t - 3.08,
			s * (1.13 + .117 * j) * sin(PI * t),
			.41 * j - .81
		], j === 0 ? .27 : .039, j % 2, j * .037, 64);
		radial(42, (a, i) => {
			const d = .84 + random() * .29;
			stroke((t) => point(a + .12 * t, .35 + (d - .35) * t, .38 + .39 * sin(PI * t)), i % 3 ? .042 : .069, i % 3 ? 0 : 1, .096 + i * .002, 18);
		});
		ellipse(1.02, 1.02, .52, .094, 1, .13);
		ellipse(.21, .76, .76, .19, 2, .18);
		for (let i = 0; i < 69 * quality; i++) {
			const x = 3.1 * jitter(), y = 1.69 * jitter();
			particle(spin([
				x,
				y,
				.41 * jitter()
			]), [
				.28 * x,
				.18 * y + .4,
				.4 * jitter()
			], .024 + .42 * random(), .38 + .28 * random(), .61 + .82 * random(), 3, random());
		}
		window(.49, .49);
		for (let j = -1; j <= 1; j++) stroke((t) => [
			.076 * j,
			2.89 - 5.22 * t,
			.96 + .23 * t
		], j === 0 ? .105 : .022, 1, .018 * (j + 1), 32);
		burst([
			0,
			-2.26,
			1.21
		], 137, 0, .49, 2.3);
		flash([
			0,
			-2.25,
			1.23
		], 1.53, .5);
	} else if (r.motif === "breath-edge") {
		window(.17, .79);
		for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
			const f = i / 8;
			stroke((t) => {
				const a = t * 5.27 + .54 * f, d = (1 - .77 * t) * (.92 + .36 * f);
				return [
					s * (3.32 * t + .14),
					s * d * sin(a) + s * (.12 + f * .79),
					d * cos(a) * 1.71 + f * .65
				];
			}, i % 4 === 0 ? .19 : .042, i % 4 === 0 ? 0 : 1, .021 * i, 62, .13, .86);
		}
		for (const s of [-1, 1]) burst([
			s * 2.21,
			.13 * s,
			.83
		], 83, 0, .37, 1.36);
		flash([
			0,
			0,
			.53
		], 1.29, .26);
	} else if (r.motif === "burial-of-the-sun") {
		window(.04, .76);
		for (let i = 0; i < 6; i++) ellipse(1.19 + i * .109, 1.19 + i * .109, .12 * i, .145, i % 2, .017 * i, 0, .84, .42);
		radial(28, (a, i) => {
			stroke((t) => {
				const b = a - .67 * t, d = 1.28 + t * (.81 + .55 * sin(i * 1.69));
				return [
					d * cos(b),
					.88 + d * sin(b) * .74,
					.22 + t * 1.32
				];
			}, i % 3 ? .094 : .23, i % 3 ? 1 : 0, .009 * i, 49, -.51);
		});
		flash([
			0,
			.81,
			.76
		], 2.96, .21);
		window(.28, .65);
		radial(19, (a, i) => {
			stroke((t) => [
				(1.66 + .78 * t) * cos(a + 1.37 * t),
				1.25 - 3.58 * t,
				1.67 * sin(a + 1.37 * t)
			], .082, i % 2, .008 * i, 36, 0, .64);
			burst([
				2.35 * cos(a),
				-2.22,
				1.91 * sin(a)
			], 17, 2, .37, 1.07);
		});
		flash([
			0,
			-2.24,
			0
		], 3.24, .43);
		burst([
			0,
			-2.24,
			0
		], 163, 0, .42, 3.54);
	}
}
//#endregion
//#region src/packs/spirit/index.js
function spirit(group, r, extras) {
	return spirit$1(group, r, extras, {
		windows: gestureWindows(r),
		motif: spiritMotif,
		main: true
	});
}
//#endregion
//#region src/packs/spirit/runtime.js
var runtime_default = definePackRuntime({
	key: "spirit",
	kinds: [defineRuntime({
		kind: "spirit",
		render: spirit,
		camera: { rig: "edge" }
	})]
});
//#endregion
export { runtime_default as default };
