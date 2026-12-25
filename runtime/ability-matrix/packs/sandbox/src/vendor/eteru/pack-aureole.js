/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { i as secondHit, n as collisionPoints, r as firstHit } from "./catalog13.js";
import { r as setFrameMotion, t as orbitFrame } from "./cameraFrames.js";
import { t as aureole$1 } from "./aureole.js";
import { i as drawWard, t as studyLight } from "./lenses.js";
//#region src/packs/aureole/camera.js
const { min, max, sin, PI } = Math;
const tau = 2 * PI;
const ramp = (t, a, b) => min(1, max(0, (t - a) / (b - a)));
const ease = (t, a, b) => {
	const u = ramp(t, a, b);
	return u * u * (3 - 2 * u);
};
const shots = () => [
	[0, "Seal overview"],
	[.19, "Field rise"],
	[.49, "Surface detail"],
	[.8, "Release"]
];
const frontViews = /* @__PURE__ */ new Set([
	1,
	2,
	5
]);
function frame(s, p) {
	const front = frontViews.has(s.variant);
	const charge = ease(p, .02, .36), detail = ease(p, .47, .68), end = ease(p, .79, .99);
	const close = detail * (1 - end);
	const impact = s.variant === 5 ? .13 : .49;
	const yaw = -.48 + .65 * charge + .33 * detail + .29 * end;
	return setFrameMotion(orbitFrame((front ? 2.54 : 1.04) + charge * (front ? .25 : .63) + .43 * close, front ? .18 - .09 * charge : .59 - .23 * charge - .235 * close + .22 * end, 13.15 - 1.39 * charge - 2.85 * close + 2.64 * end, yaw * impact / .49, 39 - 1.28 * charge + 2 * end), .027 * sin(tau * p), .32 * sin(PI * end));
}
const lamp = (s, p) => studyLight(s, p, .68 + 1.09 * ease(p, .1, .4), 4 + 12 * ease(p, 0, .38));
const aureoleCamera = {
	story: true,
	study: true,
	rail: true,
	shots,
	frame,
	light: lamp,
	cuts: () => [.56, .8]
};
//#endregion
//#region src/packs/aureole/index.js
const timing = {
	collisionPoints,
	firstHit,
	secondHit
};
function aureole(group, r) {
	return aureole$1(group, r, timing);
}
//#endregion
//#region src/packs/aureole/runtime.js
var runtime_default = definePackRuntime({
	key: "aureole",
	kinds: [defineRuntime({
		kind: "aureole",
		render: aureole,
		flat: drawWard,
		camera: aureoleCamera
	})]
});
//#endregion
export { runtime_default as default };
