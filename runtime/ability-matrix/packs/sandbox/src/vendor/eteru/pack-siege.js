/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { A as sat, S as hash11_siege, k as rot, r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { a as names, i as clamp, o as score, s as smooth } from "./engine.js";
import { n as railFrame, r as setFrameMotion } from "./cameraFrames.js";
import { a as ease, l as step, n as blend, o as mix, r as center, s as rows, t as air } from "./battleCamera.js";
import { n as instancedFromOwned } from "./instanced.js";
import { t as ejecta } from "./ejecta.js";
import * as T from "three";
//#region src/packs/siege/flat.js
const { PI: PI$1, sin: sin$1, cos: cos$1, sqrt, exp: exp$1, abs: abs$1, floor, max: max$1, min: min$1 } = Math, tau$1 = PI$1 * 2;
const cache = /* @__PURE__ */ new Map();
const project = ([x, y, z]) => [x - .08 * z, y - .153 * z];
function plan(variant) {
	const cached = cache.get(variant);
	if (cached) return cached;
	const { nodes, paths, hits, cine } = score(variant);
	const result = {
		mounts: nodes.map(({ kind, o, r, tilt, mode }) => {
			const impacts = hits.filter((h) => Math.hypot(h.o[0] - o[0], h.o[1] - o[1], h.o[2] - o[2]) < (kind === "wall" ? 2.36 : .73));
			const end = mode && impacts.length ? impacts.at(-1).at : cine.hit + .122;
			return {
				kind,
				origin: project(o),
				r,
				tilt,
				mode,
				end
			};
		}),
		paths,
		hits,
		cine
	};
	if (Number.isInteger(variant) && variant >= 0 && variant < 40) cache.set(variant, result);
	return result;
}
const longTrails = /* @__PURE__ */ new Set([
	"arc",
	"beam",
	"vortex"
]);
const airborne = /* @__PURE__ */ new Set([
	"shard",
	"bolt",
	"lance"
]);
function drawSiege(ctx, s, t, wx = 0, wz = 0) {
	const { paths, mounts, hits, cine } = plan(s.variant);
	const [ink, mid, tip] = s.colors, f = t / s.duration, factor = ctx.globalAlpha;
	const hash = (n) => {
		const q = sin$1(n * 31.618 + (s.seed ?? s.id) * .033) * 8921.207;
		return q - floor(q);
	};
	const detail = s.lod < 2 ? 1 : .56;
	const nDots = min$1(1.6, s.density ?? 1) * detail;
	const alpha = (a) => {
		ctx.globalAlpha = clamp(a) * factor;
	};
	const stroke = (color, width, a = 1) => {
		ctx.lineWidth = width;
		ctx.strokeStyle = color;
		alpha(a);
		ctx.stroke();
	};
	const fill = (color, a = 1) => {
		ctx.fillStyle = color;
		alpha(a);
		ctx.fill();
	};
	const arc = (x, y, radius, start = 0, end = tau$1) => {
		ctx.beginPath();
		ctx.arc(x, y, radius, start, end);
	};
	const dot = (x, y, radius, color, opacity) => {
		arc(x, y, radius);
		fill(color, opacity);
	};
	const glow = (x, y, radius, color, opacity) => {
		const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
		g.addColorStop(0, color);
		g.addColorStop(.24, color + "85");
		g.addColorStop(.57, color + "21");
		g.addColorStop(1, color + "00");
		alpha(opacity);
		ctx.fillStyle = g;
		ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
	};
	const link = (x, y, endX, endY) => {
		ctx.moveTo(x, y);
		ctx.lineTo(endX, endY);
	};
	const poly = (x, y, radius, sides, angle) => {
		ctx.beginPath();
		for (let i = 0; i < sides; i++) ctx.lineTo(x + radius * cos$1(angle + i * tau$1 / sides), y + radius * sin$1(angle + i * tau$1 / sides));
		ctx.closePath();
	};
	const flash = (x, y, radius, color, opacity) => {
		glow(x, y, radius * 1.98, color, opacity * .84);
		glow(x, y, radius * .54, tip, opacity);
		ctx.beginPath();
		link(x - radius, y, x + radius, y);
		link(x, y - radius * .64, x, y + radius * .64);
		stroke(tip, .022, opacity * .66);
		dot(x, y, radius * .123, "#ffffff", opacity);
	};
	ctx.save();
	ctx.globalCompositeOperation = "lighter";
	const brush = {
		ctx,
		ink,
		mid,
		tip,
		hash,
		nDots,
		detail,
		stroke,
		fill,
		arc,
		dot,
		glow,
		link,
		poly,
		flash
	};
	const frame = {
		s,
		t,
		f,
		wx,
		wz,
		cine
	};
	drawMounts(brush, frame, mounts);
	drawPaths(brush, frame, paths);
	drawImpacts(brush, frame, hits);
	ctx.restore();
}
function drawMounts(brush, { s, t, f }, mounts) {
	const { ctx, ink, mid, tip, hash, nDots, stroke, fill, arc, dot, glow, link, poly, flash } = brush;
	for (const [i, { kind, origin, r, tilt, mode, end }] of mounts.entries()) {
		const [x, y] = origin, q0 = .014 + i * .009;
		const life = smooth(f, q0, q0 + .081) * (1 - smooth(f, end, end + .155));
		if (life < .001) continue;
		ctx.save();
		ctx.translate(x, y);
		if (kind === "cannon") {
			ctx.rotate(tilt);
			for (let j = 0; j < 8; j++) {
				const w = r * (.84 + .23 * sin$1(j * .7)), h = r * .76 * cos$1(t * 2.7 + j * tau$1 / 8);
				ctx.beginPath();
				ctx.moveTo(-w, h);
				ctx.lineTo(-w * .27, h + .08);
				ctx.lineTo(w * .67, h);
				ctx.lineTo(-w * .64, h - .08);
				ctx.closePath();
				fill("#795335", life * .79);
				stroke(tip, .014, life * .81);
			}
		}
		const skew = kind === "cannon" ? .43 : cos$1(tilt);
		ctx.scale(r * skew, kind === "mine" ? r * .27 : r);
		const wall = kind === "wall", c = wall ? "#5adfff" : mid;
		ctx.globalCompositeOperation = "source-over";
		dot(0, 0, .98, ink, life * .48);
		ctx.globalCompositeOperation = "lighter";
		glow(0, 0, 1.43, c, life * (wall ? .28 : .67));
		arc(0, 0, 1);
		stroke(c, .069, .57 * life);
		stroke(tip, .012, life);
		for (let j = 0; j < 4; j++) {
			const a = j * PI$1 * .5 + (wall ? 0 : t * .61);
			arc(0, 0, .892, a, a + 1.33);
			stroke(c, .042, life);
		}
		ctx.beginPath();
		for (let j = 0; j < 60; j++) {
			const a = j * tau$1 / 60 + (wall ? 0 : -.33 * t), q = j % 5 === 0 ? .8 : .91;
			link(.986 * cos$1(a), .986 * sin$1(a), q * cos$1(a), q * sin$1(a));
		}
		stroke(tip, .017, life * .81);
		if (wall) {
			const size = .092, step = size * sqrt(3);
			for (let u = -6; u <= 6; u++) for (let v = -7; v <= 7; v++) {
				const px = step * (u + (v & 1) * .5), py = 1.5 * size * v;
				if (px * px + py * py > .715) continue;
				const lag = max$1(0, f - end) * s.duration;
				const hot = .52 + .47 * sin$1(11 * py - t * 3 + px * 4);
				const fade = mode ? 1 - smooth(lag, (px * px + py * py) * .31, (px * px + py * py) * .31 + .084) : 1;
				poly(px, py, size, 6, PI$1 * .5);
				stroke(c, .009, life * fade * hot);
				fill(c, .23 * hot * fade * life);
			}
		} else {
			const well = kind === "well";
			for (let j = 0; j < 3; j++) {
				poly(0, 0, .72, j === 0 ? 6 : 3, -.6 * t + j * PI$1 / 3);
				stroke(tip, .022, life * .7);
				arc(0, 0, .332 + j * .174);
				stroke(c, .04, life * .79);
			}
			if (well) {
				ctx.globalCompositeOperation = "source-over";
				dot(0, 0, .41, "#060612", life);
				ctx.globalCompositeOperation = "lighter";
				arc(0, 0, .434);
				stroke(tip, .036, life);
			} else flash(0, 0, .4, c, life);
			for (let j = 0; j < 9; j++) {
				const a = t * .66 + j * tau$1 / 9;
				poly(cos$1(a), sin$1(a), .115, 4, a);
				fill("#c49453", life);
				stroke(tip, .016, life);
			}
		}
		for (let j = 0; j < 36 * nDots; j++) {
			const a = j * 2.39 + t * .51, q = (hash(i * 151 + j) + t * .34) % 1, rad = 1.16 + .63 * (1 - q);
			dot(cos$1(a) * rad, sin$1(a) * rad, .018, tip, life * sin$1(q * PI$1));
		}
		ctx.restore();
	}
}
function drawPaths(brush, { s, t, f, wx, wz }, paths) {
	const { ctx, mid, tip, hash, nDots, detail, stroke, fill, dot, link, flash } = brush;
	const point = [0, 0], centerline = /* @__PURE__ */ new Float64Array(78);
	const linkTrace = s.variant >= 15 && s.variant < 20 || s.variant >= 25 && s.variant < 30;
	for (const [i, line] of paths.entries()) {
		const { a, b, from, to, kind, arc: height, bank, curl, width } = line;
		const local = (f - from) / (to - from);
		const alive = linkTrace ? 1 - smooth(f, .71, .81) : 1 - smooth(local, 1, 1.47);
		if (alive <= 0 || local < 0) continue;
		const u = clamp(local);
		function at(q) {
			const e = 4 * q * (1 - q), th = tau$1 * (q * curl + .195 * i);
			const z = a[2] + (b[2] - a[2]) * q + e * (bank + .63 * abs$1(curl) * cos$1(th) + .013 * wz);
			point[0] = a[0] + (b[0] - a[0]) * q + e * .011 * wx - .08 * z;
			point[1] = a[1] + (b[1] - a[1]) * q + e * (height + sin$1(th) * .63 * abs$1(curl)) - .153 * z;
			return point;
		}
		const [x, y] = at(u);
		const base = linkTrace ? 0 : max$1(0, local - (longTrails.has(kind) ? 1.5 : .55));
		for (let j = 0; j <= 38; j++) {
			const [px, py] = at(base + (u - base) * j / 38);
			centerline[j * 2] = px;
			centerline[j * 2 + 1] = py;
		}
		for (let k = 0; k < (detail === 1 ? 5 : 3); k++) {
			ctx.beginPath();
			for (let j = 0; j <= 38; j++) {
				const q = base + (u - base) * j / 38;
				const px = centerline[j * 2], py = centerline[j * 2 + 1];
				const jitter = kind === "arc" ? hash(floor(t * 21) * 73 + j + k) * .34 - .17 : 0;
				const d = 4 * q * (1 - q) * (k ? .12 + .037 * k : 0), phi = 8 * q + k * 1.61 - 4 * t;
				ctx.lineTo(px + d * .73 * cos$1(phi), py + d * sin$1(phi) + jitter * sin$1(PI$1 * q));
			}
			if (k === 0) {
				stroke(mid, .29 * width, alive * .18);
				stroke(mid, .116 * width, alive * .67);
				stroke(tip, .035 * width, alive);
			} else stroke(k % 2 ? mid : tip, .017 * width, alive * .78);
		}
		for (let j = 0; j < 58 * nDots; j++) {
			const q = hash(j * 32 + i), life = (local - q) * (to - from) * s.duration;
			if (life < 0 || life > .56) continue;
			const [px, py] = at(q);
			dot(px + .051 * wx * life + life * sin$1(j * 17), py + life * cos$1(j * 17), .019 + .019 * hash(j), tip, (1 - life / .56) * alive);
		}
		if (airborne.has(kind)) {
			const [xx, yy] = at(u - .007);
			ctx.save();
			ctx.translate(x, y);
			ctx.rotate(Math.atan2(y - yy, x - xx));
			ctx.scale(width, width);
			ctx.beginPath();
			link(0, 0, -.92, .133);
			ctx.lineTo(-.77, 0);
			ctx.lineTo(-.92, -.13);
			ctx.closePath();
			fill(mid, alive * .61);
			stroke(tip, .021, alive);
			ctx.beginPath();
			link(-1.63, 0, 0, 0);
			link(-1.2, .19, -.87, 0);
			link(-1.2, -.19, -.87, 0);
			stroke(tip, .034, alive);
			ctx.restore();
		}
		flash(x, y, width * .47, mid, alive);
	}
}
function drawImpacts(brush, { s, t, wx, cine }, hits) {
	const { ctx, mid, tip, hash, nDots, stroke, arc, link, flash } = brush;
	for (const [i, { at, o, power }] of hits.entries()) {
		const age = t - at * s.duration;
		if (age < 0 || age > 2.42) continue;
		const [x, y] = project(o), main = power > 1;
		ctx.save();
		ctx.translate(x, y);
		const life = 1 - smooth(age, .19, 1.37);
		for (let k = 0; k < 3; k++) {
			arc(0, 0, power * (.48 + 2.17 * sqrt(age)) * (1 - k * .13));
			stroke(mid, .091, life * .21);
			stroke(tip, .02, life * .66);
		}
		for (let j = 0; j < (main ? 278 : 81) * nDots; j++) {
			const a = hash(j + 61 * i) * tau$1, z = hash(i + j * 353);
			const u = clamp(age / (.43 + z * 1.26)), rad = power * (.96 + 3.1 * hash(j + 37)) * (1 - exp$1(-age * 3.4));
			const px = rad * cos$1(a) + wx * .062 * u * u, py = rad * (o[1] < .37 ? abs$1(sin$1(a)) : sin$1(a)) - 2.3 * u * u;
			if (py + y < .03 || u >= 1) continue;
			ctx.beginPath();
			link(px, py, px - .27 * (1 - u) * cos$1(a), py - .27 * (1 - u) * sin$1(a));
			stroke(j % 3 === 0 ? mid : tip, .018 + .022 * z, 1 - u);
		}
		if (main) {
			const wave = t - cine.wave * s.duration;
			if (wave > 0) {
				ctx.save();
				ctx.scale(1, .23);
				arc(0, 0, .6 + 5.25 * sqrt(wave));
				stroke(mid, .29, 1 - smooth(wave, .13, .98));
				stroke(tip, .057, 1 - smooth(wave, .11, .73));
				ctx.restore();
			}
		}
		flash(0, 0, .61 + power * 1.21, mid, exp$1(-age * 4.8));
		ctx.restore();
	}
}
//#endregion
//#region src/packs/siege/camera.js
const { sin, cos, PI, max, min, exp, abs } = Math, tau = 2 * PI;
const scores = /* @__PURE__ */ new Map();
function readScore(s) {
	if (!scores.has(s.variant)) scores.set(s.variant, score(s.variant));
	return scores.get(s.variant);
}
function siegeFocus(s, p, time) {
	const { paths } = readScore(s), [wx, wz] = air(s, time);
	let total = 0, x = 0, y = 0, z = 0;
	for (let i = 0; i < paths.length; i++) {
		const line = paths[i], { from, to, a, b, arc, curl, bank } = line;
		const delay = max(from - p, p - to, 0);
		if (delay > .14) continue;
		const k = step(p, from, to), weight = exp(-delay * 38) * Math.sqrt(line.width);
		const e = 4 * k * (1 - k), angle = tau * (k * curl + .195 * i);
		x += weight * (mix(a[0], b[0], k) + wx * .023 * .49 * e);
		y += weight * (mix(a[1], b[1], k) + e * (arc + sin(angle) * abs(curl) * .63));
		z += weight * (mix(a[2], b[2], k) + e * (bank + cos(angle) * abs(curl) * .63 + wz * .027 * .48));
		total += weight;
	}
	return total > .001 ? [
		x / total,
		y / total,
		z / total
	] : s.cine.origin;
}
const siegeMoves = [
	"Shield interception",
	"Battery crossing",
	"Overhead target",
	"Mirror relay",
	"Seal puncture",
	"Relay tracking",
	"Through the gate",
	"Core approach"
];
function siegeShots(s) {
	const { cine, hinge } = readScore(s);
	return rows([
		[0, "Establishing shot"],
		[cine.launch, "Payload pursuit"],
		[hinge, siegeMoves[Math.floor(s.variant / 5)]],
		[cine.hit, "Impact cut"],
		[cine.wave, "Pullback"]
	]);
}
function siegeFrame(s, p, seconds) {
	const { cine: c, hinge } = readScore(s);
	const group = Math.floor(s.variant / 5);
	const setup = ease(p, 0, c.launch), leg = step(p, c.launch, hinge), transfer = ease(p, hinge, c.hit);
	const flip = s.variant % 2 ? -1 : 1;
	const centerShot = group === 1 || group === 3 || group === 5 || group === 7;
	const track = siegeFocus(s, p, seconds);
	const start = blend(center, track, (centerShot ? .36 : .68) * setup);
	const speed = sin(PI * leg) ** 2;
	if (p < hinge) {
		const high = group === 2 ? 3.68 : group === 4 ? -.5 : 1.45;
		return setFrameMotion(railFrame(start, flip * (-.34 - .18 * setup + .43 * leg), 2.52 + (high - 2.52) * setup + .47 * speed, 15.26 - (centerShot ? 1.82 : 4.08) * setup, 39 + 4 * leg), .05 * flip * speed, .46 * speed);
	}
	if (p < c.hit) {
		const lock = ease(p, max(hinge, c.hit - .09), c.hit);
		const switchBack = group === 0 || group === 4;
		const aim = blend(blend(center, track, switchBack ? .74 : .4), c.focus, lock * .65);
		const tilt = [
			-.76,
			.41,
			.69,
			-.27,
			-.54,
			.18,
			.52,
			-.65
		][group];
		const height = group === 2 || group === 5 ? 4.7 : group === 6 ? -.12 : 1.71;
		return setFrameMotion(railFrame(aim, tilt * (1 - transfer * .66), height + 2 * sin(PI * transfer), (switchBack ? 8.66 : 12.81) + 2.38 * transfer, 44 - .8 * transfer), flip * .039 * (1 - transfer), .48 * sin(PI * transfer));
	}
	const pull = 1 - exp(-(p - c.hit) * 9.3), rise = ease(p, c.hit, c.wave + .11), tail = ease(p, c.wave, 1);
	const aim = blend(c.focus, center, pull);
	aim[1] = max(1.25, aim[1]);
	return setFrameMotion(railFrame(aim, flip * (.48 - .34 * rise + .16 * tail), 1.16 + 4.03 * rise + 1.38 * tail, 8.17 + 6.6 * pull + 1.36 * tail, 51 - 10 * rise), -.051 * flip * (1 - rise), .71 * sin(PI * rise));
}
function siegeSource(s, p, seconds) {
	return {
		point: siegeFocus(s, p, seconds),
		power: (5 + 13 * ease(p, 0, s.cine.launch)) * (1 - ease(p, s.cine.hit, .92))
	};
}
const siegeCamera = {
	battle: () => true,
	shots: siegeShots,
	frame: siegeFrame,
	source: siegeSource,
	cuts: (s) => [
		s.cine.launch,
		s.phases?.[2]?.[0],
		s.cine.hit
	]
};
//#endregion
//#region src/packs/siege/coils.js
const collarVertex = `
  varying vec3 bodyNormal;
  void main(){
    float type=a1.x,tilt=a1.y;
    float release=(phase-a2.x)*duration;
    float gain=smoothstep(-1.16,-.04,release)*(1.-smoothstep(.0,.48,release));
    float onset=smoothstep(a1.z,a1.z+.125,phase);
    float off=type==0.&&a2.y>.5
      ?1.-smoothstep(a1.w,a1.w+.073,phase)
      :1.-smoothstep(a1.w+.014,a1.w+.15,phase);
    float fade=onset*off;
    if(fade<.0001){gl_Position=vec4(-2.,-2.,0.,1.);return;}
    vec3 X=vec3(cos(tilt),0.,-sin(tilt)),Y=vec3(0.,1.,0.);
    if(type==1.){
      vec3 n=normalize(vec3(cos(tilt),sin(tilt),.31));
      X=rightOf(n);Y=normalize(cross(n,X));
    }
    else if(type==3.){X=vec3(1.,0.,0.);Y=vec3(0.,0.,-1.);}
    vec3 Z=cross(X,Y);
    float angle=uv.x*TAU;
    float z=uv.y;
    float radius=1.,axial=.0;
    if(type==0.){
      radius=.968+.046*sin(z*3.141593);
      axial=mix(-.196,.041,z)-.23*cos(angle)*cos(angle);
    }else if(type==1.){
      radius=.36+.51*pow(abs(z-.62)*1.61,1.3)+.04*sin(z*21.);
      radius*=.9+.08*cos(angle*8.-elapsed*2.7+z*2.);
      float recoil=smoothstep(0.,.078,release)*(1.-smoothstep(.08,.47,release));
      axial=mix(-.89,1.31,z)*(.68+.48*onset)-.12*gain-.38*recoil;
    }else if(type==4.){
      radius=.414+.26*sin(z*3.141593)+.19*pow(abs(z-.5)*2.,2.);
      axial=-.61+1.23*z;
    }else if(type==3.){
      radius=.21+.71*z*z;
      axial=.047+.39*z;
    }else{
      radius=.93-.38*sin(z*3.141593)+.069*cos(angle*6.+z*4.2+elapsed);
      axial=(z-.55)*(type==5.?1.:.77);
    }
    vec3 ring=(X*cos(angle)+Y*sin(angle));
    vec3 center=a0.xyz+(radius*ring+axial*Z)*a0.w;
    bodyNormal=mat3(modelViewMatrix)*ring;
    tile=uv;data=vec4(type,fade,gain,release);
    extra=vec4(angle,a2.z,0.,0.);
    place(center);
  }
`;
const collarFragment = `
  varying vec3 bodyNormal;
  void main(){
    float a=extra.x,z=tile.y,type=data.x,gain=data.z;
    float rail=peak(z-.953,74.)+.74*peak(z-.052,68.)+.51*peak(z-.79,89.);
    float edge=smoothstep(.0,.032,z)*(1.-smoothstep(.968,1.,z));
    float thread=fract((a/TAU)*12.+(type==0.?0.:1.76*z+.27*elapsed));
    float twist=peak(thread-.5,36.);
    float rings=peak(fract(z*8.)-.5,13.);
    float pulse=peak(z-.99-data.w*1.77,12.);
    float fres=pow(max(0.,1.-abs(normalize(bodyNormal).z)),1.6);
    float depth=.39+.61*pow(.5+.5*cos(a*3.+z*1.86+extra.y),3.);
    vec3 col=type==0.?mix(tint,vec3(.024,.47,.91),.73):tint;
    float bands=.32*twist+.51*rail+.12*rings+.19*fres+.45*pulse;
    if(type==1.){
      float corkscrew=pow(.5+.5*cos(a*3.+z*8.-elapsed*10.),15.);
      bands+=corkscrew*gain*.87;
    }
    float energy=type==0.?.81:1.+1.06*gain;
    float hot=energy*bands*depth;
    vec3 metal=mix(dark*.24,col*.37,depth)+bright*(fres*.11);
    vec3 body=metal+col*hot+bright*hot*hot*.72;
    outputLight(body,edge*data.y*sat(.28+hot*.85));
  }
`;
const guardVertex = `
  varying vec3 localView;
  void main(){
    float tilt=a1.y;
    vec3 X=vec3(cos(tilt),0.,-sin(tilt)),Y=vec3(0.,1.,0.),Z=cross(X,Y);
    float age=(phase-a1.z)*duration;
    float fade=smoothstep(.0,.64,age)*(1.-smoothstep(a1.w+.022,a1.w+.16,phase));
    tile=position.xy*1.09;
    float back=a3.x;
    vec3 P=a0.xyz+(X*tile.x+Y*tile.y+Z*(-.23*tile.x*tile.x-back*.176))*a0.w;
    localView=(modelViewMatrix*vec4(P,1.)).xyz;
    data=vec4(fade,(phase-a2.w)*duration,a2.y,back);
    extra=vec4(a0.w,tilt,0.,0.);
    place(P);
  }
`;
const guardFragment = `
  uniform vec4 wallScars[8];
  varying vec3 localView;
  void main(){
    vec2 p=tile;
    float r=length(p),a=atan(p.y,p.x+.00001);
    if(r>1.045||data.x<.001)discard;
    vec3 n=normalize(cross(dFdx(localView),dFdy(localView))+vec3(.000001));
    float fres=pow(1.-sat(abs(dot(normalize(-localView),n))),2.);
    vec2 grid=p*6.,pitch=vec2(1.,1.732051);
    vec2 h0=mod(grid,pitch)-pitch*.5,h1=mod(grid+pitch*.5,pitch)-pitch*.5;
    vec2 cell=dot(h0,h0)<dot(h1,h1)?h0:h1;
    float salt=hash(dot(floor((grid-cell)*8.),vec2(17.,31.)));
    vec2 q=abs(cell);
    float border=.5-max(q.x,dot(q,vec2(.5,.866025)));
    float aa=clamp(fwidth(border),.015,.15);
    float edge=1.-smoothstep(.006,.036+aa,abs(border));
    float ripple=0.,charred=0.,split=0.,pressure=0.,nearby=0.;
    for(int i=0;i<8;i++){
      vec4 hit=wallScars[i];
      if(hit.w<.001)break;
      float dt=(phase-hit.z)*duration;
      if(dt<0.)continue;
      vec2 off=(p-hit.xy)*extra.x;
      float d=length(off);
      float front=d-dt*5.7*blastReach;
      float force=exp(-dt*2.23)*hit.w;
      float scar=exp(-d*1.95)*hit.w*smoothstep(.0,.29,dt);
      // Both envelopes are exactly zero beyond their outer thresholds.
      if(d<2.4&&dt<1.82){
        float az=atan(off.y,off.x+.0001);
        float vein=abs(fract(az*1.91+.084*cos(12.*d+az*5.)+.08*sin(4.*d+az*17.))-.5);
        float crack=peak(vein*d,54.)*(1.-smoothstep(.76,2.4,d));
        split+=crack*hit.w*smoothstep(0.,.11,dt)*(1.-smoothstep(.74,1.82,dt));
      }
      charred+=scar;
      pressure+=force*peak(front,4.);
      ripple+=force*(peak(front,15.)+.38*peak(front+.29,10.));
      nearby+=force*peak(d,2.17);
    }
    float fade=data.x*(1.-smoothstep(.975,1.03,r));
    float burn=data.y;
    if(data.z>.5&&burn>0.){
      float crack=r*.36+salt*.076;
      fade*=1.-smoothstep(crack,crack+.093,burn);
      ripple+=peak(burn-crack,33.)*1.81;
    }
    float rim=peak(r-.973,115.)+peak(r-.923,171.)*.6+peak(r-.803,80.)*.26;
    float veil=.5+.5*cos(16.*p.y+5.*p.x-3.*elapsed+.73*salt);
    float inlay=peak(r-.855-.018*sin(19.*a+elapsed),121.);
    float rib=pow(.5+.5*sin(a*24.+3.*elapsed),8.)*peak(r-.9,12.);
    float energy=edge*(.29+.21*veil+.55*pressure)+.17*veil+.14*salt;
    energy+=.97*rim+.25*inlay+.39*rib+.24*fres;
    float high=ripple+.59*nearby+.84*split;
    float back=data.w;
    if(back>.5){
      energy=.1+.39*edge+.41*rim+rib*.35;
      fade*=.48;
    }
    float loss=1.-.84*sat(charred);
    vec3 ice=mix(tint,vec3(.018,.54,.91),.81);
    vec3 body=mix(dark*.16,ice,energy)*(.41+energy)*loss;
    vec3 emissive=tint*high+bright*(max(0.,energy-.57)*.57+.56*high);
    outputLight(body+emissive,fade*sat(.23+energy*.71+high));
  }
`;
//#endregion
//#region src/packs/siege/seals.js
const sealVertex = `
void main(){
  float type=a1.x,tilt=a1.y,age=(phase-a1.z)*duration;
  float radius=a0.w;
  float fade=smoothstep(.0,.54,age)*(1.-smoothstep(a1.w-.021,a1.w+.163,phase));
  vec3 origin=a0.xyz;
  tile=position.xy*1.13;
  data=vec4(type,age,fade,a2.x);
  extra=vec4((phase-a2.z)*duration,(phase-a2.w)*duration,a2.y,a3.y);
  vec3 X=vec3(cos(tilt),0.,-sin(tilt)),Y=vec3(0.,1.,0.);
  if(type==1.){
    vec3 n=vec3(cos(tilt),sin(tilt),.31);
    n=normalize(n);
    X=rightOf(n);Y=normalize(cross(n,X));
    origin+=n*a3.x;
  }
  if(type==5.)origin+=cross(X,Y)*a3.x;
  if(type==3.||type==7.){X=vec3(1.,0.,0.);Y=vec3(0.,0.,1.);}
  if(type>=6.){
    float u=sat((phase-a1.z)/(a1.w-a1.z));
    data.z=step(0.,age)*(1.-smoothstep(.42,1.,u));
    data.w=u;
    if(type==6.||type==8.){
      float a=type==8.?1.21:.12;
      X=vec3(cos(a*.17),sin(a*.17),.01);Y=vec3(-sin(a*.17)*cos(a),cos(a),sin(a));
    }
    radius*=blastReach*(type==7.?6.13:type==8.?4.6:2.13)*(.15+.85*sqrt(u));
  }
  place(origin+(X*tile.x+Y*tile.y)*radius);
}
`;
const sealFragment = `
float radialTicks(vec2 p,float count,float center,float span){
  float angle=atan(p.y,p.x+.00001)*count/TAU;
  return band(fract(angle+.5)-.5,.053)*band(length(p)-center,span);
}
void main(){
  if(data.z<.002)discard;
  float type=data.x,age=data.y,fade=data.z;
  vec2 p=tile;
  float r=length(p);
  float a=atan(p.y,p.x+.00001);
  float edge=smoothstep(0.,.042,1.09-r);
  if(edge<=0.)discard;
  if(type>=6.){
    float u=data.w;
    float ripple=.018*sin(19.*a-4.*age)+.012*sin(a*37.+9.*age)+.006*sin(a*86.);
    float d=r-.911+ripple;
    float fronts=peak(d,103.)+peak(d+.091+.014*sin(31.*a),67.)*.31;
    float wake=peak(d+.077,12.)*(.54+.33*sin(49.*r+6.*a+sin(a*41.)*3.-21.*age));
    float rays=pow(.5+.5*cos(a*71.+sin(a*24.)*2.7),15.)*(1.-r);
    float blast=type==6.?peak(r,6.)*2.8*(1.-u):0.;
    float k=fronts+wake*.72+blast+rays*.63;
    if(type==7.){
      float cracks=abs(fract(a*3.018+.12*sin(14.*r+a*3.)+.064*sin(31.*r+a*9.))-.5);
      k+=peak(cracks*r,177.)*step(r,.93)*.94;
    }
    outputLight(tint*(.29+1.37*k)+bright*(blast+fronts)*.81,fade*edge*sat(k));
    return;
  }
  float burn=max(0.,extra.x);
  float pulse=step(0.,extra.x)*exp(-burn*2.16);
  float sweep=age*1.064+data.w*.12;
  float aperture=1.-smoothstep(.81,1.,r);
  float rim=peak(r-.973,79.)+peak(r-.923,103.)*.6+peak(r-.806,63.)*.38;
  float bands=radialTicks(rot(sweep*.13)*p,72.,.884,.044)+radialTicks(rot(-sweep*.12)*p,12.,.848,.111);
  float ink=0.,body=.1,mask=0.,flare=0.;
  float cooler=step(type,.2);
  vec3 base=mix(tint,vec3(.018,.54,.91),cooler*.69);
  float run=pow(.5+.5*sin(a*3.-sweep*4.),4.);
  vec2 z=rot(sweep*.22)*p;
  if(type==4.){
    float lens=a+1.29*log(r+.051)+sweep*1.07;
    float grain=pow(.5+.5*sin(lens*32.+sin(lens*7.)*3.+r*34.),4.);
    ink=grain*peak(r-.59,6.)*.73+peak(r-.475,61.)*1.89+peak(r-.479,12.)*.68;
    body=.36*step(.47,r);
    mask=.88;
    flare=pulse*(peak(r,.91)+peak(r-burn*2.2,36.));
  }else{
    // Rotary apertures, interlocking hand-cut teeth and engraved lettering.
    float fold=6.+mod(variety,5.);
    float w=(a+sweep*.19)*fold/TAU;
    vec2 cell=vec2(fract(w)-.5,r-.637);
    float glyph=abs(abs(cell.x)*.46+abs(cell.y)-.122);
    float x=cos(a*fold-sweep*.54);
    float rose=abs(r-(.469+.17*x));
    ink=band(glyph,.007)+.86*band(rose,.005)+.73*band(r-.32,.009)+.43*band(rose-.064,.006);
    ink+=radialTicks(z,30.,.42,.045);
    body=.16+.18*sin(12.*a+7.*r+sweep);
    mask=.34;
    if(type==5.){
      float spiral=r*.87-.2*sweep+a/TAU;
      ink+=pow(.5+.5*sin(spiral*31.416+sin(a*14.)),5.)*.46;
      mask=.92;body*=r;
    }
    if(type==1.)ink+=peak(r,9.)*(1.6+pow(.5+.5*cos(elapsed*3.),5.)*3.);
    if(type==2.)ink=ink*.81+peak(abs(z.x)+abs(z.y)-.53,52.)+.44*peak(r,4.);
    flare=pulse*(peak(r-burn*2.,29.)+peak(r,3.)*1.65);
  }
  float high=rim*(1.12+.63*run)+bands*.78+ink+flare;
  float light=(.41+body+high)*(.89+.11*run);
  vec3 albedo=mix(dark*.29,base,sat(light*.81))*(body+.27+high);
  if(type==4.&&r<.452)albedo*=.042;
  outputLight(albedo+bright*(max(0.,high-.63)*.81+flare),fade*edge*sat(aperture*mask+high));
}
`;
//#endregion
//#region src/packs/siege/projectiles.js
const metalVertex = `
varying vec3 loc;
void main(){
  vec3 p;
  float opacity=1.,gem=0.;
  if(a3.w<.5){
    float size=a0.w,type=a1.x,tilt=a1.y;
    float angle=TAU*a2.x/a2.y;
    float speed=(type==0.?0.:type==4.?1.5:.33);
    angle+=elapsed*speed;
    vec3 X=vec3(cos(tilt),0.,-sin(tilt)),Y=vec3(0.,1.,0.);
    if(type==1.){
      vec3 n=normalize(vec3(cos(tilt),sin(tilt),.31));
      X=rightOf(n);Y=normalize(cross(n,X));
    }
    vec3 Z=cross(X,Y),R=cos(angle)*X+sin(angle)*Y,T=cross(Z,R);
    float h=mod(a2.x,2.);
    vec3 shape=position*vec3(.069,.14+h*.12,.058);
    float distance=1.;
    if(type==1.){
      shape=position*vec3(.154,.102,.94-h*.34);
      distance=.71+.065*sin(elapsed*3.);
      shape.z-=.12;
    }else if(type==4.){
      shape=position*vec3(.091,.39,.146);distance=1.07;
      shape.x+=shape.y*.21;shape.z+=.34*sin(angle*2.);
      gem=1.;
    }else if(type==5.){
      shape=position*vec3(.115,.17,.42);shape.z-=.19;
    }
    opacity=smoothstep(a1.z,a1.z+.09,phase)*(1.-smoothstep(a1.w+.014,a1.w+.15,phase));
    shape*=opacity;
    p=a0.xyz+(T*shape.x+R*(distance+shape.y)+Z*shape.z)*size;
  }else{
    float f=(phase-a0.w)/(a1.w-a0.w),u=sat(f),id=a3.x;
    vec3 head=flight(u);
    vec3 D=normalize(flight(u+.005)-flight(u-.005)+vec3(.000001));
    vec3 X=rightOf(D),Y=cross(D,X);
    float a=TAU*a3.z/a3.w+elapsed*2.7;
    vec3 R=cos(a)*X+sin(a)*Y,T=cross(D,R);
    float wing=step(.5,a3.z);
    opacity=smoothstep(-.13,.015,f)*(1.-smoothstep(1.,1.053,f));
    vec3 shape=position*mix(vec3(.092,.123,.93),vec3(.031,.083,.32),wing);
    if(id==2.)shape=position*.24;
    else if(id==5.){shape.z*=.66;gem=1.;}
    float s=a2.w*opacity;
    float tail=mix(-.51,-.89,wing);
    if(id==2.)p=head+s*(T*shape.x+R*shape.y+D*shape.z);
    else p=head+s*(T*shape.x+R*(shape.y+wing*(.14-shape.z*.29))+D*(shape.z+tail));
  }
  loc=(modelViewMatrix*vec4(p,1.)).xyz;
  tile=position.xy;data=vec4(opacity,gem,position.z,0.);
  place(p);
}
`;
const metalFragment = `
varying vec3 loc;
void main(){
  vec3 n=normalize(cross(dFdx(loc),dFdy(loc))+vec3(.000001));
  vec3 v=normalize(-loc),h=normalize(v+vec3(-.2,.7,.51));
  float spec=pow(abs(dot(n,h)),17.);
  float fres=pow(max(0.,1.-abs(dot(n,v))),3.);
  float facet=.7+.3*n.y;
  float seam=peak(tile.y,34.)+.6*peak(abs(tile.y)-.23,47.);
  vec3 metal=mix(vec3(.106,.066,.049),tint*.45,data.y);
  vec3 c=metal*facet+vec3(1.,.72,.39)*(.18*facet+spec*1.3)+bright*(fres+.39*seam);
  c*=.77+.22*sin(data.z*24.);
  outputLight(c,data.x);
}
`;
const trailVertex = `
void main(){
  float type=a3.x,index=a3.z;
  float f=(phase-a0.w)/(a1.w-a0.w);
  float thick=step(index,.5),filament=1.-thick;
  float wide=type==1.||type==6.?1.63:type==7.?1.08:.53;
  bool chain=(variety>=15.&&variety<20.)||(variety>=25.&&variety<30.);
  float q=chain?uv.x*sat(f):sat(f-(1.-uv.x)*wide);
  vec3 p=flight(q);
  vec3 D=normalize(flight(q+.004)-flight(q-.004)+vec3(.000001));
  vec3 X=rightOf(D),Y=cross(D,X);
  float offset=a3.y*3.+index*1.61;
  float turn=offset+q*(type==7.?15.:8.)-elapsed*4.4;
  float curve=4.*q*(1.-q);
  float radius=filament*(.045+.15*hash(index))*(type==7.?1.77:1.);
  p+=curve*radius*(cos(turn)*X+sin(turn)*Y);
  if(type==6.){
    float k=floor(elapsed*21.)*17.+floor(q*36.);
    p+=curve*(X*(hash(k+offset)-.5)+Y*(hash(k+offset+43.)-.5))*(.21+filament*.32);
  }
  float width=mix(.018,.138,thick)*a2.w*(type==6.?.84:type==7.?1.25:1.);
  vec3 dv=mat3(modelViewMatrix)*D;
  vec2 normal=normalize(vec2(-dv.y,dv.x)+vec2(.0001));
  vec4 mv=modelViewMatrix*vec4(p,1.);
  mv.xy+=normal*position.y*width*length(modelViewMatrix[0].xyz)*(.23+.77*uv.x);
  float alive=smoothstep(0.,.038,f)*(1.-smoothstep(1.,type==1.?1.54:1.42,f));
  if(chain)alive=max(alive,.73*smoothstep(0.,.13,f)*(1.-smoothstep(.71,.81,phase)));
  data=vec4(type,thick,alive,q);
  tile=vec2(uv.x,position.y);
  extra=vec4(offset,f,0.,0.);
  gl_Position=projectionMatrix*mv;
}
`;
const trailFragment = `
void main(){
  float d=abs(tile.y),k=data.y;
  float pulse=.68+.32*cos(data.w*42.-elapsed*28.+extra.x);
  float edge=(1.-smoothstep(.19,1.,d))*(.58+.42*pulse);
  float core=(1.-smoothstep(.013,.23,d))*k;
  float power=data.z*(.14+.86*smoothstep(.04,.77,tile.x));
  outputLight(mix(tint,bright,.38+pulse*.29)*(edge*(1.+k)+core*2.)+vec3(core),power*(edge+core));
}
`;
const sparkVertex = `
void main(){
  float i=a3.z>.5?a3.x+a3.y*81.:a1.w+a2.y*127.;
  float x=hash(i),y=hash(i+83.),z=hash(i+209.);
  float angle=TAU*y;
  float strength=0.,size=.031,stretch=1.,twist=angle;
  vec3 p;
  if(a3.z>.5){
    float f=(phase-a0.w)/(a1.w-a0.w);
    float birth=a3.x/max(a3.w,1.);
    float age=(f-birth)*(a1.w-a0.w)*duration;
    vec3 scatter=vec3(sin(angle),cos(angle),z-.5);
    float flare=step(a3.x,.1);
    p=flight(mix(birth,sat(f),flare));
    p+=scatter*(.012+age*(.37+1.6*x))*(1.-flare);
    p.xz+=wind*age*age*(1.-flare);
    strength=step(0.,age)*(1.-smoothstep(.08,.51,age))*(1.-flare)
      +flare*step(0.,f)*(1.-smoothstep(.98,1.08,f));
    size=mix(.043+.054*z,(.36+.24*a2.w),flare);
  }else if(a1.x<.5){
    float age=elapsed*(.28+z*.31)+y;
    float f=fract(age);
    float a=TAU*x+f*1.82;
    vec3 scatter=vec3(cos(a),sin(a),z-.5);
    p=a0.xyz+scatter*a0.w*(1.71-1.42*f);
    strength=smoothstep(a1.y,a1.y+.06,phase)*(1.-smoothstep(a1.z,a1.z+.09,phase))*sin(f*3.14159);
    size=.023+.064*z;
  }else if(a1.x>1.5){
    float age=(phase-a1.y)*duration;
    float f=sat(age/(1.59+.69*x));
    float reach=(.86+z*2.88)*(1.-exp(-4.3*max(age,0.)));
    p=a0.xyz+vec3(cos(angle),.64*x,sin(angle))*reach;
    p.xz+=wind*f*f*3.2;
    p.y+=f*.96;
    size=(.32+.77*z)*(.48+f);
    strength=step(0.,age)*smoothstep(0.,.17,age)*(1.-smoothstep(.21,.98,f))*.16;
  }else{
    float hero=step(1.,a0.w),flare=step(a1.w,1.);
    float age=(phase-a1.y)*duration;
    float life=.31+z*.82+hero*.45;
    float f=sat(age/life);
    float az=TAU*z;
    vec3 dir=vec3(cos(angle)*cos(az),sin(angle),cos(angle)*sin(az));
    vec3 velocity=dir*(1.46+x*3.67)*(.46+a0.w*.79);
    if(a0.y<.37)velocity.y=abs(velocity.y)+1.;
    float drag=(1.-exp(-2.41*max(0.,age)))*.41;
    p=a0.xyz+velocity*drag*1.88*(1.-flare);
    p.y-=f*f*3.71*(1.-flare);
    p.xz+=wind*f*f*(1.-flare);
    size=(.034+.078*z)*(.94-.48*f)*(1.+hero*.24);
    stretch=1.+(1.-f)*5.7*x;
    twist=atan(velocity.y-5.73*f,velocity.x+.0001);
    strength=step(.0,age)*(1.-smoothstep(.27,1.,f))*smoothstep(-.04,.14,p.y);
    if(flare>.5){
      strength=step(0.,age)*exp(-age*6.4);
      size=1.32*(.24+a0.w);stretch=a1.w==0.?1.:4.56;
      twist=.141;
    }
  }
  if(strength<.00001){gl_Position=vec4(-2.,-2.,0.,1.);return;}
  vec4 mv=modelViewMatrix*vec4(p,1.);
  mv.xy+=rot(-twist)*(position.xy*vec2(stretch,1./sqrt(stretch)))*size*length(modelViewMatrix[0].xyz);
  tile=position.xy;data=vec4(strength,size,x,z);extra.x=a3.z>.5?0.:a1.x;
  gl_Position=projectionMatrix*mv;
}
`;
const sparkFragment = `
void main(){
  if(extra.x>1.5){
    float w=atan(tile.y,tile.x+.001);
    float d=length(tile)+.072*sin(5.*w+elapsed*2.+4.*data.z)+.073*sin(11.*w+data.w*7.-elapsed)+.033*sin(27.*w);
    float a=peak(d-.59,9.)+.36*peak(d-.4,7.);
    outputLight(tint*.76+bright*.21,data.x*a*(1.-smoothstep(.77,1.,d)));
    return;
  }
  float d=length(tile),core=exp(-23.*d*d);
  float fog=peak(d,3.)*(1.-smoothstep(.58,1.,d));
  float point=peak(min(abs(tile.x),abs(tile.y)),42.)*(1.-smoothstep(.12,.83,d));
  float bloom=step(.71,data.y);
  vec3 col=mix(tint,bright,.19+.69*data.z);
  vec3 light=col*(1.22+core*2.7)+bright*(point+core)*1.47;
  outputLight(light,data.x*(core*.83+fog*.58+point*.31)*(1.-.39*bloom));
}
`;
//#endregion
//#region src/packs/siege/index.js
function instanceRows(base, rows) {
	if (!rows.length) {
		base.dispose();
		return null;
	}
	const geo = instancedFromOwned(base, rows.length);
	for (let i = 0; i < rows[0].length / 4; i++) {
		const data = new T.InstancedBufferAttribute(new Float32Array(rows.length * 4), 4);
		const k = 4 * i;
		for (let j = 0; j < rows.length; j++) {
			const row = rows[j];
			data.setXYZW(j, row[k], row[k + 1], row[k + 2], row[k + 3]);
		}
		geo.setAttribute("a" + i, data);
	}
	return geo;
}
function particleRows(base, groups) {
	const total = groups.reduce((n, g) => n + g.count, 0);
	if (!total) {
		base.dispose();
		return null;
	}
	const geo = instancedFromOwned(base, total);
	const [start, finish, params, trail] = Array.from({ length: 4 }, (_, i) => {
		const attr = new T.InstancedBufferAttribute(new Float32Array(total * 4), 4);
		geo.setAttribute("a" + i, attr);
		return attr;
	});
	let at = 0;
	for (const { count, index, origin, size, path, id, time, end } of groups) for (let j = 0; j < count; j++, at++) {
		start.setXYZW(at, origin[0], origin[1], origin[2], size);
		if (path) {
			const { b, to, arc, bank, curl, width } = path;
			finish.setXYZW(at, b[0], b[1], b[2], to);
			params.setXYZW(at, arc, bank, curl, width);
			trail.setXYZW(at, j, index, 1, count);
		} else {
			finish.setXYZW(at, id, time, end, j);
			params.setXYZW(at, count, index, 0, 0);
		}
	}
	return geo;
}
function siege(group, r) {
	const { nodes, paths, hits, cine } = score(r.variant);
	const detail = [
		1,
		.77,
		.53,
		.29
	][r.lod] ?? 1;
	const wallScars = Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0));
	const uniforms = {
		wallScars: { value: wallScars },
		blastReach: { value: r.shockRadius ?? 1 },
		phase: { value: 0 },
		wind: { value: new T.Vector2() },
		elapsed: { value: 0 },
		duration: { value: r.duration },
		variety: { value: r.variant },
		seed: { value: (r.seed ?? r.id) % 379 },
		styleID: { value: [
			"cinematic",
			"natural",
			"stylized",
			"toon"
		].indexOf(r.style) },
		tint: { value: new T.Color(r.colors[1]) },
		bright: { value: new T.Color(r.colors[2]) },
		dark: { value: new T.Color(r.colors[0]) }
	};
	function batch(name, geometry, rows, vs, fs, { order, additive = true, pack = instanceRows }) {
		const geo = pack(geometry, rows);
		if (!geo) return;
		const mat = fxMaterial({
			uniforms,
			transparent: true,
			side: T.DoubleSide,
			depthWrite: false,
			forceSinglePass: true,
			blending: additive ? T.AdditiveBlending : T.NormalBlending,
			colorspace: false,
			vertex: shared + vertex + vs,
			fragment: shared + fragment + fs
		});
		const mesh = new T.Mesh(geo, mat);
		mesh.name = name;
		mesh.renderOrder = order;
		mesh.frustumCulled = false;
		group.add(mesh);
	}
	const plane = (n) => new T.PlaneGeometry(2, 2, n || 1, 1);
	const glyphs = [], spray = [], ribbons = [], facets = [], walls = [], collars = [];
	const kinds = [
		"wall",
		"cannon",
		"lens",
		"mine",
		"well",
		"gate"
	];
	const dist = (x, y) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
	const amount = Math.max(.16, Math.min(1.6, r.density ?? 1));
	const particles = (origin, size, { id, at, dt, count, index }) => {
		spray.push({
			origin,
			size,
			id,
			time: at,
			end: dt,
			index,
			count
		});
	};
	nodes.forEach(({ kind, o, r: size, tilt, mode }, i) => {
		const start = i * .009 + .014;
		const type = kinds.indexOf(kind);
		if (type === 1 && o[0] > 0 && Math.cos(tilt) > 0) tilt = Math.PI - tilt;
		const impacts = hits.filter((h) => dist(h.o, o) < (type === 0 ? 2.36 : .73));
		const last = impacts.at(-1);
		const open = impacts[0]?.at ?? cine.hit;
		const end = mode && last ? last.at : cine.hit + .122;
		const seal = [
			...o,
			size,
			type,
			tilt,
			start,
			end,
			i,
			mode,
			open,
			last?.at ?? .953,
			0,
			0,
			0,
			0
		];
		const launch = paths.find((path) => dist(path.a, o) < size * .98)?.from ?? open;
		collars.push([
			...o,
			size,
			type,
			tilt,
			start,
			end,
			launch,
			mode,
			i,
			0,
			0,
			0,
			0,
			0
		]);
		if (type === 0) {
			walls.push(seal);
			if (detail > .53) walls.push([
				...seal.slice(0, 12),
				1,
				0,
				0,
				0
			]);
			impacts.slice(0, 8).forEach(({ at, power, o: point }, j) => {
				const x = (point[0] - o[0]) * Math.cos(tilt) - (point[2] - o[2]) * Math.sin(tilt);
				wallScars[j].set(x / size, (point[1] - o[1]) / size, at, power);
			});
		} else glyphs.push(seal);
		if (type !== 3) {
			const count = [
				20,
				12,
				8,
				0,
				7,
				12
			][type];
			for (let j = 0; j < count; j++) facets.push([
				...o,
				size,
				type,
				tilt,
				start,
				end,
				j,
				count,
				mode,
				open,
				0,
				0,
				0,
				0
			]);
			if (type === 1 || type === 5) glyphs.push([
				...o,
				size * .79,
				type,
				tilt,
				start + .043,
				end,
				i,
				mode,
				open,
				last?.at ?? .953,
				-.41,
				1,
				0,
				0
			]);
		}
		particles(o, size, {
			id: 0,
			at: start,
			dt: end,
			count: Math.ceil(amount * (type === 0 ? 86 : 39)),
			index: i
		});
	});
	paths.forEach(({ a, b, from, to, kind, arc, bank, curl, width }, i) => {
		const id = names.indexOf(kind);
		const n = (kind === "arc" ? 5 : kind === "vortex" ? 4 : kind === "lance" ? 3 : 4) + (detail > .72 ? 2 : 0);
		for (let j = 0; j < n; j++) ribbons.push([
			...a,
			from,
			...b,
			to,
			arc,
			bank,
			curl,
			width,
			id,
			i,
			j,
			n
		]);
		const count = Math.ceil(54 * amount * width * (.42 + .58 * detail));
		spray.push({
			origin: a,
			size: from,
			path: paths[i],
			index: i,
			count
		});
		if (kind === "lance" || kind === "shard" || kind === "bolt" || kind === "shell") {
			const multi = kind === "lance" ? 6 : kind === "shard" ? 4 : 1;
			for (let j = 0; j < multi; j++) facets.push([
				...a,
				from,
				...b,
				to,
				arc,
				bank,
				curl,
				width,
				id,
				i,
				j,
				multi
			]);
		}
	});
	hits.forEach(({ at, o, power }, i) => {
		const big = power > 1;
		glyphs.push([
			...o,
			power,
			6,
			0,
			at,
			at + .213,
			i,
			0,
			0,
			0,
			0,
			0,
			0,
			0
		]);
		if (big || o[1] < .35) glyphs.push([
			o[0],
			.053,
			o[2],
			power,
			7,
			0,
			at,
			at + .32,
			i,
			0,
			0,
			0,
			0,
			0,
			0,
			0
		]);
		if (big) glyphs.push([
			...o,
			power,
			8,
			0,
			cine.wave,
			cine.wave + .2,
			i,
			0,
			0,
			0,
			0,
			0,
			0,
			0
		]);
		particles(o, power, {
			id: 1,
			at,
			dt: 1,
			count: Math.ceil(amount * (big ? 428 : 101) * (.48 + .52 * detail)),
			index: i
		});
		if (big) particles(o, power, {
			id: 2,
			at,
			dt: 1,
			count: Math.ceil(34 * amount * (.4 + .6 * detail)),
			index: i
		});
	});
	const shock = ejecta(group, r, hits.map(({ at, o, power }) => {
		const ground = o[1] < .37;
		const through = nodes.find((node) => node.kind === "wall" && dist(node.o, o) < 2.36);
		return {
			at,
			point: o,
			n: through ? [
				Math.sin(through.tilt),
				0,
				Math.cos(through.tilt)
			] : ground ? [
				0,
				1,
				0
			] : [
				0,
				0,
				1
			],
			power
		};
	}), uniforms);
	if (walls.length) batch("Layered siege glass", new T.PlaneGeometry(2, 2, Math.ceil(detail * 44), 3), walls, guardVertex, guardFragment, {
		order: 3,
		additive: false
	});
	batch("Aperture induction coils", new T.PlaneGeometry(1, 1, Math.ceil(24 + detail * 62), Math.ceil(4 + detail * 8)), collars, collarVertex, collarFragment, {
		order: 2,
		additive: false
	});
	batch("Etched firing apertures", plane(), glyphs, sealVertex, sealFragment, {
		order: 3,
		additive: false
	});
	batch("Inlaid metal and crystalline warheads", new T.OctahedronGeometry(1, 0), facets, metalVertex, metalFragment, {
		order: 4,
		additive: false
	});
	batch("Guided plasma and braided wakes", plane(Math.ceil(24 + 59 * detail)), ribbons, trailVertex, trailFragment, { order: 5 });
	batch("Plasma droplets and impact fragments", plane(), spray, sparkVertex, sparkFragment, {
		order: 6,
		pack: particleRows
	});
	return (t, wx = 0, wz = 0) => {
		uniforms.phase.value = Math.min(1, Math.max(0, t / r.duration));
		uniforms.elapsed.value = t;
		uniforms.wind.value.set(wx * .023, wz * .027);
		shock(t, wx, wz);
	};
}
const shared = `
uniform float phase,elapsed,duration,variety,seed,styleID,blastReach;
uniform vec2 wind;
uniform vec3 tint,dark,bright;
varying vec2 tile;
varying vec4 data,extra;
const float TAU=6.28318530718;
${sat}
${hash11_siege}
${rot}
float peak(float d,float s){return exp(-abs(d)*s);}
`;
const vertex = `
attribute vec4 a0,a1,a2,a3;
vec3 flight(float u){
  vec3 p=mix(a0.xyz,a1.xyz,u);
  float e=4.*u*(1.-u),z=a2.z;
  float a=TAU*(u*z+.195*a3.y);
  p.yz+=(a2.xy+vec2(sin(a),cos(a))*abs(z)*.63+vec2(0.,wind.y*.48))*e;
  p.x+=wind.x*e*.49;
  return p;
}
vec3 rightOf(vec3 dir){
  return normalize(cross(dir,abs(dir.y)<.94?vec3(0.,1.,0.):vec3(1.,0.,0.)));
}
void place(vec3 pos){gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);}
`;
const fragment = `
float band(float x,float w){return 1.-smoothstep(w,w+max(.0001,fwidth(x)),abs(x));}
void outputLight(vec3 color,float strength){
  strength*=1.-smoothstep(.943,1.,phase);
  if(strength<.001)discard;
  if(styleID>2.5)color=floor(color*4.+.39)*.26;
  else if(styleID>1.5)color=pow(max(color,vec3(0.)),vec3(.86));
  else if(styleID>.5)color*=.84;
  gl_FragColor=vec4(color,sat(strength));
  #include <colorspace_fragment>
}
`;
//#endregion
//#region src/packs/siege/runtime.js
var runtime_default = definePackRuntime({
	key: "siege",
	kinds: [defineRuntime({
		kind: "siege",
		render: siege,
		flat: drawSiege,
		camera: siegeCamera
	})]
});
//#endregion
export { runtime_default as default };
