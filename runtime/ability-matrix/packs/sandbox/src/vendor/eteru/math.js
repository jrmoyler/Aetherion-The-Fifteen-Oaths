/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as lcg } from "./rng.js";
//#region src/combat/math.js
const sat = (x) => Math.min(1, Math.max(0, x));
function smooth(x) {
	const u = sat(x);
	return u * u * (3 - 2 * u);
}
function stream(seed, id) {
	let x = (seed ^ Math.imul(id + 1, 2654435761)) >>> 0;
	x = Math.imul(x ^ x >>> 16, 2146121005);
	x = Math.imul(x ^ x >>> 15, 2221713035);
	return lcg((x ^ x >>> 16) >>> 0);
}
//#endregion
export { smooth as n, stream as r, sat as t };
