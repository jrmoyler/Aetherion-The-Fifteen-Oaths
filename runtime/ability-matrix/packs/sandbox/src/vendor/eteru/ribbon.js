/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import * as T from "three";
//#region src/core/geometry/attributes.js
function buildGeometry(attributes = {}, index = null) {
	const g = new T.BufferGeometry();
	for (const [name, spec] of Object.entries(attributes)) {
		if (!spec) continue;
		if (spec.isBufferAttribute) {
			g.setAttribute(name, spec);
			continue;
		}
		const [data, size, dynamic] = Array.isArray(spec) ? spec : [
			spec.array,
			spec.size,
			spec.dynamic
		];
		const attr = new T.Float32BufferAttribute(data, size || 3);
		if (dynamic) attr.setUsage(T.DynamicDrawUsage);
		g.setAttribute(name, attr);
	}
	if (index) g.setIndex(Array.isArray(index) || index.isBufferAttribute ? index : new T.BufferAttribute(index, 1));
	return g;
}
function dynamicAttribute(count, itemSize) {
	const attr = new T.BufferAttribute(new Float32Array(count * itemSize), itemSize);
	attr.setUsage(T.DynamicDrawUsage);
	return attr;
}
function seededArray(count, itemSize, rng) {
	return Float32Array.from({ length: count * itemSize }, rng);
}
//#endregion
//#region src/core/geometry/ribbon.js
function pushStripQuad(indices, base) {
	indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
}
function stripIndices(steps, offset = 0) {
	const indices = [];
	for (let i = 0; i < steps; i++) pushStripQuad(indices, offset + i * 2);
	return indices;
}
function pushGridQuad(indices, topLeft, bottomLeft, topRight, bottomRight) {
	indices.push(topLeft, bottomLeft, topRight, topRight, bottomLeft, bottomRight);
}
//#endregion
export { dynamicAttribute as a, buildGeometry as i, pushStripQuad as n, seededArray as o, stripIndices as r, pushGridQuad as t };
