/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { a as shotPlan, n as flightProgress, t as flightCurve } from "./plan.js";
import { i as hasTarget, r as guided, s as positionAt, t as blades, u as wallCenter } from "./ballistics.js";
import { i as contacts, n as railFrame, r as setFrameMotion } from "./cameraFrames.js";
import { a as ease, c as smooth, i as clip, l as step, n as blend, o as mix, r as center, s as rows, t as air, u as weighted } from "./battleCamera.js";
//#region src/effects/ballistics/camera.js
const { sin, cos, PI, max, min, exp, abs } = Math, tau = 2 * PI;
function flightPoint(s, path, seconds, wx = 0, wz = 0) {
	return samplePoint(s, path, seconds, wx, wz, flightCurve(s));
}
function samplePoint(s, path, seconds, wx, wz, curve) {
	const t = flightProgress(step(seconds, path.launch, path.hit), s, curve);
	const chaos = s.turbulence ?? 1;
	if (guided(s)) return positionAt(path, t, wx, wz, chaos);
	const { i, angle } = path, v = s.variant ?? 0, n = s.count ?? 1, b = n > 1 ? 2 * i / (n - 1) - 1 : 0;
	const pat = s.pattern, c = 4 * t * (1 - t), lift = .88 + .16 * (v % 5);
	let x, y, z;
	if (blades(s)) {
		const row = i >= 5 ? 1 : 0, cols = row ? n - 5 : min(5, n);
		const offset = i - row * 5 - .5 * (cols - 1), pitch = offset / max(1, .5 * (cols - 1));
		const span = offset * min(1.71, 6.42 / max(1, cols - 1));
		let target = 2.73 * b - .83, height = .29 + .57 * abs(sin(angle)), depth = 1.71;
		if (pat === "line") target = -.41 + 1.36 * b;
		if (pat === "helix") {
			target = -1.32;
			height = .19;
			depth = 1.76;
		}
		if (pat === "rain") target = span - 1.47;
		if (pat === "swarm") target = .34 * b;
		if (pat === "orbit") target = -2.24 * b;
		x = mix(span, target, t) - c * (.54 + .19 * cos(angle));
		y = mix((n > 5 ? 3.88 - row * 1.83 : 3.31) - .42 * pitch * pitch, height, t) + c * .26;
		z = mix(-1.58 + .21 * abs(pitch), depth, t);
		const a = angle + t * tau * 1.4;
		if (pat === "helix") {
			x += cos(a) * c * .54;
			y += sin(a) * c * .54;
		}
		if (pat === "swarm" || pat === "orbit") {
			x += cos(a) * c * .48;
			z += sin(a) * c * .48;
		}
	} else if (pat === "line") {
		x = mix(-3.21, 3.08, t);
		y = mix(1.84, .39, t) + lift * c + b * (.97 - .48 * t);
		z = sin(angle) * .52;
	} else if (pat === "helix") {
		const a = angle + t * tau * (1.15 + .16 * (v % 4)), r = .6 + .49 * c;
		x = mix(-3.13, 3.11, t);
		y = 1.87 + .64 * c + r * sin(a);
		z = r * cos(a);
	} else if (pat === "rain") {
		x = max(-3.84, min(3.84, 2.94 * b - 1.42 * (1 - t) + .67 * c));
		y = 5.38 * (1 - t) + .19 + .26 * c;
		z = .99 * sin(angle) + .48 * cos(angle + 2.2 * t) * c;
	} else if (pat === "swarm") {
		const a = angle + t * 5.7;
		x = mix(-3.01, 2.93, t) + .45 * sin(a * 1.63) * c;
		y = mix(2.36, 1.39, t) + .7 * c + sin(a) * (1 - t) * 1.62;
		z = cos(a) * 1.62 * (1 - t);
	} else if (pat === "orbit") {
		const a = angle - 2.95 * ease(t, 0, .61), r = 1.81 * (1 - ease(t, .22, 1));
		x = cos(a) * r + mix(-.75, 2.48, ease(t, .13, 1));
		y = mix(2.42, .84, ease(t, .16, 1)) + sin(a) * r;
		z = sin(a + .83) * .72 * c + .4 * b;
	} else {
		x = mix(-3.17, 3.01, t) - .21 * abs(b) * t;
		y = 1.77 + lift * c + (1.46 * t + .26) * b;
		z = (.24 + .86 * t) * sin(angle);
	}
	const drift = (.014 + .007 * (v % 3)) * t * t + .029 * c;
	return [
		max(-3.92, min(3.92, x + wx * drift)),
		y + chaos * .071 * sin(8.7 * t + i * 13 + v) * c,
		max(-1.97, min(1.97, z + wz * drift))
	];
}
function volleyShots(s) {
	const paths = shotPlan(s), first = paths[0], last = paths.at(-1), d = s.duration;
	const target = hasTarget(s), gate = blades(s);
	const breach = contacts(s).find((e) => e.breach);
	const a = first.launch / d, b = first.hit / d;
	return rows([
		gate ? [0, "Gate reveal"] : target ? [0, "Line of fire"] : [0, "Caster view"],
		[a, gate ? "Blade release" : "Side launch"],
		[mix(a, b, .42), s.pattern === "rain" || s.pattern === "cascade" ? "Diving pursuit" : "Flight tracking"],
		[b, target ? "Shield close-up" : "Impact angle"],
		breach && [breach.at, "Breach close-up"],
		last.passes && [last.hit / d, "Through the breach"],
		[mix(last.hit / d, 1, .26), "Salvo pullback"]
	]);
}
function followTarget(origin, subject, lock, destination, progress) {
	const aim = blend(origin, subject, lock);
	for (let i = 0; i < 3; i++) aim[i] = mix(aim[i], destination[i], progress);
	return aim;
}
function pursuitFrame(s, paths, t, wx, wz, spread) {
	const first = paths[0], count = paths.length, k = s.smoothing ?? .68;
	const wall = hasTarget(s), gate = blades(s) && !guided(s), rain = s.pattern === "rain" || s.pattern === "cascade";
	const unitary = count === 1;
	const wide = gate || rain || s.pattern === "pincer";
	const charge = weighted(step(t, 0, first.launch), k);
	const leg = step(t, first.launch, first.hit);
	const chase = weighted(leg, k);
	const curve = flightCurve(s);
	const head = samplePoint(s, first, t, wx, wz, curve);
	const tip = blend(head, unitary ? head : samplePoint(s, paths[Math.floor(count * .5)], t, wx, wz, curve), (wide ? .52 : .29) * spread);
	const end = samplePoint(s, first, first.hit, wx, wz, curve);
	const side = gate ? -.51 : rain ? .22 : wall ? -.59 : -.38;
	const tipLock = (unitary ? .95 : wide ? .56 : .71) * charge * (wall ? .54 + .46 * chase : 1);
	const rush = ease(leg, .42, .89);
	const pull = sin(PI * chase);
	const lens = 39 - 5 * charge + 5.6 * chase;
	return setFrameMotion(railFrame(followTarget(center, tip, tipLock, end, (.075 + .16 * chase) * pull), side * (.4 + charge * .71) - .22 * pull + (wall ? .13 : .49) * chase, rain ? 3.7 - 3.1 * charge + 4.83 * chase : gate ? 1.49 - 1.93 * charge + 4.1 * chase : 2.1 - .85 * charge + 1.14 * pull - 1.55 * chase, 14.52 - charge * (unitary ? 6.28 : wide ? 2.16 : 3.34) - pull * (unitary ? 1.18 : 1.55) + rush * 1.21 + (wall ? 1.75 * (1 - chase) : 0), lens), (rain ? -.074 : .064) * pull, .67 * rush);
}
function volleyFrame(s, p, seconds) {
	const paths = shotPlan(s), first = paths[0], last = paths.at(-1), t = p * s.duration;
	const [wx, wz] = air(s, seconds);
	const shots = contacts(s), spread = clip((paths.length - 1) / 7);
	if (t < first.hit) return pursuitFrame(s, paths, t, wx, wz, spread);
	const reveal = ease(step(t, last.hit, s.duration), .26, 1);
	const contact = step(t, first.hit, last.hit + first.base * .064);
	const shock = 1 - exp(-max(0, t - first.hit) * 5);
	if (hasTarget(s)) {
		const point = [
			0,
			0,
			0
		];
		let total = 0, breach;
		for (const ev of shots) {
			if (!breach && ev.breach) breach = ev;
			const offset = ev.at * s.duration - t, weight = exp(-abs(offset) * (offset > 0 ? 7 : 3)) * ev.power;
			if (ev.point) {
				for (let j = 0; j < 3; j++) point[j] += ev.point[j] * weight;
				total += weight;
			}
		}
		if (total > 1e-5) for (let i = 0; i < 3; i++) point[i] /= total;
		const focus = total > 1e-5 ? point : wallCenter;
		const breakAt = breach ? breach.at * s.duration : 1e6;
		const lock = ease(t, breakAt - .25, breakAt) * (1 - ease(t, breakAt + .03, breakAt + .42));
		const exit = last.passes ? ease(t, breakAt, last.hit + .1) : 0;
		return setFrameMotion(railFrame(followTarget(wallCenter, focus, .4 + .25 * lock, center, reveal), -.84 + .37 * contact + .46 * exit - .25 * reveal, .71 + 1.68 * shock + .97 * reveal - .89 * lock, 8.09 + 1.44 * shock + 4.5 * reveal - 1.27 * lock, 42 + 3 * lock), -.046 * (1 - shock), .33 * lock + .22 * (1 - shock));
	}
	const end = flightPoint(s, first, first.hit, wx, wz);
	const floor = s.pattern === "rain" || s.pattern === "cascade" || blades(s) && !guided(s) || s.pattern === "line";
	const aim = followTarget(end, center, .14 + spread * .46, center, reveal);
	aim[1] = max(floor ? 1.25 : 1.6, aim[1]);
	return setFrameMotion(railFrame(aim, .39 - .3 * contact - .25 * reveal, 1.2 + shock * (floor ? 3.1 : 1.72) + reveal * 1.63, 8.18 + spread * 2.35 + shock * 1.48 + 4.17 * reveal, 42), -.036 * (1 - shock), .32 * (1 - shock));
}
function volleySource(s, p, seconds) {
	const t = s.duration * p;
	const paths = shotPlan(s);
	let path = paths.at(-1);
	for (const line of paths) if (line.hit >= t && !line.passes) {
		path = line;
		break;
	}
	const [wx, wz] = air(s, seconds);
	return {
		point: flightPoint(s, path, t, wx, wz),
		power: 9 * ease(t, 0, paths[0].launch) * (1 - ease(t, paths.at(-1).hit, s.duration))
	};
}
const volleyHit = (s, e, t, seconds) => flightPoint(s, shotPlan(s)[e.index], t, ...air(s, seconds));
function volleyCuts(s) {
	const path = shotPlan(s)[0];
	return [path.launch / s.duration, path.hit / s.duration];
}
const volleyCamera = {
	battle: (s) => s.viewMode === "cinema",
	rail: true,
	lead: "track",
	crossing: (f) => smooth(clip((f - .15) / .63)),
	shots: volleyShots,
	frame: volleyFrame,
	source: volleySource,
	hitPoint: volleyHit,
	cuts: volleyCuts
};
//#endregion
export { flightPoint, volleyCamera, volleyCuts, volleyHit, volleySource };
