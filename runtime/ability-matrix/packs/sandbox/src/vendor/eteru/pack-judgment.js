/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { A as sat, M as sq, g as noise2, r as fxMaterial, w as hash21_a } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { i as instancedPlane } from "./instanced.js";
import { t as eruption } from "./eruption.js";
import * as T from "three";
//#region src/packs/judgment/motion.js
const unit = (x) => Math.max(0, Math.min(1, x));
function flight(s, p) {
	const u = unit((p - s.cine.launch) / (s.cine.hit - s.cine.launch));
	return u * (.65 + .35 * u);
}
function centerAt(s, f, out = []) {
	const c = s.cine, t = f * c.turn + c.angle;
	const side = Math.sin(Math.PI * f) * c.lateral;
	out[0] = side * Math.cos(t);
	out[1] = c.height * (1 - f);
	out[2] = side * Math.sin(t);
	return out;
}
function headAt(s, p) {
	return centerAt(s, flight(s, p));
}
function frontAt(s, p) {
	const { hit, wave } = s.cine;
	return 13.6 * (1 - Math.exp(-.72 * Math.max(0, (p - hit) / (wave - hit))));
}
function smooth(a, b, x) {
	const t = unit((x - a) / (b - a));
	return t * t * (3 - 2 * t);
}
//#endregion
//#region src/packs/judgment/flatPaths.js
const { sin: sin$1, cos: cos$1, PI: PI$1 } = Math, tau$2 = PI$1 * 2;
let previous;
function pattern(seed) {
	const salt = seed % 311 * .43;
	if (previous?.salt === salt) return previous;
	const samples = [];
	function random(i) {
		if (samples[i] !== void 0) return samples[i];
		const x = sin$1(i * 17.73 + salt) * 8234.82, value = x - Math.floor(x);
		if (i >= 0 && i < 2048) samples[i] = value;
		return value;
	}
	return previous = {
		salt,
		random,
		rail: /* @__PURE__ */ new Float64Array(344),
		point: []
	};
}
function cracks(random) {
	const paths = [];
	for (let j = 0; j < 29; j++) {
		const a = tau$2 * random(j + 23), reach = 2 + random(j) * 4;
		const points = /* @__PURE__ */ new Float64Array(28);
		for (let k = 1; k <= 14; k++) {
			const theta = a + .29 * (random(k + j * 27) - .5);
			points[2 * k - 2] = cos$1(theta);
			points[2 * k - 1] = sin$1(theta);
		}
		paths.push({
			reach,
			points
		});
	}
	return paths;
}
function faults(ctx, front, cache) {
	const paths = cache.paths ??= cracks(cache.random);
	ctx.beginPath();
	for (const { reach, points } of paths) {
		const d = Math.min(front, reach);
		ctx.moveTo(0, .1);
		for (let k = 1; k <= 14; k++) ctx.lineTo(d * k / 14 * points[k * 2 - 2], .1 + .19 * d * k / 14 * points[k * 2 - 1]);
	}
}
function flightRail(s, progress, t, steps, cache) {
	const { rail, point } = cache, form = s.cine.form;
	for (let j = 0; j <= steps; j++) {
		const d = progress * j / steps, k = j * 4;
		const [x, y, z] = centerAt(s, d, point), wave = sin$1(PI$1 * d);
		rail[k] = x;
		rail[k + 1] = y - z * .094;
		rail[k + 2] = d;
		switch (form) {
			case 1:
				rail[k + 3] = 1.81 * wave + .03;
				break;
			case 2:
				rail[k + 3] = 1.42 * wave + .08;
				break;
			case 3:
				rail[k + 3] = 2.1 - .43 * wave;
				break;
			case 4:
				rail[k + 3] = .76 * wave + .44 * sin$1(d * 38.1 - t * 6.66);
				break;
			default: rail[k + 3] = .32 + .38 * wave;
		}
	}
	return rail;
}
function lane(ctx, { form, t, rail, steps, count }, i) {
	ctx.beginPath();
	const origin = tau$2 * i / count;
	for (let j = 0; j <= steps; j++) {
		const k = j * 4, d = rail[k + 2], spread = i < 0 ? 0 : rail[k + 3];
		let phi;
		switch (form) {
			case 1:
				phi = PI$1 * i + d * PI$1 * 1.72;
				break;
			case 2:
				phi = tau$2 * i / 3 + d * 21 - 3.2 * t;
				break;
			case 3:
				phi = tau$2 * i / 6 + t * .53;
				break;
			case 4:
				phi = origin + 15 * d - 4 * t + 3 * sin$1(d * 13);
				break;
			default: phi = origin + 15 * d - 4 * t;
		}
		ctx.lineTo(rail[k] + spread * cos$1(phi), rail[k + 1] - spread * .13 * sin$1(phi));
	}
}
//#endregion
//#region src/packs/judgment/flat.js
const { sin, cos, PI, exp, abs, max, min } = Math, tau$1 = 2 * PI;
function drawJudgment(ctx, s, t, wx = 0, wz = 0) {
	const c = s.cine, H = c.height, p = t / s.duration, f = flight(s, p), [ink, amber, white] = s.colors;
	const [hx, hy, hz] = centerAt(s, f), front = frontAt(s, p), dt = (p - c.hit) * s.duration, echo = (p - c.echo) * s.duration;
	const S = (a, b) => smooth(a, b, p), lid = S(0, .1) * (1 - S(c.hit + .012, c.hit + .155)), on = S(.044, .17);
	const charge = S(c.launch * .43, c.launch - .022) * (1 - S(c.launch, c.hit));
	const flow = lid * S(.072, c.launch * .57) * (1 - S(c.hit - .08, c.hit + .083));
	const echoHit = c.form === 4 && echo >= 0 ? exp(-echo * 3.7) : 0;
	const flash = dt < 0 ? 0 : exp(-dt * 3.1);
	const thrust = S(c.launch - .014, c.launch + .016) * (1 - S(c.hit + .028, c.hit + .106)) + echoHit;
	const spin = t * (c.school === 7 ? -.51 : .19) + .59 * S(c.launch * .65, c.launch + .022);
	const fade = ctx.globalAlpha * (1 - S(.84, .997)) * (s.style === "natural" ? .78 : 1);
	const wide = s.style === "toon" ? 1.68 : s.style === "stylized" ? 1.22 : 1;
	const low = s.lod > 1, order = c.order;
	const cache = pattern(s.seed ?? s.id), { random } = cache;
	ctx.save();
	ctx.lineWidth = .016;
	ctx.lineJoin = "round";
	ctx.lineCap = "round";
	ctx.globalCompositeOperation = "lighter";
	const draw = (color, a, w) => {
		ctx.globalAlpha = unit(a * fade);
		ctx.strokeStyle = color;
		ctx.lineWidth = w * wide;
		ctx.stroke();
	};
	const dot = (x, y, r, color, a) => {
		if (r <= 0 || a <= 0) return;
		ctx.beginPath();
		ctx.arc(x, y, r, 0, tau$1);
		ctx.globalAlpha = unit(a * fade);
		ctx.fillStyle = color;
		ctx.fill();
	};
	const glow = (x, y, r, color, a) => {
		if (a < .002 || r < .001) return;
		const paint = ctx.createRadialGradient(x, y, 0, x, y, r);
		paint.addColorStop(0, color);
		paint.addColorStop(.21, color + "90");
		paint.addColorStop(.52, color + "36");
		paint.addColorStop(1, color + "00");
		dot(x, y, r, paint, a);
	};
	const ring = (cx, cy, radius, aspect, { color, alpha, width, angle = 0 }) => {
		if (radius <= 0 || alpha <= .001) return;
		ctx.beginPath();
		ctx.ellipse(cx, cy, radius, radius * aspect, angle, 0, tau$1);
		draw(color, alpha, width);
	};
	const line = (x, y, X, Y) => {
		ctx.moveTo(x, y);
		ctx.lineTo(X, Y);
	};
	const burst = (x, y, r, power, flare = white) => {
		glow(x, y, r * 1.32, ink, power * .44);
		glow(x, y, r, amber, power * .66);
		glow(x, y, r * .48, flare, power * .89);
		if (c.school === 3) {
			ctx.globalCompositeOperation = "source-over";
			dot(x, y, r * .15, "#070419", power);
			ctx.globalCompositeOperation = "lighter";
			ring(x, y, r * .15, 1, {
				color: white,
				alpha: power,
				width: .022
			});
		} else dot(x, y, r * .084, white, power);
		ctx.beginPath();
		for (let i = 0; i < 18; i++) {
			const a = i * tau$1 / 18 + spin, q = (.22 + random(i) * .56) * r;
			line(x, y, x + q * cos(a), y + q * sin(a));
		}
		draw(amber, power * .18, .013 * r);
		ctx.beginPath();
		line(x - r, y, x + r, y);
		line(x, y - r * .61, x, y + r * .61);
		draw(white, power * .61, r * .006);
		draw(amber, power * .11, r * .031);
		ring(x, y, r * .36, .51, {
			color: white,
			alpha: power * .73,
			width: .018,
			angle: spin * .46
		});
	};
	const frame = {
		ctx,
		s,
		c,
		t,
		H,
		p,
		f,
		hx,
		hy,
		hz,
		front,
		dt,
		echo,
		echoHit,
		flash,
		thrust,
		charge,
		flow,
		lid,
		on,
		spin,
		order,
		low,
		ink,
		amber,
		white,
		wx,
		wz,
		cache,
		random,
		draw,
		dot,
		ring,
		glow,
		line,
		burst,
		S
	};
	if (lid > .002) inscription(frame);
	if (f > 0 && thrust > .001) lance(frame);
	if (dt >= 0) impact(frame);
	ctx.restore();
}
function engrave(ctx, line, school, side) {
	ctx.moveTo(4.44, 0);
	ctx.lineTo(4.82, side * .123);
	ctx.lineTo(5.43, 0);
	ctx.moveTo(3.83, 0);
	if (school === 0 || school === 6) {
		ctx.lineTo(1.15, side * .85);
		ctx.lineTo(3.47, side * .063);
		if (school === 6) ctx.rect(1.6, -.32, 1.59, .64);
	} else if (school === 1 || school === 2) {
		line(1.1, 0, 3.81, 0);
		for (let j = 0; j < 3; j++) line(1.3 + .67 * j, 0, 2.15 + .67 * j, side * .76);
	} else {
		ctx.bezierCurveTo(3.47, 1.23 * side, 1.71, side * (.66 + .23 * (school % 4)), 1.28, 0);
		ctx.quadraticCurveTo(2.42, -.19 * side, 3.19, .67 * side);
	}
}
function inscription({ ctx, s, c, t, H, p, S, lid, on, flow, spin, order, low, ink, amber, white, random, draw, ring, dot, glow, line, burst, charge, thrust }) {
	ctx.save();
	ctx.translate(0, H);
	ctx.scale(1, .77 - .53 * S(c.launch - .035, c.launch + .043));
	const R = .39 + .61 * S(0, .113);
	ctx.scale(R, R);
	glow(0, 0, 5.75, ink, lid * .55);
	for (const rad of [
		1.25,
		1.43,
		2.97,
		3.83,
		4.03,
		4.53,
		4.64
	]) {
		ring(0, 0, rad, 1, {
			color: amber,
			alpha: lid * .94,
			width: .022
		});
		ring(0, 0, rad, 1, {
			color: ink,
			alpha: lid * .37,
			width: .12
		});
	}
	ctx.save();
	ctx.rotate(spin);
	for (let i = 0; i < order; i++) {
		ctx.rotate(tau$1 / order);
		const opacity = lid * smooth(0, .075, p - .044 * (i / order));
		ctx.beginPath();
		engrave(ctx, line, c.school, -1);
		engrave(ctx, line, c.school, 1);
		draw(amber, opacity, .024);
		draw(ink, opacity * .19, .093);
		ring(3.43, 0, .146, 1, {
			color: ink,
			alpha: opacity,
			width: .054
		});
		dot(3.43, 0, .071, white, opacity);
	}
	ctx.restore();
	ctx.save();
	ctx.rotate(-.65 * spin);
	ctx.beginPath();
	for (let i = 0; i < 80; i++) {
		ctx.rotate(tau$1 / 80);
		const side = random(i) < .52 ? 1 : -1;
		line(4.18, 0, 4.4, 0);
		line(4.39, 0, 4.3, .076 * side);
		line(4.29, .076 * side, 4.23, -.075 * side);
		if (random(i + 42) > .5) line(4.18, 0, 4.26, .072 * side);
	}
	draw(white, lid * on, .034);
	ctx.beginPath();
	for (let i = 0; i < 216; i++) {
		ctx.rotate(tau$1 / 216);
		line(4.69, 0, i % 5 ? 4.78 : 4.86, 0);
	}
	draw(ink, lid * .68, .037);
	ctx.restore();
	const threads = order * (low ? 1 : 2), steps = low ? 24 : 60;
	for (let i = 0; i < threads; i++) {
		const q = random(i), a = tau$1 * i / threads + spin;
		let x = 0, y = 0;
		const trace = (v) => {
			const phi = a - v * (3.46 + q * 1.5) - v * v * 1.66;
			const r = (1 - v) * 4.53 + .03;
			x = r * cos(phi);
			y = r * sin(phi);
		};
		ctx.beginPath();
		for (let j = 0; j <= steps; j++) {
			trace(j / steps);
			ctx.lineTo(x, y);
		}
		draw(i % 3 ? amber : ink, flow * .52, .025);
		draw(i % 3 ? amber : ink, flow * .095, .105);
		const u = (t * (.75 + q * .17) + q * 8) % 1;
		trace(u);
		glow(x, y, .27, amber, flow);
		ctx.beginPath();
		for (let j = 0; j <= 10; j++) {
			trace(max(0, u - j * .015));
			ctx.lineTo(x, y);
		}
		draw(white, flow * .72, .034);
	}
	const motes = Math.max(22, Math.round((low ? 105 : 340) * (s.density ?? 1)));
	for (let i = 0; i < motes; i++) {
		const q = random(i), b = random(i + 47);
		const u = (q + t * (.23 + .46 * b)) % 1, a = tau$1 * random(i + 32) + spin - u * u * 4.9;
		const r = (1 - u) * (3.48 + 2.01 * b);
		dot(r * cos(a), r * sin(a), .008 + .025 * b * b, i % 3 ? white : ink, flow * sin(u * PI));
	}
	ctx.restore();
	burst(0, H, 1.12 + charge * 2.15, lid * unit(.16 + .87 * charge + thrust));
}
function lance({ ctx, s, c, t, f, cache, hx, hy, hz, low, dt, thrust, ink, amber, white, draw, burst }) {
	const count = c.form === 1 ? 2 : c.form === 2 ? 3 : c.form === 3 ? 6 : 9;
	const steps = low ? 35 : 85;
	const lanes = {
		form: c.form,
		t,
		steps,
		count,
		rail: flightRail(s, f, t, steps, cache)
	};
	for (let i = -1; i < count; i++) {
		lane(ctx, lanes, i);
		if (i < 0) {
			draw(ink, thrust * .16, 1.3);
			draw(amber, thrust * .34, .68);
			draw(amber, thrust * .97, .31);
			draw(white, thrust, .17);
		} else {
			draw(i % 2 ? ink : amber, thrust * .47, .11);
			draw(white, thrust * .52, .025);
		}
	}
	burst(hx, hy - hz * .094, 1.97, thrust * (1 - smooth(0, .12, dt)));
}
function impact(frame) {
	const { ctx, s, c, dt, front, echo, echoHit, flash, low, wx, wz, cache, random, ring, draw, line, glow, burst, ink, amber, white } = frame;
	const strength = 1 - smooth(.37, 1.39, dt);
	ring(0, .19, front, .18, {
		color: white,
		alpha: strength,
		width: .054
	});
	ring(0, .19, front, .18, {
		color: ink,
		alpha: strength * .52,
		width: .31
	});
	ring(0, .19, .94 * front, .18, {
		color: amber,
		alpha: strength * .71,
		width: .086
	});
	if (c.form === 4 && echo > 0) ring(0, .19, 11 * echo, .18, {
		color: white,
		alpha: echoHit,
		width: .145
	});
	faults(ctx, front, cache);
	draw(amber, .84, .019);
	draw(ink, .26, .079);
	const n = max(32, Math.round((low ? 193 : 615) * (s.density ?? 1)));
	for (let i = 0; i < n; i++) {
		const a = tau$1 * random(i), q = random(i + 71), b = random(i + 94), d = dt - .19 * b;
		if (d < 0) continue;
		const r = (.12 + d / (1 + .62 * d)) * (1.9 + 7.86 * q);
		const x = r * cos(a) + wx * .078 * d * d, y = .14 + d * (1.52 + 7.89 * b - 5.8 * d) - .11 * (r * sin(a) + wz * .08 * d * d);
		if (y < 0) continue;
		if (i % 6 === 0) {
			ctx.beginPath();
			ctx.ellipse(x, y, .043, .19, b * 6 + d * 3, 0, tau$1);
			draw(ink, .64, .029);
		} else {
			ctx.beginPath();
			line(x, y, x + .21 * q * cos(a), y + .034 * (1.52 + 7.8 * b - 11.6 * d));
			draw(i % 2 ? amber : white, .73, .027);
		}
		if (i < 31) glow(x, y, .51 + d, amber, strength * .073);
	}
	if (c.school && dt < 2.1) recoil(frame);
	if (dt < .98) jets(frame, strength);
	burst(0, .35 + smooth(0, .49, dt), 3.36 + 3.33 * smooth(0, .35, dt), unit(flash * 1.3 + echoHit + .34 * strength));
	glow(0, .39, 4.31, ink, .44 * exp(-dt * .83));
}
function recoil({ ctx, c, t, dt, ink, amber, white, dot, draw, ring, random }) {
	const jitter = Math.floor(t * 16);
	for (let i = 0; i < 15; i++) {
		const a = tau$1 * i / 15, b = random(i + 17), q = random(i + 233), d = dt - .174 * b;
		if (d <= 0) continue;
		const rise = smooth(.03, .46 + q * .17, d), vis = rise * (1 - smooth(.8 + b * .49, 2.1, d));
		const x = cos(a), y = sin(a) * .18, h = (1.87 + q * 4.68) * rise;
		ctx.beginPath();
		if (c.school === 1) {
			const foot = (1.26 + 2.71 * b) * x;
			ctx.moveTo(foot - .37, 2 * y);
			ctx.lineTo(foot + x * h * .46, h);
			ctx.lineTo(foot + .37, 2 * y);
		} else if (c.school === 2) for (let j = 0; j <= 16; j++) {
			const u = j / 16;
			ctx.lineTo(x * (1.93 + 4.3 * b) * (1 - .68 * u) + random(i + j + jitter) - .5, u * (2.5 + 5.22 * q));
		}
		else if (c.school === 3) {
			if (!i) {
				dot(0, 2.52 * rise, 2.77 * rise, "#070419", vis);
				continue;
			}
			ring(0, 2.52 * rise, (2.81 + q * .99) * rise, .22, {
				color: amber,
				alpha: vis * .54,
				width: .047,
				angle: .55 * sin(a * 7 + t * .6)
			});
			continue;
		} else if (c.school === 4) {
			ctx.moveTo(x * .42, 0);
			ctx.quadraticCurveTo(x * 2.7, h * 1.16, x * rise * 5.12, h * .43);
			ctx.quadraticCurveTo(x * 2.7, h * .72, x * .42, 0);
		} else if (c.school === 5) {
			ctx.moveTo(x * 3.63 - .43, y * 3);
			ctx.lineTo(x * 3.63 - .43, h * .77);
			ctx.lineTo(x * 3.63, h);
			ctx.lineTo(x * 3.63 + .43, h * .77);
			ctx.lineTo(x * 3.63 + .43, y * 3);
		} else if (c.school === 6) {
			ctx.moveTo(x * 1.22, 0);
			ctx.quadraticCurveTo(x * 3.3, h * 1.3, x * (2.57 + 3.62 * q), h * .39);
		} else {
			ctx.moveTo(x * 4.61 - .76, 2 * y);
			ctx.quadraticCurveTo(x * 3.2, h * .75, x * 4.09, h * .49);
			ctx.lineTo(x * 4.61 + .76, 2 * y);
		}
		draw(ink, vis * .4, .26);
		draw(amber, vis * .82, .089);
		draw(white, vis * .67, .016);
	}
}
function jets({ ctx, c, dt, amber, white, draw, random }, strength) {
	const length = min(1, dt * 1.88 + .12), height = c.school === 5 ? 1.46 : .93;
	for (let i = 0; i < 18; i++) {
		const a = random(i) * tau$1, q = random(36 + i);
		ctx.beginPath();
		for (let j = 0; j <= 24; j++) {
			const h = length * (j / 24);
			const x = h * (2.08 + 5.33 * q) * cos(a + .15 * h * sin(7 * h + a));
			const y = (1 - .84 * q) * 6.3 * sin(PI * h) * height + .2;
			ctx.lineTo(x, y);
		}
		draw(amber, strength * .26, .086);
		draw(white, strength * .63, .022);
	}
}
//#endregion
//#region src/packs/judgment/common.js
const shared = `
uniform vec3 ink,amber,white;
uniform vec2 wind;
uniform vec3 head;
uniform float zt,p,school,form,orderNo,H,spin,charge,seal,thrust,flight,age,echo,front,burst,flow,opening,afterlight,seed,styleMode,grain;
uniform vec3 curve;
const float PI=3.14159265359,TAU=6.28318530718;
vec2 unit(float a){return vec2(cos(a),sin(a));}
${sat}
${sq}
${hash21_a}
${noise2}
float mist(vec2 q){
  float n=.5*noise2(q); q=mat2(1.71,-1.27,1.27,1.71)*q+3.1;
  n+=.25*noise2(q);q=mat2(1.1,-1.81,1.81,1.1)*q+6.3;
  n+=.15*noise2(q)+.1*noise2(q*2.35);
  return n;
}
vec3 path(float f){
  vec2 xz=unit(curve.z+f*curve.y)*sin(PI*f)*curve.x;
  return vec3(xz.x,H*(1.-f),xz.y);
}
vec3 grade(vec3 col){
  if(styleMode==1.)return mix(col,vec3(dot(col,vec3(.25,.65,.1))),.25)*.79;
  if(styleMode==2.)return col*1.14;
  if(styleMode==3.)return floor(col*5.+.42)/5.;
  return col;
}
`;
const finish = `
  #include <colorspace_fragment>
`;
const planeVertex = `
  varying vec2 uv0;
  void main(){
    uv0=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
//#endregion
//#region src/packs/judgment/aftermath.js
const vertex = `
  attribute vec4 organ;
  varying vec2 localUV;
  varying vec3 objectPoint;
  varying float opacity;
  varying float flank;
  void main(){
    float a=organ.x,q=organ.y,b=organ.z,k=organ.w;
    float d=age-.174*b;
    float t=smoothstep(.03,.46+q*.17,d);
    float pace=smoothstep(.13,1.34,d);
    float y=uv.y,x=uv.x*2.-1.,phi=uv.x*TAU;
    localUV=vec2(x,y);
    vec3 loc=vec3(0.);
    float vis=smoothstep(-.012,.11,d)*(1.-smoothstep(.8+b*.49,2.1,d));
    if(vis==0.||afterlight==0.){gl_Position=vec4(0.,0.,2.,1.);return;}
    ${`
    if(school==1.){
      // Prismatic stalagmites for the frost scripts.
      float radius=(.34+.44*b)*(1.-pow(y,4.))*(.84+.16*step(.22,y));
      float h=(1.87+q*4.68)*t;
      vec2 xz=unit(a)*(1.26+2.71*b+y*h*.46)+unit(phi+a)*radius*t;
      loc=vec3(xz.x,h*y-.13,xz.y);
    }else if(school==2.){
      // Each discharge forks several times with a short return stroke.
      float jitter=floor(zt*16.);
      float fork=hash(vec2(floor(y*17.),k+jitter))-.5;
      float radius=(1.93+4.3*b)*(1.-y*.68)+fork*(1.-y)*1.61;
      a+=.29*sin(7.*y+q*TAU)+.13*fork;
      vec2 xz=unit(a)*radius+unit(a+PI*.5)*x*(.027+.17*q);
      loc=vec3(xz.x,.06+y*(2.5+5.22*q),xz.y);
      vis*=pow(hash(vec2(jitter,k)),2.);
    }else if(school==3.){
      // Rotating accretion lanes around the dark core of an eclipse.
      if(k<.5){
        float rad=(1.18+1.89*t)*sin(y*PI);
        loc=vec3(rad*cos(phi),2.52*t+cos(y*PI)*(1.18+1.89*t),rad*sin(phi));
      }else{
        float theta=a+zt*2.7+TAU*y;
        float rad=(2.84+.94*q+.37*x*sin(PI*y))*t;
        float bank=.64*sin(a*7.+zt*.6);
        loc=vec3(rad*cos(theta),2.52*t+rad*bank*sin(theta),rad*cos(bank)*sin(theta));
      }
    }else if(school==4.){
      // Long translucent petals blossom sequentially and drift open.
      float bend=(.47+q*.43)*pace;
      float rad=(.57+3.33*y+1.2*y*y+1.21*b)*t;
      float broad=sin(y*PI)*(.55+.57*b)*(1.-.33*y);
      vec2 xz=unit(a)*rad+unit(a+PI*.5)*broad*x;
      float h=(.32+3.98*y+1.8*sin(y*PI)-3.4*y*y*bend)*(1.-.69*q);
      loc=vec3(xz.x,t*(h-.25*x*x*broad),xz.y);
    }else if(school==5.){
      // Lancet windows rise from the contact plane, then lose coherence.
      float radius=3.63+.38*floor(k/12.);
      float tx=(a+.24*x*(1.-pow(y,7.)));
      vec2 xz=unit(tx)*radius;
      loc=vec3(xz.x,.12+y*(3.28+2.83*b)*t,xz.y);
    }else if(school==6.){
      // Broad sheets of ejecta with a rough, rapidly collapsing lip.
      float width=(.34+.47*b)*sin(y*PI);
      float rad=1.22+t*y*(2.57+3.62*q);
      vec2 xz=unit(a)*rad+unit(a+PI*.5)*width*x;
      float h=(1.56+4.69*b)*sin(y*2.58)*t;
      loc=vec3(xz.x,max(.03,h*(1.-smoothstep(.4,1.03,d))),xz.y);
      vis*=1.-smoothstep(.63,1.13,d);
    }else{
      // A curling, continuous ring of translucent water with frothy ridges.
      float theta=a+.34*x;
      float curl=sin(y*PI-.27);
      float rad=1.8+3.16*pace+curl*(.74+.75*q);
      vec2 xz=unit(theta)*rad;
      float h=(1.23+1.6*b+.53*sin(theta*9.+zt*4.)+.39*cos(theta*12.-zt))*y*t;
      loc=vec3(xz.x,h*(1.-smoothstep(.47,1.47,d)),xz.y);
      vis*=1.-smoothstep(.84,1.5,d);
    }
`.trim()}
    loc.xz+=wind*.02*pace*y;
    opacity=vis*afterlight;
    objectPoint=loc;
    flank=k;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(loc,1.);
  }`;
const fragment = `
  varying vec2 localUV;
  varying vec3 objectPoint;
  varying float opacity;
  varying float flank;
  void main(){
    vec3 n=normalize(cross(dFdx(objectPoint),dFdy(objectPoint))+vec3(.000001));
    float x=abs(localUV.x),y=localUV.y;
    float vis=opacity;
    if(vis<.001)discard;
    float noise0=noise2(objectPoint.xy*4.7+objectPoint.zy*8.48);
    vec3 col=amber;
    if(school==1.){
      float cuts=abs(fract(localUV.x*3.)-.5);
      float spec=pow(abs(dot(n,normalize(vec3(.39,.21,.93)))),7.);
      float facets=.19+.81*sq(n.y+n.x*.67);
      col=ink*(.16+.42*y)+amber*(.07+.52*facets)+white*(spec*.58+pow(2.*cuts,9.)*.72+noise0*.09);
      vis*=.19+.23*y;
    }else if(school==2.){
      col=ink+white*1.92*exp(-x*8.);
      vis*=(1.-x)*sin(y*PI)*1.46;
    }else if(school==3.){
      if(flank<.5){
        float rim=pow(1.-abs(n.z),2.);
        col=ink*(.11+.77*rim)+amber*rim+.04*white*noise0;
      }else{
        col=amber+white*.47;
        vis*=(1.-x)*sin(PI*y)*(.1+.44*noise0);
      }
    }else if(school==4.){
      float veins=pow(.5+.5*cos(y*72.-x*5.44),9.)*(1.-x);
      col=mix(ink,amber,y)+white*(.42*veins+.93*pow(x,17.)+.51*exp(-x*11.));
      vis*=.41+.38*x;
    }else if(school==5.){
      float arch=abs(length(vec2(x*.36,y-.58))-.37);
      float lattice=exp(-19.*abs(fract((x+y*4.)*2.)-.5));
      col=amber+white*(exp(-arch*157.)+pow(x,23.)+.17*lattice);
      vis*=.13+.56*pow(x,11.)+.57*exp(-arch*151.)+.15*lattice;
    }else if(school==6.){
      float lip=mist(localUV*vec2(2.,6.)-zt*.66);
      col=ink+amber*(.48+lip)+white*.39*sq(lip);
      vis*=smoothstep(.17,.56,lip+.28*(1.-x))*sin(y*PI)*.57;
    }else{
      float rim=pow(y,8.);
      float water=mist(localUV*vec2(3.2,1.77)-zt*1.3);
      col=ink*.34+amber*water+white*rim*(.23+1.36*noise0);
      vis*=(1.-sq(x))*(.29+.29*y);
    }
    gl_FragColor=vec4(grade(col),max(.0,vis));
    ${finish}
  }`;
function aftermath(draw, c, detail, random) {
	const n = [
		0,
		17,
		31,
		11,
		18,
		12,
		23,
		15
	][c.school], rows = detail >= 2 ? 17 : 37;
	const cols = [
		0,
		6,
		2,
		48,
		8,
		11,
		6,
		17
	][c.school];
	const organs = new Float32Array(n * 4);
	for (let i = 0; i < n; i++) {
		const k = 4 * i;
		organs[k] = 2 * Math.PI * i / n;
		organs[k + 1] = random(233 + i);
		organs[k + 2] = random(17 + i);
		organs[k + 3] = i;
	}
	return draw("Elemental recoil", instancedPlane({
		width: 1,
		height: 1,
		segX: cols,
		segY: rows,
		count: n,
		attributes: { organ: [organs, 4] }
	}), vertex, fragment, 5);
}
const writing = `
  varying vec2 uv0;
  ${`
  float aa=.003;
  float line(float d,float w){return (1.-smoothstep(w,w+aa,abs(d)))*min(1.,(w+.003)*3./aa);}
  float seg(vec2 p,vec2 a,vec2 b){
    vec2 d=b-a;
    return length(p-a-d*sat(dot(p-a,d)/dot(d,d)));
  }
  float glyph(vec2 q,float k){
    vec2 a=vec2(0.,.115),b=vec2(0.,-.115),c=vec2(.082,.036);
    float d=seg(q,a,b);
    q.x*=mod(k,2.)<1.?-1.:1.;
    if(mod(k,4.)<2.) d=min(d,seg(q,a,c));
    else d=min(d,seg(q,c,vec2(-.063,.078)));
    if(mod(k,8.)<4.)d=min(d,seg(q,c,vec2(-.067,-.061)));
    else d=min(d,seg(q,vec2(.057,.055),b));
    if(k>7.)d=min(d,seg(q,b,vec2(-.071,-.034)));
    if(k>11.)d=min(d,seg(q,vec2(-.071,-.034),vec2(.042,.083)));
    return line(d,.011);
  }
`.trim()}
  void main(){
    vec2 xy=uv0;
    float r=length(xy)+.0001, a=atan(xy.y,xy.x+.00001);
    aa=clamp(fwidth(r)*.82,.002,.07);
    if(r>5.85)discard;
    float k=orderNo;
    float d=a+spin;
    float w=(fract(d*k/TAU+.5)-.5)*TAU/k;
    vec2 arm=unit(w)*r;
    arm.y=abs(arm.y);
    float fade=smoothstep(.0,.082,p-.046*r/5.-.027*sin(d*3.))*seal;
    float wheel=0.,runes=0.,accents=0.,hot=.0;
    // The exposed extremities finish as lancet points with small satellite diamonds.
    vec2 tip=arm-vec2(4.79,0.);
    float diamond=abs(tip.x)*.31+tip.y;
    wheel+=line(diamond-.115,.015)+line(diamond-.062,.01);
    hot+=1.13*line(tip.y,.014)*smoothstep(4.43,4.87,r)*(1.-smoothstep(4.94,5.6,r));
    wheel+=line(r-4.64,.018)+line(r-4.53,.014)+line(r-4.03,.024)+line(r-3.93,.009);
    float marks=abs(fract((a-spin)*216./TAU)-.5);
    accents+=line(r-4.72,.048)*smoothstep(.2,.48,marks)*.7;
    wheel+=.8*line(r-3.83,.031)*step(.3,fract((a+spin*.57)*k*4./TAU));
    if(abs(r-4.289)<.226){
      float i=(a-spin*.65)*80./TAU;
      float index=floor(fract(floor(i)/80.)*80.+.1);
      runes=glyph(vec2((fract(i)-.5)*.338,(r-4.289)*.76),floor(16.*hash(vec2(index,seed))));
    }
    ${`
    // A different architectural motif for each family.
    float inside=0.,motif=0.;
    vec2 tip0=vec2(3.83,0.);
    if(school==0.){
      // Long interlacing sun-spokes over a six-petal rosette.
      float q=length(arm-vec2(1.52,1.99));
      motif=line(q-2.27,.013)+.69*line(q-2.16,.007);
      inside+=line(seg(arm,tip0,vec2(1.15,.85)),.016)+.55*line(seg(arm,tip0,vec2(1.22,.71)),.007);
      accents+=line(length(arm-vec2(3.39,0.))-.16,.015);
      hot+=line(length(arm-vec2(3.39,0.)),.056);
    }else if(school==1.){
      motif=line(arm.y,.026)+line(arm.y-.11,.01);
      float y=abs(arm.x-arm.y*.87-2.15);
      inside=line(y,.026)+line(y-.32,.01)+line(arm.x-arm.y*.91-1.11,.018);
      accents+=line(abs(arm.x-3.)+.66*arm.y-.53,.022);
    }else if(school==2.){
      float x=arm.x-.24*sin(5.*arm.y)-.41*arm.y;
      motif=line(fract(x*.93)-.5,.015);
      inside=line(seg(arm,vec2(.08,.99),tip0),.04)+line(arm.y-.06,.011);
      hot+=line(x-2.-sin(zt*7.)*.2,.04);
    }else if(school==3.){
      float crescent=length(unit(d*k+r*1.68)*vec2(.09,.18)+vec2(r-2.62,0.));
      motif=line(crescent-.73,.014);
      inside=line(fract(arm.x*.67+arm.y*.77)-.5,.009)+line(r-2.07,.062);
      hot+=line(r-1.97,.018);
    }else if(school==4.){
      float leaf=length(arm-vec2(2.5,1.07));
      motif=line(leaf-1.69,.019)+line(leaf-1.45,.013);
      inside=line(length(arm-vec2(2.4,-1.01))-1.61,.028);
      accents+=line(arm.y,.012)*step(r,3.8);
    }else if(school==5.){
      float arch=length(arm-vec2(2.48,-.59));
      motif=line(arch-1.4,.032)+line(arch-1.28,.01);
      inside=line(arm.y-.37,.02)+line(length(arm-vec2(2.82,0.))-.38,.025);
      hot+=line(abs(arm.x-3.15)+arm.y-.22,.013);
    }else if(school==6.){
      motif=line(max(arm.y-.34,abs(arm.x-2.6)-.87),.017);
      inside=line(arm.y-.13,.014)+line(abs(arm.x-2.34)-.65,.025);
      hot+=line(arm.y,.048)*step(2.98,r)*step(r,3.56);
    }else{
      float wv=cos(k*d+3.7*r-zt);
      motif=line(r-2.43-.87*wv,.026)+line(r-2.56-.88*wv,.009);
      inside=line(r-3.07+.45*wv,.013)+line(r-1.95+.56*wv,.019);
      accents+=line(length(arm-vec2(3.18,.37))-.31,.018);
    }
`.trim()}
    float mask=smoothstep(1.04,1.49,r)*(1.-smoothstep(3.77,3.94,r));
    float crossline=cos((fract((a-spin)*k/TAU)-.5)*TAU/k)*r;
    wheel+=line(r-1.25,.019)+line(r-1.42,.012)+line(r-2.97,.008)+mask*(.53*motif+.68*inside);
    accents+=mask*(.42*line(crossline-2.4,.016)+.68*line(crossline-3.43,.013));
    float draw=smoothstep(.4,.99,opening+.25*cos(a*3.));
    float sparkle=pow(.5+.5*cos(d*k),13.);
    accents+=draw*(line(r-4.57,.013)+line(r-3.61,.039)*sparkle);
    vec3 circuit=amber*(wheel*.62+hot*.43)+white*(runes*.8+hot*.61)+ink*(accents*2.16+.42*runes);
    vec3 aura=amber*(exp(-abs(r-4.58)*15.)*.26+exp(-abs(r-1.32)*7.)*.17);
    float halo=mist(xy*.8+unit(d*2.)*1.33-zt*.17);
    float swirl=pow(.5+.5*cos(17.*a+1.6*log(r)+zt*2.77),10.);
    vec3 fog=ink*(.16+.84*halo*halo+.43*swirl)*(.6+.22*charge)*(1.-smoothstep(3.82,5.48,r));
    vec3 col=grade(circuit*(1.04+.48*sparkle+.31*charge)+fog+aura)*fade;
    float vis=max(col.r,max(col.g,col.b));
    if(vis<.001)discard;
    float opacity=min(1.,vis*1.8);
    gl_FragColor=vec4(col/opacity,opacity);
    ${finish}
  }`;
const strands = `
  attribute vec4 info;
  varying vec2 uv0;
  varying vec3 color;
  varying float alpha;
  varying float layer;
  ${`
  vec3 place(float u,float kind,float i,float a,float q){
    if(kind==0.){
      float r=(1.-u)*4.53+.03, phi=a+spin-u*(3.46+q*1.5)-u*u*1.66;
      float amp=sin(PI*u);
      vec2 xz=unit(phi)*r;
      float y=H-amp*(.31+1.23*q)+.17*amp*sin(zt*4.+u*12.+a);
      return vec3(xz.x,y,xz.y);
    }
    if(kind==1.){
      float r=3.+q*1.81;
      float phi=a+u*TAU+spin*(i<2.?-1.:1.);
      float hang=sin(phi+zt*.77+a);
      vec2 xz=unit(phi)*r;
      return vec3(xz.x,H+((i<2.?-.85:.83)+.39*hang)*opening,xz.y);
    }
    if(kind==2.){
      float f=u*flight;
      vec3 center=path(f);
      vec2 offset=vec2(0.);
      if(i>.1){
        float spread=.24+.37*sq(sin(PI*f));
        float angle=a+f*(14.5+q*3.)-zt*4.;
        if(form==1.){angle=PI*mod(i,2.)+f*PI*1.72;spread=1.81*sin(PI*f)+.03;}
        if(form==2.){angle=TAU*mod(i,3.)/3.+f*21.-zt*3.2;spread=1.42*sin(PI*f)+.08;}
        if(form==3.){angle=TAU*mod(i,6.)/6.+zt*.53;spread=2.1-.43*sin(PI*f);}
        if(form==4.){angle+=3.*sin(f*13.);spread=.76*sin(PI*f)+.44*sin(f*38.1-zt*6.66);}
        if(school==2.)spread+=.26*grain*(noise2(vec2(f*34.,i+floor(zt*13.)))-.5);
        if(school==7.)spread+=.21*sin(29.*f-zt*5.);
        float shear=noise2(vec2(f*23.+zt*4.,i+seed))-.5;
        float tear=noise2(vec2(f*67.-zt*7.,q*16.))-.5;
        angle+=grain*(shear*.94+tear*.46);
        spread*=1.+grain*(shear*.78+tear*.29);
        offset=unit(angle)*spread;
      }
      return center+vec3(offset.x,0.,offset.y);
    }
    if(kind==3.){
      float angle=a+u*TAU;
      float radial=front*(.94+.08*q)+.16*sin(angle*11.+i+zt)+.07*sin(angle*28.-zt*6.);
      float y=.18+.49*q+.25*sin(angle*13.+i*3.);
      vec2 xz=unit(angle)*radial;
      return vec3(xz.x,y,xz.y);
    }
    float d=max(age,0.);
    float start=clamp(.65*d-.36,0.,1.),end=clamp(d*1.88+.12,0.,1.);
    float h=mix(start,end,u);
    float v=(school==5.||school==1.)?1.46:.93;
    float radius=h*(2.08+5.33*q);
    radius+=grain*(noise2(vec2(h*14.,a+zt))-.5)*.51;
    float y=(1.-.84*q)*3.76*sin(PI*h)*v+.2+.3*h*sin(a*7.+h*3.);
    vec2 xz=unit(a+.15*h*sin(7.*h+a))*radius;
    return vec3(xz.x,y,xz.y);
  }
`.trim()}
  void main(){
    float u=uv.x,k=info.x,i=info.y,a=info.z,q=info.w;
    // Inactive strips have zero width along their entire length.
    if((k==2.&&flight<.0001)||(k==3.&&age<=.0)||(k==4.&&(age<=.0||age>=1.))){gl_Position=vec4(0.,0.,2.,1.);return;}
    float width=0.;
    uv0=vec2(u,(uv.y-.5)*2.);
    layer=k;
    vec3 loc=place(u,k,i,a,q);
    vec3 pos=(modelViewMatrix*vec4(loc,1.)).xyz;
    vec3 diff=mat3(modelViewMatrix)*(place(u+.001,k,i,a,q)-loc);
    vec2 normal=vec2(-diff.y,diff.x)/max(.000001,length(diff.xy));
    color=amber;
    alpha=0.;
    if(k==0.){
      float packet=exp(-sq((u-fract(zt*(.75+q*.17)+q*8.))/.074));
      float ripple=pow(.5+.5*cos(u*21.-zt*16.+i*11.),4.);
      width=(.033+.043*ripple+.103*packet)*(.57+.74*charge)*(.56+.54*opening);
      color=mod(i,3.)<.1?ink*1.84:mix(amber,white,.19*packet);
      alpha=flow*sat(.19+ripple*.63+packet)*sin(PI*u)*.73;
    }else if(k==1.){
      width=.029+.024*q;
      color=i<2.?ink*1.6:amber;
      alpha=seal*opening*(.33+.46*sin(u*PI))*(.56+.4*cos(66.*u+zt*2.7));
    }else if(k==2.){
      float mainRay=1.-step(.5,i);
      width=(mainRay>.5?.388+.15*grain*noise2(vec2(u*5.,zt*12.)):.039+.111*q);
      if(form>0.&&i>.5)width*=1.22;
      if(form==3.&&i>.5)width*=1.5;
      if(mainRay>.5&&form==0.)width*=1.19;
      width*=(.64+.32*thrust+.27*burst)*(.69+.51*noise2(vec2(i+seed,u*34.-zt*9.)));
      color=mainRay>.5?amber:mix(ink*1.4,white,q*.66);
      alpha=thrust*(mainRay>.5?1.:.49+.46*q)*smoothstep(0.,.068,flight);
    }else if(k==3.){
      width=.021+.062*q;
      color=mod(i,2.)<.5?amber:ink*1.7;
      alpha=smoothstep(.04,.18,age)*(1.-smoothstep(.42,1.31,age))*(.39+.17*sin(a+u*84.+zt*7.));
    }else{
      width=(.021+.081*pow(q,3.))*max(.0,sin(u*PI));
      color=mix(amber,white,q*.51);
      alpha=smoothstep(0.,.053,age)*(1.-smoothstep(.12,1.,age))*(.56+.3*q);
    }
    pos.xy+=normal*width*uv0.y*length(modelViewMatrix[0].xyz);
    gl_Position=projectionMatrix*vec4(pos,1.);
  }`;
const glow$1 = `
  varying vec2 uv0;
  varying vec3 color;
  varying float alpha;
  varying float layer;
  void main(){
    if(alpha<.00001)discard;
    float d=abs(uv0.y);
    float thin=exp(-d*d*17.);
    float rim=exp(-sq((d-.55)/.12));
    float speck=1.+.53*noise2(uv0*vec2(144.,6.)-zt*12.);
    vec3 col=color*speck*(.85*thin+.22*rim+.37*(1.-d));
    col+=white*sq(thin)*.72;
    if(layer==2.)col*=.61+.28*noise2(vec2(uv0.x*86.-zt*18.,uv0.y*4.));
    if(layer>=3.)col*=smoothstep(.21,.72,noise2(uv0*vec2(47.,2.)-zt));
    gl_FragColor=vec4(grade(col),max(0.,alpha));
    ${finish}
  }`;
//#endregion
//#region src/packs/judgment/earth.js
const earth = `
  varying vec2 uv0;
  void main(){
    float r=length(uv0)+.0001;
    float theta=atan(uv0.y,uv0.x+.0001);
    float n=mist(uv0*1.3+seed),grit=noise2(uv0*13.+seed);
    float front0=r-front+.72*(n-.5);
    float pulse=exp(-abs(front0)*4.7)+.21*exp(-abs(front0)*1.36);
    float burn=exp(-.19*r)*(1.-smoothstep(front-.5,front+.14,r));
    float crevice=1.;
    float branches=1.;
    float wobble=.6*(n-.5)/(.5+r),branchWave=.07*sin(8.*r);
    for(int j=0;j<2;j++){
      float k=float(j);
      float x=(theta+.43*k+wobble+.027*sin(r*3.1+k))/(2.*PI)*(16.+k*13.);
      float split=abs(fract(x)-.5)*r;
      float gate=hash(vec2(floor(x),k+seed));
      crevice=min(crevice,split+smoothstep(.01,.53,r*.27-gate*1.84));
      branches=min(branches,abs(fract(x-branchWave)-.62)*r);
    }
    float lava=exp(-crevice*18.)*(.46+.85*grit)+exp(-branches*36.)*.4*step(.44,n);
    float rim=exp(-abs(r-2.32+(n-.44)*1.9)*5.);
    float rays=pow(.5+.5*sin(theta*orderNo*2.+n*1.8),6.);
    float smoke=mist(uv0*.77-zt*.66-.035*wind*age);
    float ripple=.37*exp(-abs(r-front*.81+n-.5)*7.);
    float earthshine=(.43+.4*rays)*exp(-r*.47)*(.34+.99*burst);
    vec3 col=ink*(.19+.45*rays)*burn+amber*(lava*2.08+.52*rim+earthshine)*burn;
    col+=(amber+white*.58)*(pulse+ripple)*(.24+1.23*smoke)*(1.-smoothstep(.54,1.5,age));
    col+=white*(.24*sq(lava)+.18*rim)*burn;
    if(form==4.)col+=(amber*1.3+white*.4)*exp(-abs(r-echo*11.+n*.34)*4.8)*step(.0,echo)*(1.-smoothstep(.4,1.27,echo));
    if(school==3.)col*=smoothstep(.6,2.1,r);
    float op=min(1.,max(max(col.x,col.y),col.z)*2.);
    if(op<.001)discard;
    gl_FragColor=vec4(grade(col)/op,afterlight*op);
    ${finish}
  }`;
const emit = `
  attribute vec4 info;
  varying vec2 uv0;
  varying float type;
  varying vec3 color;
  varying float alpha;
  varying float spin0;
  void main(){
    float k=info.x,a=info.y,q=info.z,b=info.w;
    type=k;
    uv0=(uv-.5)*2.;
    vec3 loc=vec3(0.,H,0.);
    color=amber;
    alpha=0.;
    spin0=a;
    float turn=0.;
    vec2 extent=vec2(0.);
    ${`
    if(k==0.){
      extent=vec2(1.14+charge*2.37+.11*sin(zt*12.));
      alpha=seal*sat(.13+.86*charge+thrust);
    }else if(k==1.){
      loc=head;
      extent=vec2(2.23,2.4);
      alpha=thrust*smoothstep(.0,.04,flight)*(1.-smoothstep(.0,.12,age));
    }else if(k==2.||k==3.){
      float tt=k==2.?age:echo;
      loc.y=.22+.72*smoothstep(.0,.19,tt);
      extent=vec2(8.67,7.44)*(.35+.91*smoothstep(.0,.41,tt));
      if(k==3.)extent*=.77;
      alpha=.49*step(0.,tt)*(1.-smoothstep(.03,.91,tt));
    }
`.trim()}
    else if(k==4.){
      // Dust coalescing among the engraved rings.
      float u=fract(q+zt*(.23+.46*b));
      float phase=a+spin-4.9*u*u;
      float r=(1.-u)*(3.48+2.01*b);
      vec2 flat0=unit(phase)*r;
      loc=vec3(flat0.x,H-(.12+q)*sin(u*PI)*1.79+.14*sin(a),flat0.y);
      alpha=flow*sin(u*PI);
      extent=vec2(.029+.071*b*b);
      color=mod(a,2.)<.6?ink*1.94:white;
    }else if(k==5.){
      float u=fract(q+zt*(.82+.58*b));
      loc=path(flight*u);
      vec2 xz=unit(a+zt)*(.43+.82*b);
      loc.xz+=xz;
      alpha=thrust*sin(u*PI);
      extent=vec2(.013+.034*b,.044+.44*q);
      color=q<.42?ink*1.91:white;
    }else ${`
    if(k>=8.){
      float d0=max(.0,age-q*.18);
      float radius0=front*(.3+.64*q);
      if(k==9.)radius0*=.26;
      vec2 plume=unit(a)*radius0+wind*.098*d0*d0;
      loc=vec3(plume.x,.12+(.12+1.82*b)*d0,plume.y);
      float ext=.21+smoothstep(.0,1.1,d0)*(1.08+q*1.92);
      extent=vec2(ext,ext*(.62+q*.5));
      if(k==9.){loc.y+=1.36*d0;extent.y*=1.46;}
      turn=a+d0*.37;
      alpha=smoothstep(.0,.21,d0)*(1.-smoothstep(.49,2.52,d0))*.58*afterlight;
      color=mix(ink,amber,q);
    }else{
      float d=max(.0,age-.17*sq(b));
      float speed=1.89+q*7.9;
      float up=1.53+7.86*b;
      float radius=(.12+d/(1.+.62*d))*speed;
      if(school==1.)up*=1.24;
      if(school==4.)radius*=.81;
      if(school==5.){up*=1.41;radius*=.71;}
      if(school==7.)radius*=1.29;
      float g=school==4.?3.7:5.82;
      float altitude=.14+d*(up-g*d);
      vec2 xz=radius*unit(a)+wind*.078*d*d;
      loc=vec3(xz.x,altitude,xz.y);
      float op=step(.0,age-.17*sq(b))*smoothstep(-.01,.26,altitude)*afterlight;
      if(k==6.){
        extent=vec2(.01+.043*sq(b),.088+.38*sq(q))*(1.-smoothstep(.15,.64,d)*.78);
        color=b>.24?mix(amber,white,.6*b):ink*2.;
        vec3 velocity=mat3(modelViewMatrix)*vec3(cos(a)*speed,up-2.*g*d,sin(a)*speed);
        turn=-atan(velocity.x,velocity.y+.00001);
        alpha=op;
      }else{
        extent=vec2(.028+.131*q,.074+.276*b);
        if(school==1.)extent.y*=1.64;
        turn=a+7.4*d*q;
        color=mix(amber,ink,b);
        alpha=op;
      }
    }
`.trim()}
    // Per-instance alpha is identical at all four corners.
    if(alpha==0.){gl_Position=vec4(0.,0.,2.,1.);return;}
    vec4 mv=modelViewMatrix*vec4(loc,1.);
    float c=cos(turn),s=sin(turn);
    mv.xy+=mat2(c,s,-s,c)*(uv0*extent)*length(modelViewMatrix[0].xyz);
    gl_Position=projectionMatrix*mv;
  }`;
const glow = `
  varying vec2 uv0;
  varying float type;
  varying vec3 color;
  varying float alpha;
  varying float spin0;
  void main(){
    if(alpha<.001)discard;
    vec2 q=uv0;
    float r=length(q);
    if(r>1.)discard;
    float a=atan(q.y,q.x+.00001);
    vec3 col=color;
    float op=alpha;
    ${`
    if(type<1.5){
      float n=mist(q*4.44+unit(3.*a+zt*2.)*.46-zt);
      float rays=pow(max(.0,cos(14.*a+spin)),9.)*(1.-r);
      float edge=r-.118-.064*(n-.5);
      float corona=exp(-abs(edge)*23.);
      float orb=smoothstep(.0,.03,-edge);
      float streak=exp(-abs(q.y)*131.)*pow(1.-abs(q.x),2.)+.5*exp(-abs(q.x)*111.)*sq(1.-abs(q.y));
      float arch=abs(length(q*vec2(.81,1.91))-.293+.061*sin(2.*a+zt*4.5));
      float trace=exp(-arch*128.);
      col=(.03+.56*n)*(amber+ink)*exp(-r*4.74)*1.71;
      col+=white*(.39*trace+1.34*streak+.81*corona);
      col+=amber*(.77*corona+.54*rays*n+.6*trace)+ink*.28*streak;
      col+=ink*exp(-abs(r-.22+.11*(n-.5))*47.)*(.44+.91*n);
      col+=orb*(white*2.1+amber);
      if(school==3.)col*=smoothstep(.12,.18,r);
      if(type==1.)col+=white*(.37*exp(-abs(q.x)*33.))+.26*ink*exp(-abs(r-.41)*41.);
      op*=1.-smoothstep(.68,1.,r);
    }else if(type<3.5){
      float d=type==2.?age:echo;
      float n=mist(q*4.31+unit(3.*a+1.)*.61-d*1.3);
      float flames=mist(q*8.01+2.31*n+unit(a)*2.-d*3.);
      float f=sat((.51+n*.61+flames*.41)*(.82-r)*1.38);
      float spikes=pow(.5+.5*cos(orderNo*2.*a+.67*sin(a*7.)),12.)*sq(1.-r);
      float streak=exp(-abs(q.y)*96.)*(1.-r);
      float t0=1.-smoothstep(.03,.76,d);
      float edge=.19+.42*sat(d*1.2);
      float crown=exp(-abs(r-edge+.21*(flames-.5))*21.);
      col=(ink*.35+amber*.82)*f*f*flames*1.12;
      col+=white*(t0*t0*pow(f,4.)*1.44+1.06*streak+.27*crown*flames);
      col+=amber*(1.94*spikes+streak+crown)*flames;
      if(school==3.)col*=smoothstep(.13,.41,r+.12*n);
      op*=1.-smoothstep(.54,.91,r);
    }
`.trim()}
    else if(type==4.){
      float pin=exp(-min(abs(q.x),abs(q.y))*11.)*(1.-r);
      op*=1.64*exp(-sq(r)*12.)+.73*pin;
    }else if(type==7.){
      vec2 v=abs(q);
      float facet=.67*v.y+v.x;
      if(facet>.66)discard;
      op*=.84;
      col*=.12+.46*step(.0,q.x+q.y*.21)+.53*exp(-abs(facet-.66)*15.);
      col+=.61*white*exp(-abs(facet-.66)*54.);
    }else if(type>7.){
      float n=mist(q*2.3+spin0-zt*.51);
      float s=mist(q*4.67-zt*.34+2.86*n);
      op*=smoothstep(.17,.61,s-.27*r)*(1.-smoothstep(.23,.94,r));
      col=mix(vec3(.019,.024,.044),color*.28,.29+.7*burst)+white*sq(s)*(.06+.31*burst);
    }else{
      op*=exp(-sq(q.x)*6.)*(1.-r)*1.61;
      col+=.66*white*exp(-sq(q.x)*26.);
    }
    gl_FragColor=vec4(grade(col),op);
    ${finish}
  }`;
//#endregion
//#region src/packs/judgment/instances.js
const tau = Math.PI * 2;
const sizes = [
	590,
	160,
	590,
	164,
	43,
	21
];
function batch(data, steps = 1) {
	return instancedPlane({
		width: 1,
		height: 1,
		segX: steps,
		count: data.length / 4,
		attributes: { info: [data, 4] }
	});
}
function threads(order, detail, random) {
	const dense = detail <= 1;
	const counts = [
		order * (dense ? 2 : 1),
		4,
		dense ? 13 : 7,
		dense ? 5 : 2,
		dense ? 28 : 12
	];
	const strips = new Float32Array(4 * counts.reduce((sum, n) => sum + Math.max(0, Math.ceil(n)), 0));
	let cursor = 0;
	for (const [kind, count] of counts.entries()) for (let i = 0; i < count; i++) {
		strips[cursor++] = kind;
		strips[cursor++] = i;
		strips[cursor++] = tau * i / count;
		strips[cursor++] = random(i + 43 * kind);
	}
	return batch(strips, [
		160,
		112,
		72,
		48
	][detail]);
}
function particles(form, scale, random) {
	const density = Math.min(1.6, Math.max(.15, scale));
	const counts = [
		1,
		1,
		1,
		form === 4 ? 1 : 0,
		...sizes.map((n, i) => Math.ceil(n * (i < 4 ? density : Math.min(1, density))))
	];
	const dustCount = counts[8] + counts[9];
	const sparkCount = counts.reduce((a, b) => a + b, 0) - dustCount;
	const sparks = new Float32Array(4 * sparkCount), dust = new Float32Array(4 * dustCount);
	let cursor = 0;
	for (const [kind, count] of counts.entries()) {
		if (kind === 8) cursor = 0;
		const data = kind >= 8 ? dust : sparks;
		for (let i = 0; i < count; i++) {
			data[cursor++] = kind;
			data[cursor++] = tau * random(i + kind * 671);
			data[cursor++] = random(i + 73 * kind + 7);
			data[cursor++] = random(i + 557 * kind);
		}
	}
	return {
		dust: batch(dust),
		sparks: batch(sparks)
	};
}
//#endregion
//#region src/packs/judgment/index.js
const numeric = [
	"zt",
	"p",
	"spin",
	"charge",
	"seal",
	"thrust",
	"flight",
	"age",
	"echo",
	"front",
	"burst",
	"flow",
	"opening",
	"afterlight"
];
function judgment(group, r) {
	const c = r.cine, detail = r.lod | 0;
	const params = {
		ink: new T.Color(r.colors[0]),
		amber: new T.Color(r.colors[1]),
		white: new T.Color(r.colors[2]),
		H: c.height,
		orderNo: c.order,
		school: c.school,
		form: c.form,
		curve: new T.Vector3(c.lateral, c.turn, c.angle),
		styleMode: {
			natural: 1,
			stylized: 2,
			toon: 3
		}[r.style] || 0,
		head: new T.Vector3(),
		wind: new T.Vector2(),
		seed: (r.seed ?? r.id) % 311,
		grain: r.turbulence ?? 1
	};
	for (const key of numeric) params[key] = 0;
	const uniforms = Object.fromEntries(Object.entries(params).map(([k, value]) => [k, { value }]));
	function draw(name, geometry, vertex, fragment, order, solid = false) {
		const material = fxMaterial({
			uniforms,
			side: T.DoubleSide,
			transparent: true,
			forceSinglePass: true,
			depthWrite: false,
			blending: solid ? T.NormalBlending : T.AdditiveBlending,
			colorspace: false,
			vertex: shared + vertex,
			fragment: shared + fragment
		});
		const mesh = new T.Mesh(geometry, material);
		mesh.name = "Judgment / " + name;
		mesh.renderOrder = order;
		mesh.frustumCulled = false;
		group.add(mesh);
		return mesh;
	}
	function plane(name, width, y, frag, order) {
		const o = draw(name, new T.PlaneGeometry(width, width), planeVertex, frag, order);
		o.position.y = y;
		o.rotation.x = Math.PI / 2;
		return o;
	}
	const disc = plane("Inscription", 11.84, c.height, writing, 2);
	const ground = plane("Shock and faults", 30, .096, earth, 3);
	const rnd = (i) => {
		const a = Math.sin(i * 17.73 + params.seed * .43) * 8234.82;
		return a - Math.floor(a);
	};
	draw("Threads, lance and shock", threads(c.order, detail, rnd), strands, glow$1, 6);
	const { dust, sparks } = particles(c.form, r.density ?? 1, rnd);
	const blast = eruption(group, r, true);
	const recoil = c.school > 0 ? aftermath(draw, c, detail, rnd) : null;
	const plumes = draw("Pressure dust", dust, emit, glow, 4, true);
	draw("Radiant core and ejecta", sparks, emit, glow, 7);
	const head = [];
	return (t, wx = 0, wz = 0) => {
		const p = t / r.duration, f = flight(r, p);
		const age = (p - c.hit) * r.duration, echo = (p - c.echo) * r.duration;
		blast(age, p);
		const fire = age < 0 ? 0 : Math.exp(-age * 3.1);
		const pair = c.form === 4 && echo > 0 ? Math.exp(-echo * 3.7) : 0;
		const seal = smooth(0, .085, p) * (1 - smooth(c.hit + .012, c.hit + .155, p));
		const afterlight = 1 - smooth(.84, .997, p);
		uniforms.zt.value = t;
		uniforms.p.value = p;
		uniforms.age.value = age;
		uniforms.echo.value = echo;
		uniforms.seal.value = seal;
		uniforms.afterlight.value = afterlight;
		uniforms.flight.value = f;
		uniforms.front.value = frontAt(r, p);
		uniforms.burst.value = fire + pair;
		uniforms.spin.value = t * (c.school === 7 ? -.51 : .19) + .59 * smooth(c.launch * .65, c.launch + .022, p);
		uniforms.flow.value = seal * smooth(.072, c.launch * .57, p) * (1 - smooth(c.hit - .08, c.hit + .083, p));
		uniforms.opening.value = smooth(.045, .19, p);
		uniforms.charge.value = smooth(c.launch * .43, c.launch - .022, p) * (1 - smooth(c.launch, c.hit, p));
		uniforms.thrust.value = smooth(c.launch - .014, c.launch + .016, p) * (1 - smooth(c.hit + .028, c.hit + .106, p)) + pair;
		uniforms.head.value.fromArray(centerAt(r, f, head));
		uniforms.wind.value.set(wx, wz);
		disc.visible = seal > .002;
		ground.visible = age >= 0 && afterlight > 0;
		plumes.visible = ground.visible;
		if (recoil) recoil.visible = ground.visible && age < 2.31;
	};
}
//#endregion
//#region src/packs/judgment/runtime.js
var runtime_default = definePackRuntime({
	key: "judgment",
	kinds: [defineRuntime({
		kind: "judgment",
		render: judgment,
		flat: drawJudgment,
		camera: { head: headAt }
	})]
});
//#endregion
export { runtime_default as default };
