/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import "./registry.js";
import { n as windAt } from "./engine.js";
import "./cameraFrames.js";
//#region src/engine/battleCamera.js
const { max, min, exp } = Math;
const clip = (u) => min(1, max(0, u));
const step = (u, a, b) => clip((u - a) / max(1e-6, b - a));
const smooth = (u) => u * u * (3 - 2 * u);
const ease = (u, a, b) => smooth(step(u, a, b));
const mix = (a, b, u) => a + (b - a) * u;
const blend = (a, b, u) => [
	mix(a[0], b[0], u),
	mix(a[1], b[1], u),
	mix(a[2], b[2], u)
];
const weighted = (u, k) => mix(u, smooth(u), min(1, .35 + .65 * k));
const air = (s, t) => Number.isFinite(s.direction + s.gusts + s.wind) ? windAt(s, t) : [0, 0];
const center = [
	0,
	2.52,
	0
];
function rows(items) {
	const list = [];
	for (const entry of items) if (entry && entry[0] < 1 && (!list.length || entry[0] - list.at(-1)[0] > 1e-4)) list.push(entry);
	return list;
}
//#endregion
export { ease as a, smooth as c, clip as i, step as l, blend as n, mix as o, center as r, rows as s, air as t, weighted as u };
