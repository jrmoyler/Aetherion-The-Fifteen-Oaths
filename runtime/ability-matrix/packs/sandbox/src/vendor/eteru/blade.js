/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { M as sq, m as grain, r as fxMaterial } from "./material.js";
import { r as lcg } from "./rng.js";
import { t as playBlade } from "./bladeScore.js";
import { i as buildGeometry } from "./ribbon.js";
import "./geometry.js";
import { r as voxelNoise, t as contactVolume } from "./spatial.js";
import { i as uniform, n as mountProfile } from "./profileBatch.js";
import * as T from "three";
//#region src/effects/collections/bladeImpacts.js
const { sin: sin$1, cos: cos$1, sqrt, max: max$1, pow: pow$1, PI: PI$1 } = Math, tau$1 = 2 * PI$1;
const zero = [
	0,
	0,
	0
];
const shardFaces = [
	0,
	1,
	2,
	0,
	2,
	3,
	0,
	3,
	1,
	4,
	1,
	3,
	4,
	3,
	2,
	4,
	2,
	1
];
function bladeParticles$1({ accent, film, real, rnd }) {
	const sprites = {
		p: [],
		uv: [],
		vel: [],
		span: [],
		info: [],
		i: []
	};
	const chips = {
		p: [],
		v: [],
		s: [],
		b: [],
		i: []
	};
	const seed = rnd();
	function shard(origin, velocity, start, life, size, phase) {
		const first = chips.p.length / 3, h = accent === 4 ? 2.16 : 1.04 + phase * .84;
		for (let i = 0; i < 5; i++) {
			chips.p.push(origin[0], origin[1], origin[2]);
			chips.v.push(velocity[0], velocity[1], velocity[2]);
			chips.s.push(start, life, size, phase);
		}
		chips.b.push(.13, h, .15, 1, -.14, .42, .43, .17, -.87, -.81, .03, -.21, -.33, -.77, .16);
		for (const index of shardFaces) chips.i.push(first + index);
	}
	function emitter(type) {
		const solid = type === 2 && (film || real);
		return function particle(origin, velocity, start, life, size, weight = 1) {
			const phase = rnd(), rotation = rnd();
			if (solid) return shard(origin, velocity, start, life, size, phase);
			const first = sprites.p.length / 3;
			for (let i = 0; i < 4; i++) {
				sprites.p.push(origin[0], origin[1], origin[2]);
				sprites.vel.push(velocity[0], velocity[1], velocity[2]);
				sprites.span.push(start, life, type, size);
				sprites.info.push(phase, rotation, weight, seed);
			}
			sprites.uv.push(-1, -1, 1, -1, 1, 1, -1, 1);
			sprites.i.push(first, first + 1, first + 2, first, first + 2, first + 3);
		};
	}
	return {
		sprites,
		chips,
		spark: emitter(0),
		dust: emitter(1),
		shard: emitter(2),
		streak: emitter(3),
		flash: emitter(4),
		ring: emitter(5),
		flare: emitter(6),
		pulse: emitter(7),
		glow: emitter(8)
	};
}
function bladeImpacts(context, particles, trace) {
	const { rnd, random, shape, unshape, nearest, accent, mirror, arcFlash, spirit, real, paint, ink, density } = context;
	const contacts = [];
	const gravity = [
		1,
		1.1,
		1,
		1.22,
		.97,
		.94,
		1.3,
		1,
		.94,
		1.1
	][accent];
	const strongStone = accent === 3 && !arcFlash;
	function spray(at, o, power, axis, ground, strength) {
		const mult = density * power * (real ? .72 : paint ? .76 : ink ? .42 : 1.04);
		for (let i = 0; i < Math.ceil((arcFlash ? 79 : 98) * mult); i++) {
			const a = rnd() * tau$1, l = pow$1(rnd(), .71);
			const ny = ground ? random(.09, 1) : random(-.83, 1);
			const R = sqrt(max$1(0, 1 - ny * ny)), speed = (1.34 + 5.51 * l) * sqrt(power);
			const velocity = [
				cos$1(a) * R * speed + axis[0] * 2.62 * mirror,
				ny * speed + axis[1] * 2.36 + (ground ? 1.46 : 1.12),
				sin$1(a) * R * speed * .69 + axis[2]
			];
			const t = at + pow$1(rnd(), 3) * .061, d = random(.14, .41) * gravity;
			particles.spark(o, velocity, t, d, random(.009, .029) * (ink ? 1.58 : 1), random(.7, 1.37));
		}
		for (let i = 0; i < Math.ceil((ground ? 20 : 7) * mult * (strongStone ? 1.57 : 1)); i++) {
			const a = tau$1 * rnd(), v = random(1.3, 4) * power;
			const u = ground ? random(1.1, 5.3) : random(.6, 2.7);
			const radius = random(.026, .093) * power * (strongStone ? 1.32 : 1);
			particles.shard(o, [
				cos$1(a) * v + axis[0] * mirror,
				u,
				sin$1(a) * v * .63
			], at + random(0, .058), random(.25, .55), radius, random(.63, 1.09));
		}
		const smoke = ground ? 25 : arcFlash ? 7 : 13;
		for (let i = 0; i < Math.ceil(smoke * max$1(.5, mult)); i++) {
			const a = tau$1 * rnd(), speed = random(.82, 3.8) * sqrt(power);
			particles.dust(o, [
				cos$1(a) * speed + axis[0] * mirror,
				ground ? random(.41, 2.1) : random(-.6, .93),
				sin$1(a) * speed * .85
			], at + random(-.01, .082), random(.25, .59), random(.31, .77) * (strongStone ? 1.22 : 1) * strength, ground ? 1 : .64);
		}
	}
	function cracks(at, point, power, ground, strong) {
		if (ground && power > .66) {
			const count = 3 + Math.floor(6 * power);
			for (let n = 0; n < count; n++) {
				const a = tau$1 * n / count + random(-.14, .14), l = random(.74, 1.96) * sqrt(power);
				trace(at, .102, .016 + power * .027, (f) => {
					const u = l * f, s = a + .15 * sin$1(16 * f + 2.6 * n);
					return [
						point[0] + u * cos$1(s),
						.038,
						point[2] + u * sin$1(s)
					];
				}, {
					role: 3,
					decay: .47,
					count: 12
				});
			}
		}
		if (strong && arcFlash || spirit || ink) {
			const n = ink ? 17 : 11;
			for (let i = 0; i < n; i++) {
				const a = tau$1 * (i + rnd() * .44) / n, size = random(.67, 1.96) * power;
				trace(at - .001, .105, random(.018, .054) * (ink ? 1.63 : 1), (u) => {
					const l = (.16 + .84 * u) * size;
					return [
						point[0] + cos$1(a) * l,
						point[1] + (ground ? Math.abs(sin$1(a)) : sin$1(a)) * l,
						point[2] + .16 * u
					];
				}, {
					role: 2,
					decay: .17,
					count: 5
				});
			}
		}
	}
	function hit(at, point = [
		0,
		2.14,
		0
	], power = 1, axis = zero, ground = point[1] < .35) {
		const binding = nearest(at);
		if (binding) {
			point = unshape(binding.sample(.5, .86));
			if (ground) point[1] = .035;
		}
		const o = shape(point), strong = power > 1.18;
		contacts.push({
			at,
			point: o,
			power,
			ground
		});
		const strength = power * (real ? .82 : ink ? 1.13 : 1);
		particles.flash([
			o[0],
			max$1(.24, o[1]),
			o[2]
		], zero, at - .015, .168, .83 * strength, power);
		particles.flare([
			o[0],
			max$1(.25, o[1]),
			o[2]
		], zero, at - .012, .245, .82 * strength, 1);
		spray(at, o, power, axis, ground, strength);
		if (arcFlash || strong || ground) {
			const wave = ground ? particles.ring : particles.pulse;
			for (let m = 0; m < (arcFlash ? 2 : 1); m++) wave(o, zero, at + m * .062, ground ? .32 : .26, strength * (m ? 1.18 : 1.64), 1);
		}
		cracks(at, point, power, ground, strong);
		if (accent === 9) {
			particles.flash([
				o[0],
				o[1],
				o[2] + .09
			], zero, at + .118, .13, .71 * power);
			particles.pulse(o, zero, at + .12, .27, 1.21 * power);
		}
		if (accent === 4 || accent === 0 && arcFlash) for (let i = 0; i < 10; i++) {
			const a = random(.16, 2.96), w = random(.81, 1.42) * power;
			trace(at, .12, i % 2 ? .054 : .025, (u) => [
				point[0] + w * u * cos$1(a),
				point[1] + 1.25 * w * u * sin$1(a),
				point[2] + .33 * u
			], {
				role: 2,
				decay: .28,
				count: 4
			});
		}
	}
	function charge(p, from, to, size = 1) {
		const o = shape(p);
		particles.glow(o, zero, from, max$1(.061, to - from), size);
		for (let i = 0; i < Math.ceil((arcFlash ? 57 : 22) * density); i++) {
			const a = rnd() * tau$1, d = random(.52, 1.91) * size, f = rnd();
			particles.streak(o, [
				cos$1(a) * d,
				sin$1(a) * d,
				random(-1, 1) * size
			], from + f * (to - from) * .55, (1 - .48 * f) * (to - from), random(.012, .036) * (ink ? 1.42 : 1));
		}
	}
	return {
		contacts,
		hit,
		charge
	};
}
//#endregion
//#region src/effects/collections/bladeStrokes.js
const { sin, cos, hypot, max, min, pow, PI } = Math, tau = 2 * PI;
const defaultStroke = {};
function bladeSpace(r, accent, real) {
	const mirror = accent === 1 || accent === 4 || accent === 7 || accent === 9 ? -1 : 1;
	const aspect = [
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
	][accent] * (real ? .91 : 1);
	const stretch = [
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
	][accent];
	function shape([x, y, z], out = [
		0,
		0,
		0
	]) {
		out[0] = x * mirror * aspect;
		out[1] = max(.035, y * stretch);
		out[2] = z + (accent === 1 ? x * .12 : accent === 5 ? -.14 * x : 0);
		return out;
	}
	const unshape = ([x, y, z]) => {
		const px = x / (mirror * aspect);
		return [
			px,
			y / stretch,
			z - (accent === 1 ? px * .12 : accent === 5 ? -.14 * px : 0)
		];
	};
	const nearest = (at) => r.bladePaths?.reduce((best, p) => Math.abs(p.at - at) < Math.abs(best.at - at) ? p : best);
	return {
		mirror,
		shape,
		unshape,
		nearest
	};
}
function bladeLines(context) {
	const { rnd, random, shape, accent, arcFlash, film, ink, real, paint, lodFactor, turb } = context;
	const lines = {
		p: [],
		dir: [],
		uv: [],
		span: [],
		info: [],
		i: []
	};
	const depth = [
		.21,
		.49,
		.42,
		.94,
		.33,
		.23,
		.44,
		.73,
		.81,
		.56
	][accent];
	const profile = [
		.94,
		.68,
		1.52,
		1.84,
		.93,
		.87,
		.61,
		1.11,
		1.74,
		1.26
	][accent];
	const p = [
		0,
		0,
		0
	], a = [
		0,
		0,
		0
	], b = [
		0,
		0,
		0
	];
	function trace(at, drawTime, width, fn, { role = 0, decay = 0, curl = 0, count = 42 } = defaultStroke) {
		const ph = rnd(), span = decay || (arcFlash ? .312 : .218) * (real ? .66 : ink ? 1.02 : 1.15);
		const brush = role === 0 || role === 4;
		const steps = max(4, Math.round(count * (brush ? ink ? 1 : 1.55 : role === 5 ? 1 : .95) * lodFactor));
		const w = width * (role === 3 ? 1 : real ? .68 : film ? 1 : paint ? 1.22 : 1.31);
		let prev = null;
		for (let i = 0; i <= steps; i++) {
			const f = i / steps, taper = max(0, sin(PI * f));
			const q = fn(f), z = sin(21 * f + ph * 17) * .011 * taper * turb;
			shape(q, p);
			if (role === 1 || role === 5) {
				const scale = (role === 5 ? .13 : .041) * turb;
				const jig = (role === 5 ? random(-1, 1) : sin(f * 13 + ph * 26)) * scale;
				const y = curl * (.69 + .45 * sin(5.2 * f + ph * 8)), r = accent === 7 ? 4 : 1;
				p[0] += taper * (jig + .09 * curl * cos(f * 6 * r + ph));
				p[1] += taper * (jig + y * cos(f * 4 * r + ph * 6));
				p[2] += taper * y * sin(f * 4 * r + ph * 6);
			}
			if (brush) {
				const teeth = sin(f * 73 + ph * 31) + .44 * sin(f * 153 + ph * 6);
				const curve = sin(f * tau + ph * 9);
				p[2] += z + taper * (depth * curve + .15 * teeth * turb);
				if (accent === 4 || accent === 6 || accent === 1 && arcFlash) p[1] += .12 * teeth * taper * turb;
				if (accent === 3 || accent === 8) p[1] += .37 * taper * curve;
			}
			shape(fn(max(0, f - .003)), a);
			shape(fn(min(1, f + .003)), b);
			const x = b[0] - a[0], y = b[1] - a[1], zz = b[2] - a[2];
			const L = max(1e-5, hypot(x, y, zz));
			const edge = 1 + .13 * sin(f * 41 + ph * 19) + .066 * cos(f * 87 + ph);
			const scale = role === 3 ? 1 - .91 * f : pow(taper, ink ? .73 : paint ? .86 : .62) * profile * edge;
			const k0 = lines.p.length / 3;
			for (let side = -1; side <= 1; side += 2) {
				lines.p.push(p[0], p[1], p[2]);
				lines.dir.push(x / L, y / L, zz / L);
				lines.uv.push(f, side);
				lines.span.push(at, drawTime, span, w * scale);
				lines.info.push(ph, role, 1, curl);
			}
			if (prev !== null) lines.i.push(prev, prev + 1, k0, prev + 1, k0 + 1, k0);
			prev = k0;
		}
	}
	return {
		trace,
		lines
	};
}
function quad(a, b, c) {
	return (u) => {
		const start = (1 - u) ** 2, middle = 2 * u * (1 - u), end = u * u;
		return [
			a[0] * start + middle * b[0] + end * c[0],
			a[1] * start + middle * b[1] + end * c[1],
			a[2] * start + middle * b[2] + end * c[2]
		];
	};
}
function bladeCuts(context, particles, trace) {
	const { rnd, random, shape, unshape, nearest, accent, arcFlash, spirit, film, ink, real, paint, density } = context;
	function cut(start, dur, width, fn, hero = false) {
		const w = width * (arcFlash ? 1.12 : 1) * (hero ? 1.16 : 1);
		let speed = (ink ? .78 : paint ? 1.09 : real ? .9 : 1) * dur;
		const binding = nearest(start + dur * .65);
		if (binding) {
			start = binding.start;
			speed = binding.end - start;
			const authored = fn;
			const mid = authored(.5);
			fn = (f) => {
				const local = unshape(binding.sample(f, .78));
				const original = authored(f);
				const weight = .078 * sin(PI * f);
				for (let i = 0; i < 3; i++) local[i] += weight * (original[i] - mid[i]);
				return local;
			};
		}
		trace(start, speed, w, fn, {
			role: hero ? 4 : 0,
			decay: hero ? .378 : 0,
			count: hero ? 64 : 44
		});
		const count = real ? 2 : ink ? 2 : paint ? 4 : Math.min(7, 3 + Math.round(density * 1.72));
		for (let i = 0; i < count; i++) {
			const l = (i % 2 === 0 ? 1 : -1) * random(.58, 1.48) * w;
			const u = accent === 6 && i % 2 ? 5 : 1;
			trace(start + random(-.02, .043), speed * random(.85, 1.22), w * random(.026, .12), fn, {
				role: u,
				decay: random(.083, .24),
				curl: l,
				count: 29
			});
		}
		if (accent === 5 || accent === 8 || accent === 7 || spirit && hero) trace(start + (accent === 8 ? .064 : .031), speed * (accent === 8 ? 1.23 : .86), w * (accent === 8 ? .47 : .21), (f) => {
			let p = fn(f), h = (accent === 7 ? sin(tau * f * 3) : 1) * w * 1.34;
			return [
				p[0] - .12,
				p[1] + h,
				p[2] - .26
			];
		}, {
			role: 1,
			decay: .24,
			curl: accent === 7 ? .46 : .12,
			count: 36
		});
		if (accent === 6 || accent === 1 && arcFlash) for (let i = 0; i < 2; i++) trace(start + i * .035, speed, .029, fn, {
			role: 5,
			decay: .175,
			curl: (i ? 1 : -1) * .31,
			count: 46
		});
		const n = Math.ceil((ink ? 7 : film ? 38 : real ? 14 : 22) * density * (hero ? 1.48 : 1));
		for (let i = 0; i < n; i++) {
			const f = rnd(), o = shape(fn(f));
			const vertex = shape(fn(min(1, f + .007))), dx = vertex[0] - o[0], dy = vertex[1] - o[1], dz = vertex[2] - o[2];
			const v = random(.4, 2.77) / max(1e-4, hypot(dx, dy, dz));
			const launch = start + speed * f + random(0, .05);
			const lift = accent === 2 ? random(1.22, 3.6) : random(-.26, 1.37);
			particles.spark(o, [
				v * dx + random(-.81, .81),
				dy * v + lift,
				dz * v + random(-.73, .73)
			], launch, random(.12, .33), random(.009, .023) * (ink ? 1.94 : 1), .76);
			if (i % 4 === 0 && !ink) particles.dust(o, [
				v * dx * .4,
				lift * .48,
				v * dz * .4
			], launch, random(.16, .33), random(.17, .4), accent === 2 ? .82 : .41);
		}
	}
	return strokeTools(cut, trace, rnd, random);
}
function strokeTools(cut, trace, rnd, random) {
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
	const lunge = (t, y, v = 1, d = 1) => cut(t, .134, .18 * v, quad([
		-2.8 * d,
		y,
		-1.31
	], [
		.05,
		y + .18,
		0
	], [
		2.51 * d,
		y + .09,
		1.08
	]));
	function shower(at, p = [
		0,
		2.14,
		0
	], n = 12) {
		for (let i = 0; i < n; i++) {
			const a = tau * (rnd() + i) / n, r = 1.46 + 1.75 * rnd(), dx = cos(a) * r, dy = sin(a) * r, h = random(-1.25, 1.25);
			trace(at + .041 * rnd(), random(.075, .143), random(.013, .062), (u) => [
				p[0] + dx * u,
				p[1] + dy * u,
				p[2] + h * u
			], {
				role: 2,
				decay: .212,
				count: 9
			});
		}
	}
	const leap = (at, d, height, phase) => cut(at, d, .226, (f) => {
		const a = f * tau * 1.83 + phase, R = 1.09 + sin(f * PI) * .91;
		return [
			R * cos(a),
			.25 + height * f,
			R * .79 * sin(a)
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
	return {
		cut,
		quad,
		round,
		swing,
		slash,
		lunge,
		crescent,
		leap,
		shower
	};
}
//#endregion
//#region src/effects/collections/bladeShaders.js
const common = `
    uniform vec3 shade,hue,hot;
    uniform float clock,tempo,blast,mode,arcFlash,eclipse,variant;
    uniform vec2 breeze;
    const float tau=6.28318530718;
    ${sq}
    ${grain}
    float fb(vec2 p){return .54*grain(p)+.28*grain(p*2.08+3.)+.18*grain(p*4.3);}
    float gate(){return smoothstep(0.,.017,clock)*(1.-smoothstep(.88,1.,clock));}
  `;
const edgeVertex = common + `
    attribute vec3 tangent3;
    attribute vec4 span,info;
    varying vec4 v,l;
    void main(){
      float t=clock-span.x;
      float age=(t-span.y*uv.x)/span.z;
      float f=sat(age);
      vec3 p=position;
      if(info.y!=3.){
        p.xz+=breeze*sq(f)*.027;
        p.y+=f*.082;
      }
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec3 along=normalize(mat3(modelViewMatrix)*tangent3);
      vec2 side=vec2(-along.y,along.x);
      float drift=sin(uv.x*13.+info.x*9.+clock*11.);
      float trail=1.-.49*f;
      float ww=span.w*uv.y*trail*(1.+.061*drift*blast);
      mv.xy+=side/max(.002,length(side))*ww*length(modelViewMatrix[0].xyz);
      v=vec4(uv,age,info.x);
      l=vec4(info.y,t,span.y,span.w);
      gl_Position=projectionMatrix*mv;
      if(t<-.012||t>span.y+span.z+.017)gl_Position=vec4(3.,3.,1.,1.);
    }`;
const edgeStyle = `
      if(mode<.5){
        float trail=smoothstep(.22,.89,grainy+.38*(1.-band));
        float glare=exp(-5.3*band);
        vec3 tint=mix(hue,vec3(.86,.91,.98),.54);
        c=mix(tint,hot,glare)*(.73+.23*tip);
        alpha=(1.-smoothstep(.06,.98,band))*trail*(.51+.39*glare);
      }else if(mode<1.5){
        float filament=exp(-17.*abs(x+.16+warp));
        float caustic=exp(-6.*band);
        float loose=smoothstep(.19,.89,grainy);
        float wake=caustic+filament+.32*tip;
        vec3 color=mix(shade,hue,.44+.44*loose);
        c=mix(color,hot,sat(wake*.72));
        c*=.81+1.98*wake+.54*grainy+1.69*tip;
        alpha=(1.-smoothstep(.13+.11*loose,.88+.1*n,band))*(.46+.47*loose+.42*wake);
        if(core>.5){
          float etch=abs(x-.52+.17*grainy);
          c+=hue*(.68+tip)*exp(-23.*etch);
          alpha+=.52*exp(-19.*etch);
        }
      }else if(mode<2.5){
        float brush=n*.19+grainy*.153;
        float bristles=smoothstep(.41,.72,grainy+sin(18.*x+.61*n)*.09);
        c=mix(shade,hue,smoothstep(.18,.93,1.-band+.33*brush));
        c=mix(c,hot,smoothstep(.56,.82,1.-band+brush*.5));
        alpha=(1.-smoothstep(.49+brush,.69+brush,band))*(.63+.37*bristles);
      }else{
        band=abs(x+.16*step(.61,n)*sin(q*14.));
        float aa=min(.062,max(.009,fwidth(band)));
        c=mix(shade,hue,1.-smoothstep(.57,.57+aa,band));
        c=mix(c,hot,1.-smoothstep(.19,.19+aa,abs(x+.07)));
        alpha=1.-smoothstep(.84,.84+aa,band);
      }`;
const edgeReflections = `
      // A broken leading edge, dragged pigment and a hairline reflection
      // run at different speeds along the blade. Filter subpixel lines.
      if(core>.5&&mode<2.5&&eclipse<.5){
        float u=q*5.2-clock*4.8+seed*11.;
        float curved=x+.15*(n-.5)+.086*sin(q*9.+clock*2.);
        float aa=clamp(fwidth(curved),.009,.41);
        float glint=1.-smoothstep(.006,.029+aa,abs(curved-.61));
        float stria=sin(curved*34.+2.1*grainy+u*.86)*.5+.5;
        float fiber=smoothstep(.74,.97,stria)*smoothstep(.23,.71,grainy);
        float edgeLight=glint*.041/(.041+aa)+.36*fiber*(1.-smoothstep(.62,.95,band));
        c+=mix(hue,hot,.76)*edgeLight*(mode<.5?.6:1.41)*(1.+tip);
        c*=.81+.22*grainy+.11*stria;
        alpha=sat(alpha*(.92+.11*fiber)+glint*.21*(1.-fwidth(q)));
        // A narrow displaced shadow separates specular threads from
        // the outer edge, including in bright exposures.
        float shadow=exp(-abs(curved+.43+.096*grainy)*23.);
        float groove=exp(-abs(curved-.14+.057*stria)*29.);
        c*=1.-.52*shadow;
        c+=hot*groove*.76;
        alpha=sat(alpha+.17*groove);
        float bleed=exp(-abs(curved+.68)*11.)*grainy;
        alpha+=bleed*.23;
      }`;
const edgeAccent = `
      if(core<.5){
        c=mix(hue,hot,(.41+.37*n)*(1.-.91*eclipse))*(mode==1.?1.89:1.);
        alpha=(1.-smoothstep(.13,1.,band))*(role==2.?1.:.77);
      }else if(eclipse>.5){
        float shadow=abs(x+.12)+.074*grainy;
        c=mix(shade*.44,hue*(mode==1.?3.:1.),1.-smoothstep(.12,.34,shadow));
        c+=hot*exp(-42.*abs(x+.14))*(mode==1.?2.:.62);
        c+=hue*exp(-21.*abs(shadow-.82))*(mode==1.?1.4:.6);
        alpha=1.-smoothstep(.74,.97,shadow);
      }
      if(mode==3.)a=step(.24,a)*(.83+.17*step(.61,a));
      if(role==5.)c+=hot*.78;
      if(core>.5&&mode<2.5){
        float nick=x+.24*(grainy-.5);
        float wire=exp(-49.*abs(abs(nick)-.68))+.64*exp(-61.*abs(nick-.19));
        float channel=smoothstep(.23,.81,abs(nick));
        if(variant==3.||variant==8.||variant==9.){
          c=mix(shade*.28,hue,channel)*(.61+grainy)+hot*(wire*1.76+tip*.34);
          alpha*=.74+.26*grainy;
        }else if(variant==2.){
          c=mix(shade,hue,smoothstep(.19,.62,grainy))+hot*(.46*wire+tip);
          alpha*=smoothstep(.21,.56,grainy+.16*(1.-band));
        }else if(variant==4.||variant==6.){
          alpha*=.42+.58*step(.39,grainy);c+=hot*wire*1.31;
        }else{
          c*=.53+.47*channel;c+=hot*wire;
        }
      }
      gl_FragColor=vec4(c*power,sat(a*alpha));
    }`;
function edgeFragment(detailed) {
	return common + `
    varying vec4 v,l;
    void main(){
      float q=v.x,x=v.y,age=v.z,seed=v.w,role=floor(l.x+.5);
      if(age<-.038||age>1.) discard;
      float a=smoothstep(-.037,.004,age)*(1.-smoothstep(.24,1.,age))*gate();
      float tip=1.-smoothstep(.0,.14,abs(age));
      vec2 coord=vec2(8.*q-clock*6.,x*2.7+seed*44.);
      float n=grain(coord);
      if(role==3.){
        float w=abs(x+(.5-n)*.46);
        float ember=exp(-19.*w*w);
        vec3 col=mix(vec3(.006,.004,.004),hue*1.14,ember*(1.-smoothstep(.01,.56,age)));
        gl_FragColor=vec4(col,a*(1.-smoothstep(.22,.97,w)));
        return;
      }
      float core=role==0.||role==4.?1.:0.;
      float power=role==4.?1.21:1.;
      float warp=(n-.5)*.136;
      float band=abs(x+warp*blast);
      float grainy=grain(coord*vec2(1.13,3.8));
      ${detailed ? "grainy+=grain(coord*vec2(2.2,9.3))*.37;" : "grainy+=.19;"}
      vec3 c;
      float alpha;` + edgeStyle + edgeReflections + edgeAccent;
}
const nearEdge = {
	vertex: edgeVertex,
	fragment: edgeFragment(true)
};
const farEdge = {
	vertex: edgeVertex,
	fragment: edgeFragment(false)
};
const bladeEdge = (lodFactor) => lodFactor > .6 ? nearEdge : farEdge;
const bladeShards = {
	vertex: common + `
    attribute vec3 launch,corner;
    attribute vec4 timing;
    varying vec3 vPos;
    varying vec2 vLife;
    void main(){
      float t=(clock-timing.x)/timing.y,u=sat(t),dt=u*timing.y*tempo;
      float s=timing.z*(1.-smoothstep(.72,1.,u)),phase=timing.w;
      float g=15.,h=max(.001,position.y);
      float impact=(launch.y+sqrt(sq(launch.y)+2.*g*h))/g;
      float after=max(0.,dt-impact);
      vec3 p=position;
      p.xz+=launch.xz*(min(dt,impact)*(1.-.19*min(dt,impact))+.26*after);
      p.y+=launch.y*dt-.5*g*dt*dt;
      if(after>0.)p.y=max(.0,after*((g*impact-launch.y)*.31-.5*g*after));
      p.y+=s*.64;
      p.xz+=breeze*.018*sq(dt);
      float roll=tau*phase+(dt-.84*after)*(6.43+phase*11.3);
      vec3 q=corner;
      q.xy=rot(roll)*q.xy;
      q.yz=rot(roll*.739)*q.yz;
      vPos=p+s*q;
      vLife=vec2(phase,u);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(vPos,1.);
      if(t<0.||t>1.)gl_Position=vec4(3.,3.,1.,1.);
    }`,
	fragment: common + `
    varying vec3 vPos;
    varying vec2 vLife;
    void main(){
      vec3 n=normalize(cross(dFdx(vPos),dFdy(vPos)));
      vec3 v=normalize(cameraPosition-vPos);
      float sun=sat(dot(n,normalize(vec3(-.72,1.,.51))));
      float rim=pow(sat(1.-dot(n,v)),2.);
      float spark=pow(sat(1.-vLife.y),2.3);
      vec3 stone=mix(vec3(.017,.016,.018),vec3(.18,.15,.13),.71*sun+.29*vLife.x);
      vec3 shard=mix(shade,hue,.19+.61*sun)+hot*rim*.53;
      vec3 c=arcFlash>.5||variant==4.?shard:stone;
      c+=hue*spark*(.22+rim*.98);
      gl_FragColor=vec4(c,gate());
    }`
};
const bladeParticles = {
	vertex: common + "\n    attribute vec3 velocity;\n    attribute vec4 span,info;\n    varying vec4 v,l;\n    void main(){\n      float t=(clock-span.x)/span.y,u=sat(t),kind=span.z,sz=span.w;\n      float dt=u*span.y*tempo;\n      float k=info.x,phase=info.y,alpha=1.-smoothstep(.47,1.,u);\n      float a=k*tau;\n      vec3 p=position,vel=velocity;\n      vec2 px=uv*sz;\n      vec3 q=vec3(0.);\n      if(kind<.5||kind==2.){\n        float gravity=kind==2.?14.6:8.;\n        float age=dt*(1.-.24*u);\n        p+=vel*age;\n        p.y-=.5*gravity*dt*dt;\n        vel.y-=gravity*dt;\n        p.xz+=breeze*sq(dt)*(kind==2.?.024:.143);\n        if(p.y<.021){\n          p.y=.028+min(.26,-.26*p.y);\n          vel.y=abs(vel.y)*.27;\n          alpha*=.48;\n        }\n        if(variant==3.&&arcFlash>.5){\n          p.xz=rot(dt*1.88)*p.xz;\n          p.y+=dt*dt*2.7;\n        }\n        if(kind==2.)px=rot(a+dt*(6.+13.*phase))*uv*sz*vec2(.78,1.3);\n      }else if(kind==1.){\n        p+=vel*dt*(1.-.46*u);\n        p.y=max(.048,p.y+.54*dt*dt);\n        p.xz+=breeze*.2*dt*dt;\n        px=rot(a+u*(phase-.5)*2.)*px*(.29+1.1*u);\n        alpha*=smoothstep(.0,.16,u);\n      }else if(kind==3.){\n        p+=vel*sq(1.-u);\n        p.xz+=.033*breeze*(1.-u);\n        vel=-vel*2.;\n        alpha=sin(3.141593*u);\n      }else if(kind==4.){\n        px*=1.24-.72*u;\n        alpha*=1.-smoothstep(.14,.83,u);\n      }else if(kind==5.||kind==7.){\n        float r=sz*(1.-pow(1.-u,2.4));\n        if(kind==5.)q=vec3(uv.x*r,.007,uv.y*r);\n        px=kind==5.?vec2(.0):uv*r;\n        alpha*=smoothstep(.0,.07,u);\n      }else if(kind==6.){\n        px=rot((phase-.5)*.23)*(px*vec2(2.43,.151));\n      }else{\n        px*=.43+.64*u;\n        alpha=sin(3.141593*u);\n      }\n      vec4 mv=modelViewMatrix*vec4(p+q,1.);\n      if(kind==0.||kind==3.){\n        vec2 speed=(mat3(modelViewMatrix)*vel).xy;\n        float L=length(speed);\n        vec2 dir=speed/max(L,.001);\n        float len=sz*(1.+min(10.,1.24*L))*(1.-.69*u);\n        px=dir*uv.x*len+vec2(-dir.y,dir.x)*uv.y*sz*(1.-.42*u);\n      }\n      mv.xy+=px*length(modelViewMatrix[0].xyz);\n      v=vec4(uv,u,kind);\n      l=vec4(k,phase,alpha*info.z*gate(),dt);\n      gl_Position=projectionMatrix*mv;\n      if(t<0.||t>1.)gl_Position=vec4(3.,3.,1.,1.);\n    }",
	fragment: common + `
    varying vec4 v,l;
    void main(){
      vec2 p=v.xy;
      float u=v.z,kind=floor(v.w+.5),k=l.x,phase=l.y,a=l.z,d=length(p);
      vec3 col=vec3(.0);
      if(kind==0.||kind==3.){
        float streak=length(vec2(p.x-clamp(p.x,-.54,.48),p.y));
        float core=1.-smoothstep(.0,.49,streak);
        vec3 tone=arcFlash>.5?hue:mix(hue,vec3(1.,.51,.116),.53);
        col=mix(tone,hot,.35+.65*core);
        col*=mode==1.?1.59+2.86*core:1.;
        a*=mode==3.?1.-step(.89,abs(p.x)+abs(p.y)):1.-smoothstep(.04,1.,d);
        a*=.84+.16*cos(clock*47.+k*71.);
      }else if(kind==1.){
        if(d>1.)discard;
        float n=fb(3.13*p+vec2(k*67.,u*.71));
        float strength=sat(.78-d+(n-.42)*.83);
        if(mode==3.)strength=.53*step(.31,strength);
        if(mode==2.)strength=smoothstep(.13,.74,strength);
        vec3 dust=mix(vec3(.073,.057,.044),vec3(.316,.252,.197),n);
        vec3 energy=mix(shade*.76,hue,n*n*.43);
        col=mix(dust,energy,.19+.76*arcFlash);
        if(variant==2.)col+=hue*strength*sq(1.-u)*1.6;
        a*=strength*(mode==1.?.84:.68);
      }else if(kind==2.){
        float chisel=abs(p.y+p.x*.18)+.42*abs(p.x);
        if(chisel>.94||abs(p.x+.14*p.y)>.78)discard;
        float light=.48+.51*abs(sin(k*35.+u*12.));
        float face=step(-.25,p.x+p.y*.57);
        col=mix(vec3(.031,.026,.022),vec3(.24,.194,.151),light*face);
        col+=hue*step(.66,chisel)*sq(1.-u);
        if(arcFlash>.5||variant==4.)col=mix(shade,hue,.22+.61*light*face)+hot*.62*step(.77,chisel);
        if(mode==3.&&chisel>.68)col=shade*.31;
      }else if(kind==5.||kind==7.){
        float n=grain(vec2(atan(p.y,p.x)*4.7,k*33.));
        vec2 axis=p/max(d,.001);
        float erosion=fb(axis*4.73+vec2(k*27.,u*2.13));
        float veil=grain(axis*19.+p*11.41+4.57*erosion);
        float ring=abs(d-.78+.13*(erosion-.5)+.063*(veil-.5));
        float w=.021+.16*(1.-u);
        float detail=1.-smoothstep(.0,.008+fwidth(d),abs(ring-.069-.095*(1.-u)));
        float lace=exp(-abs(ring-.047*erosion)*77.)*veil;
        a*=sat(1.-smoothstep(.0,w,ring)+detail*.54*smoothstep(.14,.83,n)+lace*.64);
        a*=smoothstep(.13,.64,.33*veil+.67*erosion);
        col=mix(hue,hot,.31+u*.36+detail*.29);
        if(arcFlash<.5){col=mix(col,vec3(.41,.35,.29),.72);a*=.56;}
        if(mode==1.)col*=1.03+.69*lace;
      }else{
        float center=exp(-d*(kind==6.?6.5:5.7));
        float radial=1.-smoothstep(.0,1.,d);
        float star=pow(sat(1.-abs(p.x*p.y)*14.-d*.96),4.);
        col=mix(hue,hot,sat(center*3.+star))*((mode==1.)?2.+9.*center:1.);
        a*=mode==3.?step(.13,star+center):sat(.33*radial+2.18*center+star);
      }
      if(a<.003)discard;
      gl_FragColor=vec4(col,sat(a));
    }`
};
//#endregion
//#region src/effects/collections/blade.js
function bladePasses(group, uniforms, { lines, chips, sprites, lodFactor }) {
	function draw(name, order, attributes, indices, shader) {
		if (!indices.length) return;
		mountProfile(group, buildGeometry(attributes, indices), fxMaterial({
			uniforms,
			transparent: true,
			side: T.DoubleSide,
			depthWrite: false,
			forceSinglePass: true,
			chunks: [
				"sat",
				"hash21_f",
				"rot"
			],
			vertex: shader.vertex,
			fragment: shader.fragment
		}), name, order);
	}
	draw("Ostrze i smugi", 7, {
		position: [lines.p, 3],
		tangent3: [lines.dir, 3],
		uv: [lines.uv, 2],
		span: [lines.span, 4],
		info: [lines.info, 4]
	}, lines.i, bladeEdge(lodFactor));
	draw("Shards", 8, {
		position: [chips.p, 3],
		launch: [chips.v, 3],
		timing: [chips.s, 4],
		corner: [chips.b, 3]
	}, chips.i, bladeShards);
	draw("Recoil, debris and pressure wave", 6, {
		position: [sprites.p, 3],
		velocity: [sprites.vel, 3],
		uv: [sprites.uv, 2],
		span: [sprites.span, 4],
		info: [sprites.info, 4]
	}, sprites.i, bladeParticles);
}
function buildBlade(group, r, uniforms, { family, accent, mode, arcFlash, spirit, turb }) {
	const real = mode === 0, film = mode === 1, paint = mode === 2, ink = mode === 3;
	const rnd = lcg(r.seed ?? r.id ?? 0);
	const random = (a, b) => a + (b - a) * rnd();
	const density = (r.density ?? 1) * (r.quality === "eco" ? .49 : r.quality === "ultra" ? 1.35 : 1);
	const lodFactor = [
		1,
		.82,
		.59,
		.405
	][r.lod] ?? 1;
	const context = {
		...bladeSpace(r, accent, real),
		rnd,
		random,
		density,
		lodFactor,
		accent,
		arcFlash,
		spirit,
		turb,
		real,
		film,
		paint,
		ink
	};
	const particles = bladeParticles$1(context);
	const { trace, lines } = bladeLines(context);
	const { hit, charge, contacts } = bladeImpacts(context, particles, trace);
	playBlade(family, {
		hit,
		charge,
		trace,
		...bladeCuts(context, particles, trace)
	});
	bladePasses(group, uniforms, {
		lines,
		chips: particles.chips,
		sprites: particles.sprites,
		lodFactor
	});
	return contactVolume(group, r, contacts, voxelNoise(rnd));
}
function blade(group, r) {
	const variant = r.variant ?? (r.id || 1981) - 1981, family = Math.floor(variant / 10), accent = variant % 10;
	const arcFlash = family >= 16, spirit = family >= 25, black = spirit && accent === 9;
	const mode = [
		"natural",
		"cinematic",
		"stylized",
		"toon"
	].indexOf(r.style);
	const duration = r.duration || 2, turb = r.turbulence ?? 1;
	const color = r.colors.map((c) => new T.Color(c));
	const uniforms = {
		shade: uniform(color[0]),
		hue: uniform(color[1]),
		hot: uniform(color[2]),
		clock: uniform(0),
		tempo: uniform(duration),
		breeze: uniform(new T.Vector2()),
		blast: uniform(turb),
		mode: uniform(Math.max(0, mode)),
		arcFlash: uniform(arcFlash ? 1 : 0),
		eclipse: uniform(black ? 1 : 0),
		variant: uniform(accent)
	};
	const impact = buildBlade(group, r, uniforms, {
		family,
		accent,
		mode,
		arcFlash,
		spirit,
		turb
	});
	return (time, wx = 0, wz = 0) => {
		const phase = time / duration;
		impact?.(phase, wx, wz);
		group.visible = time >= 0 && time < duration;
		uniforms.clock.value = Math.max(0, Math.min(phase, 1));
		uniforms.breeze.value.set(wx, wz);
	};
}
//#endregion
export { blade };
