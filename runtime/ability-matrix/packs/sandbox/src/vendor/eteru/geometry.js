/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { F as __exportAll } from "./material.js";
import { i as instancedPlane, n as instancedFromOwned, r as instancedGrid, t as instancedFrom } from "./instanced.js";
import { a as dynamicAttribute, i as buildGeometry, n as pushStripQuad, o as seededArray, r as stripIndices, t as pushGridQuad } from "./ribbon.js";
//#region src/core/geometry/rings.js
function ringPoints(count, radius, y = 0, zRadius = radius) {
	const pts = [];
	for (let i = 0; i <= count; i++) {
		const a = 2 * Math.PI * i / count;
		pts.push([
			Math.cos(a) * radius,
			y,
			Math.sin(a) * zRadius
		]);
	}
	return pts;
}
function ringStripIndices(segments, offset = 0) {
	const indices = [];
	for (let i = 0; i < segments; i++) {
		const next = (i + 1) % segments;
		const a = offset + i * 2, b = offset + next * 2;
		indices.push(a, a + 1, b, b, a + 1, b + 1);
	}
	return indices;
}
function trailWeights(steps) {
	const out = [];
	for (let i = 0; i <= steps; i++) out.push(i / steps);
	return out;
}
//#endregion
//#region src/core/geometry/index.js
var geometry_exports = /* @__PURE__ */ __exportAll({
	buildGeometry: () => buildGeometry,
	dynamicAttribute: () => dynamicAttribute,
	instancedFrom: () => instancedFrom,
	instancedFromOwned: () => instancedFromOwned,
	instancedGrid: () => instancedGrid,
	instancedPlane: () => instancedPlane,
	pushGridQuad: () => pushGridQuad,
	pushStripQuad: () => pushStripQuad,
	ringPoints: () => ringPoints,
	ringStripIndices: () => ringStripIndices,
	seededArray: () => seededArray,
	stripIndices: () => stripIndices,
	trailWeights: () => trailWeights
});
//#endregion
export { geometry_exports as t };
