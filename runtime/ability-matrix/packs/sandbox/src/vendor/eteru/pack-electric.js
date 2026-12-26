/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { A as sat, r as fxMaterial, v as noiseGrid1d, x as hash11_electric } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { r as lcg } from "./rng.js";
import { i as variantId, n as contactsFor, t as chain } from "./catalog15.js";
import { n as instancedFromOwned } from "./instanced.js";
import * as T from "three";
//#region src/packs/electric/circuit.js
const { sin: sin$2, cos: cos$1, PI: PI$2 } = Math, tau$1 = 2 * PI$2;
const ring = (angle, d, y) => [
	cos$1(angle) * d,
	y,
	sin$2(angle) * d
];
const center = [
	0,
	2.65,
	0
];
function circuit(k) {
	const paths = [], poles = [], hits = contactsFor(k);
	function path(a, b, { from = 0, to = 0, off = 1, width: w = 1, mode: m = 0, index: i = 0, total: n = 1 } = {}) {
		paths.push({
			a,
			b,
			from,
			to,
			off,
			w,
			m,
			i,
			n
		});
	}
	function pole(p, size, on = 0, off = 1) {
		poles.push({
			p,
			size,
			on,
			off
		});
	}
	const up = [
		0,
		5.87,
		0
	], low = [
		0,
		.17,
		0
	];
	if (k === variantId.summit || k === variantId.skyStrike || k === variantId.barrage) hits.forEach(({ point, at }, i) => {
		const a = [
			point[0] + (k === variantId.skyStrike ? .78 : .48 * sin$2(i * 9.34)),
			5.94,
			-.34
		];
		const life = k === variantId.barrage ? .175 : k === variantId.summit ? .225 : .39;
		path(a, point, {
			from: at - (k === variantId.barrage ? .115 : k === variantId.summit ? .123 : .2),
			to: at,
			off: at + life,
			width: 1.35
		});
		pole(a, k === variantId.barrage ? .41 : .66, Math.max(0, at - .25), at + life);
	});
	if (k === variantId.vertical || k === variantId.horizontal || k === variantId.ionBeam || k === variantId.contactSpark) {
		const x = k === variantId.contactSpark ? .67 : 3.57;
		const a = k === variantId.vertical ? up : [
			-x,
			k === variantId.contactSpark ? 2.4 : 2.52,
			0
		], b = k === variantId.vertical ? low : [
			x,
			a[1],
			0
		];
		const beam = k === variantId.ionBeam;
		pole(a, beam ? .65 : .27);
		pole(b, .23);
		path(a, b, {
			from: beam ? .39 : k === variantId.contactSpark ? .16 : 0,
			to: beam ? .55 : k === variantId.contactSpark ? .32 : 0,
			off: k === variantId.contactSpark ? .81 : beam ? .86 : 1,
			width: beam ? 1.54 : 1
		});
		if (beam) for (let i = 0; i < 3; i++) path(a, b, {
			from: .42,
			to: .55,
			off: .81,
			width: .62,
			mode: 8,
			index: i,
			total: 3
		});
	}
	if (k === variantId.upwardLeader || k === variantId.fivePronged) {
		const pivot = k === variantId.upwardLeader ? [
			.12,
			2.32,
			0
		] : [
			.17,
			3.54,
			.18
		];
		path(k === variantId.upwardLeader ? low : up, pivot, {
			from: .18,
			to: k === variantId.upwardLeader ? .36 : .31,
			off: .83,
			width: 1.27
		});
		for (let i = 0; i < (k === variantId.upwardLeader ? 3 : 5); i++) {
			const point = k === variantId.upwardLeader ? [
				(i - 1) * 2.6,
				5.78 - .33 * i,
				sin$2(i * 3.94)
			] : hits[i].point;
			const end = k === variantId.upwardLeader ? .59 + .027 * i : hits[i].at;
			path(pivot, point, {
				from: k === variantId.upwardLeader ? .36 : .31,
				to: end,
				off: .83,
				width: .88
			});
			if (k === variantId.upwardLeader) pole(point, .37, end - .04, .88);
		}
		pole(k === variantId.upwardLeader ? low : up, .44, 0, .81);
	}
	if (k === variantId.helix) {
		pole(low, .39);
		pole(up, .39);
		for (let i = 0; i < 2; i++) path(low, up, {
			from: 0,
			to: 0,
			off: 1,
			width: .95,
			mode: 1,
			index: i,
			total: 2
		});
	}
	if (k === variantId.chain) chain.forEach((v, i) => {
		pole(v, .4, i === 0 ? 0 : .14 + i * .13, .96);
		if (i) path(chain[i - 1], v, {
			from: .22 + .13 * (i - 1),
			to: hits[i - 1].at,
			off: .94,
			width: .98
		});
	});
	if (k === variantId.tesla) {
		const cap = [
			0,
			3.52,
			0
		];
		pole(cap, .83);
		for (let i = 0; i < 7; i++) path(cap, ring(i * tau$1 / 7, 3.31, 2.39 + 2.06 * sin$2(i * 1.41)), {
			from: 0,
			to: 0,
			off: 1,
			width: .83,
			mode: 0,
			index: i,
			total: 7
		});
		path(low, cap, {
			from: 0,
			to: 0,
			off: 1,
			width: .49,
			mode: 9
		});
	}
	if (k === variantId.overload) {
		pole(center, .97, 0, .8);
		for (let i = 0; i < 6; i++) {
			const a = tau$1 * i / 6;
			const p = [
				2.6 * cos$1(a),
				2.65 + 2.42 * sin$2(a),
				.9 * cos$1(i * 4.32)
			];
			pole(p, .32, 0, .72);
			path(p, center, {
				from: .17 + i * .017,
				to: .43,
				off: .65,
				width: .6
			});
		}
		for (let i = 0; i < 13; i++) {
			const a = tau$1 * i / 13;
			path(center, [
				4.11 * cos$1(a),
				2.65 + 2.48 * sin$2(a),
				1.81 * sin$2(i * 4.65)
			], {
				from: .54,
				to: .63,
				off: .94,
				width: .91
			});
		}
	}
	if (k === variantId.ballLightning) {
		pole(center, .72);
		for (let i = 0; i < 8; i++) path(center, center, {
			from: 0,
			to: 0,
			off: 1,
			width: .67,
			mode: 2,
			index: i,
			total: 8
		});
		for (let i = 0; i < 4; i++) path(center, ring(i * tau$1 / 4, 3.11, 2.52 + 1.68 * cos$1(i * 3.1)), {
			from: 0,
			to: 0,
			off: 1,
			width: .54,
			mode: 0,
			index: i,
			total: 4
		});
	}
	if (k === variantId.aura) for (let i = 0; i < 7; i++) path(low, up, {
		from: 0,
		to: 0,
		off: 1,
		width: .74,
		mode: 3,
		index: i,
		total: 7
	});
	if (k === variantId.lichtenberg) {
		pole(low, .73, .01, .68);
		for (let i = 0; i < 10; i++) path(low, ring(i * tau$1 / 10, 3.5 + .81 * sin$2(i * 2.7), .12), {
			from: .17,
			to: .54 + .08 * sin$2(i),
			off: .98,
			width: .67,
			mode: 0,
			index: i,
			total: 10
		});
	}
	if (k === variantId.cage) {
		for (let i = 0; i < 8; i++) path(ring(i * tau$1 / 8, 2.38, .29), ring(i * tau$1 / 8, 2.38, 4.76), {
			from: 0,
			to: 0,
			off: 1,
			width: .57
		});
		for (let i = 0; i < 2; i++) path([
			0,
			i ? .29 : 4.76,
			0
		], center, {
			from: 0,
			to: 0,
			off: 1,
			width: .81,
			mode: 4,
			index: i,
			total: 2
		});
	}
	if (k === variantId.ladder) path(low, up, {
		from: 0,
		to: 0,
		off: 1,
		width: 1.22,
		mode: 5
	});
	if (k === variantId.pulse) {
		pole([
			0,
			.44,
			0
		], .72, 0, .65);
		for (let i = 0; i < 3; i++) path(low, up, {
			from: .36,
			to: .36,
			off: .96,
			width: .83,
			mode: 6,
			index: i,
			total: 3
		});
	}
	if (k === variantId.cyclone) for (let i = 0; i < 4; i++) path(low, up, {
		from: 0,
		to: 0,
		off: 1,
		width: .72,
		mode: 7,
		index: i,
		total: 4
	});
	return {
		paths,
		poles,
		hits
	};
}
//#endregion
//#region src/packs/electric/flat.js
const { cos, sin: sin$1, PI: PI$1, min: min$1, max: max$1, floor } = Math, tau = 2 * PI$1;
const clip = (t) => Math.max(0, Math.min(1, t));
const mix = (x, y, p) => x + (y - x) * p;
const circuits = /* @__PURE__ */ new Map();
const knownVariants = new Set(Object.values(variantId));
function wiring(variant) {
	if (circuits.has(variant)) return circuits.get(variant);
	const prepared = circuit(variant);
	if (knownVariants.has(variant)) circuits.set(variant, prepared);
	return prepared;
}
function drawElectric(ctx, r, t, wx = 0, wz = 0) {
	const k = r.variant, { paths, poles, hits } = wiring(k);
	const p = r.loop ? t / r.duration % 1 : clip(t / r.duration), [dark, tint, hot] = r.colors;
	const detail = [
		1,
		.72,
		.51,
		.28
	][r.lod | 0];
	const z = k === variantId.lichtenberg || k === variantId.pulse ? .49 : .19;
	const y0 = k === variantId.lichtenberg || k === variantId.pulse ? 1.57 : 0;
	const rnd = lcg((r.seed ?? r.id) + floor(p * r.duration * 10));
	const power = (r.voltage ?? 1) * ctx.globalAlpha;
	ctx.globalCompositeOperation = "lighter";
	function glow(x, y, radius, alpha) {
		const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
		g.addColorStop(0, hot);
		g.addColorStop(.24, tint + "ad");
		g.addColorStop(1, dark + "00");
		ctx.globalAlpha = clip(alpha * power);
		ctx.fillStyle = g;
		ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
	}
	function paint(points, brightness, w) {
		ctx.beginPath();
		if (points.length) ctx.moveTo(points[0], points[1]);
		for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
		stroke(dark, .21, .16, brightness, w);
		stroke(tint, .091, .41, brightness, w);
		stroke(hot, .023, .95, brightness, w);
	}
	function stroke(color, width, luma, brightness, scale) {
		ctx.globalAlpha = clip(brightness * luma * power);
		ctx.lineWidth = width * scale * (r.width ?? 1);
		ctx.strokeStyle = color;
		ctx.stroke();
	}
	if (k === variantId.ladder) for (const d of [-1, 1]) paint([
		d * .47,
		.05,
		d * 2.22,
		5.25
	], .46, 1.31);
	if (k === variantId.tesla) paint([
		-.21,
		.04,
		-.21,
		3.44,
		.21,
		3.44,
		.21,
		.04
	], .71, 1.64);
	const steps = Math.ceil(78 * detail), branches = Math.round((r.branches ?? 7) * detail / paths.length);
	const points = new Float64Array(2 * (steps + 1)), twig = /* @__PURE__ */ new Float64Array(22);
	for (const { a, b, from, to, off, m, i, n, w } of paths) {
		if (p < from || p >= off) continue;
		const f = to === from ? 1 : clip((p - from) / (to - from));
		const alpha = off === 1 ? 1 : 1 - clip((p - to) / (off - to)) ** 3;
		const angle = tau * (p + i / n);
		const radius = m === 4 ? 2.38 : m === 6 ? 4.15 * (1 - Math.exp(-5.8 * (p - .36))) * (1 - i * .12) : 0;
		for (let j = 0; j <= steps; j++) {
			const u = f * j / steps, h = 4 * u * (1 - u);
			let x = mix(a[0], b[0], u), y = mix(a[1], b[1], u), d = mix(a[2], b[2], u);
			if (m === 1) x += 1.17 * h * cos(angle + tau * u * 1.52);
			if (m === 2) {
				x = 1.8 * cos(angle + u * tau);
				y = 2.65 + 1.61 * sin$1(tau * u + i * 1.6);
			}
			if (m === 3) {
				x = 1.21 * cos(angle + u * 2.83);
				y = .14 + u * 4.68;
			}
			if (m === 4 || m === 6) {
				x = radius * cos(tau * u);
				d = radius * sin$1(tau * u);
				y = m === 4 ? a[1] : .11 + i * .17;
			}
			if (m === 5) {
				y = .24 + 4.88 * p;
				x = (u * 2 - 1) * (.46 + y * .33);
				y += .61 * h;
			}
			if (m === 7) x = (.27 + 2.42 * u ** 1.44) * cos(angle - u * tau * 1.31);
			if (m === 8) y += h * cos(u * tau * 4 - angle) * .34;
			if (m === 9) x = .41 * cos(tau * u * 9 + angle);
			const scale = (m === 0 || m === 5 ? .21 : .12) * h * (r.turbulence ?? 1);
			x += scale * (rnd() - .5) + .028 * wx * h;
			y += scale * (rnd() - .5);
			points[j * 2] = x;
			points[j * 2 + 1] = y + y0 - z * (d + .034 * wz * h);
		}
		for (let j = 0; j < branches; j++) {
			const start = 2 * floor((.15 + rnd() * .69) * steps), x = points[start], y = points[start + 1];
			const a = tau * rnd(), l = .27 + 1.19 * rnd(), dx = cos(a), dy = sin$1(a);
			for (let ix = 0; ix <= 10; ix++) {
				const q = ix * .1;
				twig[ix * 2] = x + q * l * dx + q * (rnd() - .5) * .24;
				twig[ix * 2 + 1] = y + q * l * dy + q * (rnd() - .5) * .21;
			}
			paint(twig, alpha * .67, .51);
		}
		paint(points, alpha, w);
	}
	for (const { p: o, size, on, off } of poles) if (p >= on && p <= off) glow(o[0], y0 + o[1] - z * o[2], size * 1.83, .77);
	for (const { point: [x, y, d], at, power: w } of hits) {
		const a = (p - at) * r.duration;
		if (a >= 0 && a < .87) glow(x, y0 + y - z * d, w * (.41 + 4 * a), 1 - a / .87);
	}
}
//#endregion
//#region src/packs/electric/camera.js
const { sin, PI, min, max } = Math;
const ease = (t, a, b) => {
	const u = min(1, max(0, (t - a) / (b - a)));
	return u * u * (3 - 2 * u);
};
function stages(s) {
	const v = s.variant;
	if (v === variantId.lichtenberg) return [
		[0, "Above the conductor"],
		[.17, "Ground plan"],
		[.32, "Branch orbit"],
		[.64, "Scorch reveal"]
	];
	if (v === variantId.pulse) return [
		[0, "Pulse centre"],
		[.21, "Charge detail"],
		[.36, "Wave from above"],
		[.81, "Pullback"]
	];
	if (v === variantId.ionBeam) return [
		[0, "Both terminals"],
		[.23, "Emitter close-up"],
		[.39, "Beam pursuit"],
		[.55, "Receiver close-up"],
		[.76, "Pullback"]
	];
	if (v === variantId.chain) return [
		[0, "Conductor layout"],
		[.22, "Spark tracking"],
		[.74, "Final jump"],
		[.8, "Full circuit"]
	];
	if (v === variantId.barrage) return [
		[0, "Left flank"],
		[.22, "Initial strike"],
		[.33, "Sweep right"],
		[.79, "Final strike"]
	];
	if (v === variantId.contactSpark) return [
		[0, "Terminal detail"],
		[.32, "Spark profile"],
		[.49, "Return"]
	];
	if (v === variantId.ladder) return [
		[0, "Electrode base"],
		[.07, "Rising arc"],
		[.87, "Return to base"]
	];
}
function groundDischarge(variant, frame, phase, push, reach, signedReach) {
	const branches = variant === variantId.lichtenberg;
	const charge = branches ? .17 : .36, spread = branches ? .54 : .64;
	const roll = ease(phase, 0, charge) * (1 - ease(phase, .85, 1));
	const raise = ease(phase, charge - .07, spread);
	frame.lift = push * (4.68 + roll * (3.46 + 4.06 * raise));
	frame.aim = -push * (1.71 + .56 * roll);
	frame.zoom = 1 + push * (.61 + roll * (.61 - .49 * raise));
	frame.yaw = signedReach * (.52 - .92 * ease(phase, .12, .87));
	frame.rush = .24 * reach * sin(PI * raise);
}
const tracks = /* @__PURE__ */ new Map([
	[variantId.ionBeam, {
		from: .39,
		to: .55,
		lockIn: .28,
		lockOut: .68,
		span: 4.7,
		zoom: .37,
		aim: -.12,
		lift: -1.1,
		rush: .54
	}],
	[variantId.chain, {
		from: .22,
		to: .74,
		lockIn: .19,
		lockOut: .79,
		span: 3.74,
		zoom: .13,
		aim: -.12,
		lift: 2.45,
		rush: .22
	}],
	[variantId.barrage, {
		from: .15,
		to: .82,
		lockIn: .19,
		lockOut: .79,
		span: 3.74,
		zoom: .032,
		aim: .15,
		lift: .18,
		rush: .22
	}]
]);
function followChannel(track, frame, phase, travel) {
	const t = ease(phase, track.from, track.to);
	const weight = ease(phase, 0, track.lockIn) * (1 - ease(phase, track.lockOut, 1)) * min(1.18, travel / .74);
	frame.pan = (t - .5) * weight * track.span;
	frame.yaw = weight * (t - .5) * .51;
	frame.zoom += weight * track.zoom;
	frame.aim = weight * track.aim;
	frame.lift = weight * track.lift;
	frame.rush = weight * sin(PI * t) * track.rush;
}
const orbiting = /* @__PURE__ */ new Set([
	variantId.helix,
	variantId.tesla,
	variantId.ballLightning,
	variantId.aura,
	variantId.cage,
	variantId.cyclone
]);
function orbitField(variant, frame, signedReach, swing, weight) {
	const tower = variant === variantId.tesla || variant === variantId.cage;
	frame.yaw += signedReach * swing * (tower ? .66 : .43);
	frame.lift += weight * (tower ? 3.2 : -1.25);
	frame.zoom += weight * (variant === variantId.ballLightning ? .28 : .045);
}
function move(state, frame, phase, travel, gate, sign, reach, weight, bend, swing) {
	const variant = state.variant;
	const track = tracks.get(variant);
	if (track) return followChannel(track, frame, phase, travel);
	if (variant === variantId.lichtenberg || variant === variantId.pulse) groundDischarge(variant, frame, phase, min(1.13, travel / .74) * gate, reach, sign * reach);
	else if (variant === variantId.contactSpark) {
		frame.zoom += reach * 1.6;
		frame.aim = -.27 * reach;
	} else if (variant === variantId.ladder) {
		frame.aim = reach * (phase - .5) * 3.81 * bend;
		frame.zoom += weight * .54;
		frame.lift = -weight * .95;
	} else if (orbiting.has(variant)) orbitField(variant, frame, sign * reach, swing, weight);
	else if (variant === variantId.overload) {
		frame.zoom += reach * (.32 * ease(phase, .18, .53) - .49 * ease(phase, .54, .73));
		frame.rush = .33 * reach * sin(PI * ease(phase, .47, .74));
	} else if (!state.loop) {
		const upward = variant === variantId.upwardLeader;
		const path = upward ? ease(phase, .19, .59) : ease(phase, .16, variant === variantId.skyStrike ? .41 : .62);
		frame.aim = reach * (upward ? 1 : -1) * (.68 * path - .78);
		frame.zoom -= .137 * weight;
	}
}
const electricCamera = {
	rig: "electric",
	stages,
	move
};
//#endregion
//#region src/packs/electric/arc.js
const field = `
  uniform float t,age,period,k,seed,volt,chaos,stroke,endFade,charge;
  uniform vec3 deep,mid,tip;
  uniform vec2 breeze;
  const float TAU=6.28318530718;
  ${sat}
  float peak(float x,float gain){return exp(-gain*abs(x));}
  ${hash11_electric}
  vec3 hash3(float n){
    vec3 p=fract((n+.041*seed)*vec3(.1031,.103,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.xxy+p.yxx)*p.zyx)*2.-1.;
  }
  vec3 spin(float a,float r,float y){return vec3(cos(a)*r,y,sin(a)*r);}
  float rise(float a,float b,float x){return smoothstep(a,max(a+.0001,b),x);}
`;
const output = `
  void emit(vec3 rgb,float opacity){
    gl_FragColor=vec4(rgb,sat(opacity*endFade));
    #include <colorspace_fragment>
  }
`;
const arcVertex = `
  attribute vec4 first,last,target,branch;
  varying vec4 beam;
  varying vec3 profile;
  vec3 jitter(float u,float cells,float key){
    float x=u*cells,i=floor(x),f=fract(x);
    return mix(hash3(i+key),hash3(i+1.+key),mix(f,smoothstep(.0,1.,f),.31));
  }
  vec3 turbulence(float u,float key){
    float clock=age*ceil(8.7*period),c=floor(clock);
    float j=mod(c+1.,ceil(8.7*period));
    // The main leader wanders slowly, the fine corona changes faster.
    vec3 slow=jitter(u,5.,key+31.)*.82;
    vec3 a=jitter(u,13.,key+c*73.),b=jitter(u,13.,key+j*73.);
    vec3 high=mix(jitter(u,41.,key+c*47.+381.),jitter(u,41.,key+j*47.+381.),smoothstep(.42,.99,fract(clock)));
    return slow+.54*mix(a,b,smoothstep(.33,1.,fract(clock)))+.23*high;
  }
  vec3 line(float u,float key){
    float m=target.z,idx=target.w,offset=TAU*idx/branch.x;
    float angle=offset+age*TAU;
    float bell=4.*u*(1.-u);
    vec3 p=mix(first.xyz,last.xyz,u);
    if(m==1.)p+=spin(angle*2.-offset+TAU*u*1.52,1.14*bell,0.);
    if(m==2.){
      float a=angle+u*TAU;
      float elevation=.86*sin(TAU*u+offset)+.44*sin(age*TAU*2.+idx);
      p+=spin(a,1.79*cos(elevation),1.79*sin(elevation));
      bell=1.;
    }
    if(m==3.){
      float r=.73+.58*sin(3.141593*u)+.36*cos(9.*u);
      p=spin(angle+u*2.83,r,.16+4.57*u);
      p.y+=.46*sin(2.*angle)*u;
    }
    if(m==4.)p=first.xyz+spin(TAU*u,2.38,0.);
    if(m==5.){
      float h=.24+4.88*age;
      p=vec3((2.*u-1.)*(.46+.33*h),h+.61*bell,0.);
    }
    if(m==6.){
      float expand=sat((age-.36)*1.78);
      float r=.17+4.28*(1.-exp(-expand*3.23));
      p=spin(TAU*u,r*(1.-idx*.122),.17+idx*.22+.28*sin(TAU*u*5.+age*15.)*(1.-expand));
    }
    if(m==7.)p=spin(angle*2.-offset-u*TAU*1.31,.27+2.42*pow(u,1.44),.17+u*5.12);
    if(m==8.)p+=bell*vec3(0.,cos(4.*TAU*u-t*6.+offset),sin(4.*TAU*u-t*6.+offset))*.34;
    if(m==9.)p=spin(TAU*u*9.+angle,.41,.19+u*3.04);
    vec3 drift=turbulence(u,key);
    float scale=k==6.||m==9.?.052:k==9.?.16:k==0.||k==2.?.47:.28;
    if(m==2.)drift=sin(TAU*u*9.+angle)*.18*hash3(key)+sin(TAU*u*5.-angle)*.35*hash3(key+18.);
    if(m==4.||m==6.)scale*=.42;
    p+=drift*scale*bell*chaos;
    p.xz+=breeze*bell*(m==9.?.001:.032)*(.49+.38*sin(key+age*TAU));
    if(k==13.)p.y=.132+abs(drift.y)*.13*bell;
    return p;
  }
  void main(){
    float key=branch.y,twig=branch.z,stage=branch.w;
    float cut=hash(twig+key*2.71),far=hash(key+twig*9.73);
    bool forked=twig>0.;
    float pulse=sat((age-first.w)/max(.0001,last.w-first.w));
    if(last.w<.001||target.z==6.)pulse=1.;
    float after=(age-last.w)*period;
    float alpha=target.x>=1.?1.:1.-smoothstep(mix(last.w,target.x,.34),target.x,age);
    alpha*=step(first.w,age);
    if(k==16.)alpha*=smoothstep(.0,.09,age)*(1.-smoothstep(.82,.99,age));
    if(alpha<.001){gl_Position=vec4(0.,0.,-2.,1.);return;}
    float u=uv.x,base=.08+.82*cut;
    float lead=pow(pulse,.81);
    float j=forked?sat((lead-base)*7.):lead;
    float f=u*j;
    vec3 p;
    if(!forked){
      p=line(f,key);
    }else{
      vec3 anchor=line(base,key);
      vec3 flow=normalize(line(base+.021,key)-anchor+vec3(.00001));
      vec3 offset=normalize(hash3(key+twig*32.1)+vec3(.00001));
      vec3 dir=normalize(flow*.71+offset*.87+vec3(.00001));
      float size=(.32+far*1.42)*(k==9.?.32:k==13.?1.21:1.);
      if(stage>.5){
        float mark=.21+.52*hash(twig+34.);
        anchor+=dir*(size*mark)+jitter(mark,8.,key+twig)*.22*chaos*4.*mark*(1.-mark);
        dir=normalize(dir*.73+hash3(twig+33.)*.72+vec3(.00001));
        size*=.48;
      }
      p=anchor+dir*(f*size)+jitter(f,8.,key+twig+stage*19.)*.22*chaos*4.*f*(1.-f);
      p.xz+=breeze*f*f*.022;
      if(k==13.)p.y=.13+abs(p.y-anchor.y)*.091;
      alpha*=smoothstep(.0,.25,j)*(.48+.52*pow(.5+.5*cos(age*TAU*7.+key+twig*6.),2.));
    }
    float rf=k==13.?.65:1.;
    float amp=target.x>=1.?1.:1.+.84*step(0.,after)*exp(-max(.0,after)*6.);
    float voltage=volt*amp*(.79+.21*sin(age*TAU*9.+key));
    if(k==9.)voltage*=.81;
    if(k==10.)voltage*=.71;
    if(k==0.||k==2.||k==18.)voltage*=.86;
    float radius=stroke*(.19+.129*voltage)*target.y*rf;
    if(forked)radius*=mix(.48,.272,stage)*(.28+.72*(1.-u));
    vec4 eye=modelViewMatrix*vec4(p,1.);
    // The projected tangent controls the ribbon normal. A centred finite
    // difference keeps the core joined even across a sharp fork.
    vec3 tangent=forked?p-line(base,key):line(min(1.,f+.012),key)-line(max(.0,f-.012),key);
    vec2 delta=(mat3(modelViewMatrix)*tangent).xy;
    vec2 N=normalize(vec2(-delta.y,delta.x)+vec2(.0001));
    float size=length(modelViewMatrix[0].xyz);
    eye.xy+=N*position.y*radius*size;
    gl_Position=projectionMatrix*eye;
    float lit=target.x>=1.?1.:1.-smoothstep(.18,.93,age-last.w);
    if(forked)lit*=.6*(1.-smoothstep(.57,1.,u));
    float channel=target.x>=1.?peak(fract(u-age*2.+.5)-.5,18.)*.56:peak((1.-u)-after*5.7,8.)*step(0.,after);
    alpha*=smoothstep(.0,.12,p.y);
    beam=vec4(position.y,u,alpha*lit,voltage);
    profile=vec3(channel,stage,forked?1.:0.);
  }
`;
const arcFragment = `
  varying vec4 beam;
  varying vec3 profile;
  void main(){
    float d=abs(beam.x),branch=profile.z;
    float aa=clamp(.66*fwidth(beam.x),.008,.41);
    float fil=1.-smoothstep(.019,.059+aa,d);
    fil*=.091/max(.091,aa+.04);
    float haze=exp(-d*5.)*(1.-smoothstep(.68,1.,d));
    float power=beam.w*(1.+.36*profile.x);
    float pulse=.85+.15*sin(beam.y*28.-age*TAU*13.);
    float feather=haze*(.41+branch*.15);
    vec3 rgb=deep*.6+mid*(.78+1.47*haze)*pulse;
    rgb+=tip*(.58*haze+fil*1.85+profile.x*.55);
    emit(rgb*power,beam.z*(feather+fil));
  }
`;
//#endregion
//#region src/packs/electric/corona.js
const chargeVertex = `
  attribute vec4 first,last;
  varying vec4 power;
  varying vec2 uv0;
  void main(){
    float on=last.x,off=last.y,kind=last.z;
    float e=(age-on)*period;
    float alpha=rise(on,on+.037,age)*(1.-rise(off-.075,off,age));
    if(off==1.)alpha=1.;
    if(kind>0.)alpha=step(.0,e)*(1.-smoothstep(.15,.83,e));
    if(alpha<.001){gl_Position=vec4(-2.,-2.,0.,1.);return;}
    float size=first.w*(kind>0.?.75+1.85*(1.-exp(-4.3*max(.0,e))):1.6+.42*charge);
    vec3 world=first.xyz;
    vec4 view=modelViewMatrix*vec4(world,1.);
    uv0=position.xy;
    if(kind==2.){
      world.xz+=position.xy*size;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
    }else{
      view.xy+=position.xy*size*length(modelViewMatrix[0].xyz);
      gl_Position=projectionMatrix*view;
    }
    power=vec4(alpha,e,kind,last.w);
  }
`;
const chargeFragment = `
  varying vec4 power;
  varying vec2 uv0;
  void main(){
    float d=length(uv0);
    if(d>1.)discard;
    float theta=atan(uv0.y,uv0.x+.00001);
    float t0=power.y;
    float veil=exp(-d*d*5.)*(1.-smoothstep(.71,1.,d));
    float glow=exp(-d*7.);
    float x=exp(-abs(uv0.y)*87.)*(1.-smoothstep(.09,.95,abs(uv0.x)));
    float star=pow(.5+.5*cos(6.*theta+.55*sin(theta*21.)+power.w),7.);
    if(power.z==2.){
      float tick=sqrt(sat(t0/.85));
      float rip=peak(d-.76*tick+.014*sin(23.*theta+9.*d),52.);
      float rays=pow(.5+.5*cos(29.*theta+sin(7.*theta+11.*d)*3.),8.);
      float split=peak(abs(fract(theta*2.7+.13*sin(d*21.+theta*2.))-.5)*d,93.);
      float light=.48*veil+.74*rip+.63*rays*veil+split*(1.-smoothstep(.28,.92,d));
      emit((mid*(.44+light)+tip*.21)*volt,power.x*light);
    }else if(power.z==1.){
      float light=2.1*glow+veil*.39+x*.73+star*glow;
      emit((mid*(.58+glow*.84)+tip*(x+glow))*volt,power.x*light);
    }else{
      float rim=peak(d-.23,50.);
      float core=1.-smoothstep(.02,.17,d);
      float flicker=.88+.12*sin(17.*theta+t*15.+power.w);
      float light=(.67*veil+glow+core+star*glow+.56*x+rim*.36)*flicker;
      vec3 c=mid*.84+tip*(glow+core+x*.41+rim*.53);
      emit(c*volt,power.x*light*(.74+.28*charge));
    }
  }
`;
const fleckVertex = `
  attribute vec4 first,last;
  varying vec3 q;
  void main(){
    float life=last.x,idx=last.y;
    float h=hash(idx),f=hash(idx+73.),j=hash(idx+129.),a=h*TAU;
    bool continuous=last.z>.5;
    float sec=(age-first.w)*period;
    float u=continuous?fract(age*2.+f):(sec-j*.046)/life;
    if(u<=0.||u>=1.){gl_Position=vec4(-2.,-2.,0.,1.);return;}
    vec3 dir=vec3(cos(a),2.42*f-1.21,sin(a));
    if(first.y<.3)dir.y=abs(dir.y)+.61;
    vec3 vel=dir*(.55+2.67*j);
    vec3 p=first.xyz;
    if(continuous){
      p+=vel*(.63+.42*sin(TAU*u))+.42*spin(a+age*TAU,1.,u);
      p.y+=u*.61;
    }else{
      p+=vel*(1.-exp(-2.87*u))*.82;
      p.y-=3.26*u*u;
    }
    p.xz+=breeze*.12*u*u;
    vec4 eye=modelViewMatrix*vec4(p,1.);
    vec2 V=(mat3(modelViewMatrix)*(vel-vec3(0.,2.83*u,0.))).xy;
    vec2 D=normalize(V+vec2(.0001));
    float width=(.011+.024*j)*(continuous?.84:1.);
    float height=continuous?width:width*(1.+5.*(1.-u)*f);
    eye.xy+=(D*position.x*height+vec2(-D.y,D.x)*position.y*width)*length(modelViewMatrix[0].xyz);
    gl_Position=projectionMatrix*eye;
    float m=continuous?sin(u*3.141593)*.48:1.-smoothstep(.18,.98,u);
    q=vec3(position.xy,m*smoothstep(.03,.14,p.y));
  }
`;
const fleckFragment = `
  varying vec3 q;
  void main(){
    float d=dot(q.xy,q.xy);
    emit(mix(tip*1.38,mid,sat(d))*volt,exp(-3.85*d)*q.z);
  }
`;
const sphereVertex = `
  varying vec3 localPosition,eyePosition;
  void main(){
    localPosition=position;
    float radius=k==11.?1.77:k==10.?.39+.7*charge:k==17.?.53:.84;
    vec4 v=modelViewMatrix*vec4(position*radius+vec3(0.,k==17.?.61:2.65,0.),1.);
    eyePosition=v.xyz;
    gl_Position=projectionMatrix*v;
  }
`;
const sphereFragment = `
  varying vec3 localPosition,eyePosition;
  void main(){
    vec3 N=normalize(cross(dFdx(eyePosition),dFdy(eyePosition))+vec3(.00001));
    float fres=pow(max(0.,1.-abs(dot(N,normalize(-eyePosition)))),2.);
    vec3 p=localPosition;
    float a=atan(p.x,p.z+.001);
    float field=p.y*17.+3.*sin(4.*a+p.y*7.+TAU*age)+1.2*sin(13.*a+TAU*age*2.);
    float fork=pow(.5+.5*sin(field+4.*TAU*age),11.);
    float intensity=.16+fres*.75+.41*fork;
    float life=k==11.?1.:charge;
    vec3 c=mix(deep,mid,.52+.31*fork)+tip*fres*.51;
    emit(c*volt,life*intensity);
  }
`;
const metalVertex = `
  varying vec3 localPosition,eyePosition;
  void main(){
    localPosition=position;
    vec4 v=modelViewMatrix*vec4(position,1.);
    eyePosition=v.xyz;
    gl_Position=projectionMatrix*v;
  }
`;
const metalFragment = `
  varying vec3 localPosition,eyePosition;
  void main(){
    vec3 N=normalize(cross(dFdx(eyePosition),dFdy(eyePosition))+vec3(.00001));
    vec3 V=normalize(-eyePosition);
    float rim=pow(max(.0,1.-abs(dot(N,V))),3.);
    float spec=pow(abs(dot(N,normalize(V+vec3(-.43,.95,.6)))),17.);
    float glow=k==16.?exp(-abs(localPosition.y-.24-4.88*age)*3.):.24+.13*cos(localPosition.y*13.-TAU*age);
    vec3 col=vec3(.16,.11,.08)*(.6+.31*N.y)+mid*(glow*.76+rim*.31)+tip*(spec+.27*rim);
    emit(col,.97);
  }
`;
const cloudVertex = `
  attribute vec4 first,last;
  varying vec2 uv0;
  varying vec4 drift;
  void main(){
    vec3 world=first.xyz;
    world.xz+=breeze*.035*(age-.5);
    float flash=0.;
    for(int i=0;i<3;i++){
      float contact=i==0?.30:i==1?.46:.69;
      float dt=age-contact;
      float x=i==0?0.:i==1?-1.42:.67;
      flash+=peak(dt,19.)*peak(x-world.x,.68);
    }
    vec4 eye=modelViewMatrix*vec4(world,1.);
    eye.xy+=position.xy*vec2(1.37,.61)*first.w*length(modelViewMatrix[0].xyz);
    gl_Position=projectionMatrix*eye;
    uv0=position.xy;drift=vec4(last.xy,flash,first.w);
  }
`;
const cloudFragment = `
  varying vec2 uv0;
  varying vec4 drift;
  ${noiseGrid1d}
  void main(){
    vec2 p=uv0;
    vec2 q=p*vec2(3.77,2.1)+drift.xy*14.-vec2(.37*t,.18*t);
    float mist=noise(q)*.61+noise(q*2.1+.23*t)*.28+noise(q*5.1)*.11;
    float d=length(p)+.68*(.57-mist);
    float fade=1.-smoothstep(.49,.98,d);
    fade*=1.-smoothstep(.73,1.,max(abs(p.x),abs(p.y)));
    float light=mist*mist*(.73-.33*p.y)+drift.z*1.3;
    vec3 c=mix(vec3(.012,.019,.042),mid*.47,sat(light));
    c+=tip*drift.z*mist*.51;
    emit(c,fade*(.31+.47*mist));
  }
`;
//#endregion
//#region src/packs/electric/index.js
function instances(base, attributes, rows) {
	const g = instancedFromOwned(base);
	g.instanceCount = rows.length;
	attributes.forEach((name, j) => {
		const data = new Float32Array(4 * rows.length);
		for (let i = 0; i < rows.length; i++) {
			const row = rows[i];
			for (let channel = 0; channel < 4; channel++) data[i * 4 + channel] = row[j * 4 + channel];
		}
		g.setAttribute(name, new T.InstancedBufferAttribute(data, 4));
	});
	return g;
}
function electric(group, r) {
	const k = r.variant, period = r.duration;
	const lod = r.quality === "eco" ? Math.max(2, r.lod | 0) : r.lod | 0;
	const { paths, poles, hits } = circuit(k);
	const u = (value) => ({ value }), [deep, mid, tip] = r.colors.map((c) => u(new T.Color(c)));
	const uniforms = {
		t: u(0),
		age: u(0),
		k: u(k),
		period: u(period),
		seed: u((r.seed ?? r.id) % 293),
		volt: u((r.voltage ?? 1) * (r.style === "natural" ? .81 : 1)),
		stroke: u(r.width ?? 1),
		chaos: u(r.turbulence ?? 1),
		breeze: u(new T.Vector2()),
		endFade: u(1),
		charge: u(0),
		deep,
		mid,
		tip
	};
	function draw(name, geometry, vs, fs, order, add = true) {
		const material = fxMaterial({
			uniforms,
			transparent: true,
			side: T.DoubleSide,
			forceSinglePass: true,
			depthWrite: false,
			blending: add ? T.AdditiveBlending : T.NormalBlending,
			colorspace: false,
			vertex: field + vs,
			fragment: field + output + fs
		});
		const mesh = new T.Mesh(geometry, material);
		mesh.name = name;
		mesh.renderOrder = order;
		mesh.frustumCulled = false;
		group.add(mesh);
		return mesh;
	}
	const lines = [], flares = [], flecks = [];
	const detail = [
		1,
		.72,
		.51,
		.28
	][lod];
	const forks = Math.max(0, Math.round((r.branches ?? 7) * detail));
	const density = (r.density ?? 1) * detail;
	paths.forEach(({ a, b, from, to, off, w, m, i, n }, j) => {
		const path = [
			...a,
			from,
			...b,
			to,
			off,
			w,
			m,
			i,
			n,
			31.7 * j + 7
		];
		lines.push([
			...path,
			0,
			0
		]);
		if (m === 9) return;
		for (let l = j; l < forks * (paths.length > 1 ? 2 : 1); l += paths.length) {
			lines.push([
				...path,
				l + 1,
				0
			]);
			if (lod < 2 && l % 2 === 0) lines.push([
				...path,
				l + 1,
				1
			]);
		}
	});
	const plane = (n) => new T.PlaneGeometry(2, 2, n || 1, 1);
	if (k === variantId.summit) {
		const rows = [];
		for (let j = 0; j < Math.ceil(detail * 23); j++) {
			const a = .391 * j % 1, b = .618 * j % 1;
			rows.push([
				(a - .5) * 6.23,
				5.99 + .36 * Math.cos(j * 2.7),
				1.79 * (b - .5),
				1.07 + .56 * b,
				a,
				b,
				0,
				0
			]);
		}
		draw("Thunderhead", instances(plane(), ["first", "last"], rows), cloudVertex, cloudFragment, 2, false);
	}
	draw("Leader paths and corona", instances(plane([
		119,
		88,
		57,
		35
	][lod]), [
		"first",
		"last",
		"target",
		"branch"
	], lines), arcVertex, arcFragment, 5);
	function sparks(p, t, n, continuous) {
		for (let j = 0; j < n; j++) flecks.push([
			...p,
			t,
			.46 + .48 * (j * .618 % 1),
			flecks.length + 1,
			+continuous,
			0
		]);
	}
	for (const { p, size, on, off } of poles) flares.push([
		...p,
		size,
		on,
		off,
		0,
		flares.length
	]);
	for (const { at, point, power } of hits) {
		flares.push([
			...point,
			power,
			at,
			1,
			1,
			flares.length
		]);
		if (point[1] < .5) flares.push([
			point[0],
			.122,
			point[2],
			power * 1.31,
			at,
			1,
			2,
			flares.length
		]);
		sparks(point, at, Math.floor(214 * density * power), false);
	}
	if (!hits.length) sparks(center, 0, Math.ceil(174 * density), true);
	if (flares.length) draw("Terminal light and scorch", instances(plane(), ["first", "last"], flares), chargeVertex, chargeFragment, 6);
	if (flecks.length) draw("Ion spray", instances(plane(), ["first", "last"], flecks), fleckVertex, fleckFragment, 7);
	if ((/* @__PURE__ */ new Set([
		10,
		11,
		17
	])).has(k)) draw("Charged dielectric", new T.SphereGeometry(1, Math.ceil(60 * detail), Math.ceil(34 * detail)), sphereVertex, sphereFragment, 4);
	if (k === variantId.tesla) {
		const column = new T.CylinderGeometry(.31, .38, 3.37, Math.ceil(48 * detail)).translate(0, 1.71, 0);
		const cap = new T.TorusGeometry(.74, .218, 14, Math.ceil(62 * detail)).rotateX(Math.PI * .5).translate(0, 3.44, 0);
		draw("Insulated coil", column, metalVertex, metalFragment, 2, false);
		draw("Toroidal electrode", cap, metalVertex, metalFragment, 3, false);
	}
	if (k === variantId.ladder) for (const d of [-1, 1]) draw("Diverging electrode", new T.CylinderGeometry(.041, .059, 5.55, 14).rotateZ(-d * Math.atan(.33)).translate(d * 1.33, 2.64, 0), metalVertex, metalFragment, 3, false);
	const ease = T.MathUtils.smoothstep;
	return (time, x = 0, z = 0) => {
		const p = r.loop ? time / period % 1 : Math.max(0, Math.min(1, time / period));
		uniforms.t.value = p * period;
		uniforms.age.value = p;
		uniforms.breeze.value.set(x, z);
		uniforms.charge.value = r.loop ? .64 + .31 * Math.cos(p * Math.PI * 4) : ease(p, 0, .33) * (1 - ease(p, k === variantId.pulse ? .36 : .54, k === variantId.pulse ? .61 : .82));
		uniforms.endFade.value = r.loop ? 1 : ease(p, 0, .117) * (1 - ease(p, .82, 1));
	};
}
//#endregion
//#region src/packs/electric/runtime.js
var runtime_default = definePackRuntime({
	key: "electric",
	kinds: [defineRuntime({
		kind: "electric",
		render: electric,
		flat: drawElectric,
		camera: electricCamera,
		loopRestart: true
	})]
});
//#endregion
export { runtime_default as default };
