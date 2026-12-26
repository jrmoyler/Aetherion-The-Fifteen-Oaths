/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import "./plan.js";
import { c as surfacePoint, i as hasTarget, u as wallCenter } from "./ballistics.js";
//#region src/effects/ballistics/pick.js
const squareTargets = /* @__PURE__ */ new Set(["glass", "frost"]);
function targetCoords(u, v, target) {
	if ((squareTargets.has(target) ? Math.max(Math.abs(u), Math.abs(v)) : Math.hypot(u, v)) > 2.36) return;
	return [u / 2, v / 2];
}
function flatTarget(s, x, y) {
	const v = y - wallCenter[1];
	let u = (x - wallCenter[0]) / .8;
	if (Math.abs(u) > 3 || Math.abs(v) > 2.36) return;
	for (let i = 0; i < 6; i++) u += (x - surfacePoint(u, v, s.target)[0]) / .8;
	return targetCoords(u, v, s.target);
}
const volleyPick = {
	active: hasTarget,
	limit: 1.07,
	flat: flatTarget,
	surface: (s, uv) => targetCoords((uv.x - .5) * 4.72, (uv.y - .5) * 4.72, s.target),
	aim: (s, x, y) => [{
		aim: "focus",
		aimX: x,
		aimY: y
	}, 0]
};
//#endregion
export { flatTarget, volleyPick };
