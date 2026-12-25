/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { a as localLoss, n as clamp, o as planPaths, t as blades } from "./ballistics.js";
//#region src/engine/look.js
const geometryStyle = (style) => style === "ink" ? "cinematic" : style === "cartoon" ? "toon" : style;
const isToon = (style) => style === "toon" || style === "cartoon";
//#endregion
//#region src/effects/ballistics/plan.js
const memo = /* @__PURE__ */ new WeakMap();
function shotPlan(s) {
	const key = [
		s.id,
		s.seed,
		s.count,
		s.interval,
		s.duration,
		s.aim,
		s.aimX,
		s.aimY,
		s.target,
		s.pattern,
		s.arrow,
		s.spread,
		s.lob,
		s.cadenceMode,
		s.variant,
		s.woundRadius,
		s.damagePerHit,
		s.healing
	].join("|");
	const old = memo.get(s);
	if (old?.key === key) return old.paths;
	const paths = planPaths(s);
	memo.set(s, {
		key,
		paths
	});
	return paths;
}
function planIntegrity(paths, state, time, localX, localY) {
	return clamp(1 - localLoss(paths, state, time, localX, localY), 0, 1);
}
function integrityAt(state, time, localX, localY) {
	return planIntegrity(shotPlan(state), state, time, localX, localY);
}
function flightCurve(s) {
	const style = geometryStyle(s.style);
	if (style === "natural") return [
		.78,
		.34,
		-.12
	];
	if (style === "stylized") return [
		.36,
		.79,
		-.15
	];
	if (style === "toon") return [
		.17,
		.57,
		.26
	];
	return blades(s) ? [
		.22,
		.65,
		.13
	] : [
		.185,
		1.08,
		-.265
	];
}
function flightProgress(u, s, curve = flightCurve(s)) {
	if (u > 1) return 1 + (u - 1) * 1.41;
	const h = clamp(u, 0, 1), [a, b, c] = curve;
	return h * (a + h * (b + c * h));
}
//#endregion
export { shotPlan as a, planIntegrity as i, flightProgress as n, geometryStyle as o, integrityAt as r, isToon as s, flightCurve as t };
