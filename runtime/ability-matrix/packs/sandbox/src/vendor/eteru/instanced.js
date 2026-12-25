/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import * as T from "three";
//#region src/core/geometry/instanced.js
function populate(g, count, attributes) {
	g.instanceCount = count;
	for (const [name, spec] of Object.entries(attributes)) {
		if (!spec) continue;
		if (spec.isInstancedBufferAttribute || spec.isBufferAttribute) {
			g.setAttribute(name, spec);
			continue;
		}
		const [data, size, dynamic] = Array.isArray(spec) ? spec : [
			spec.array,
			spec.size,
			spec.dynamic
		];
		const arr = data instanceof Float32Array ? data : new Float32Array(data);
		const attr = new T.InstancedBufferAttribute(arr, size || 4);
		if (dynamic) attr.setUsage(T.DynamicDrawUsage);
		g.setAttribute(name, attr);
	}
	return g;
}
function instancedFrom(base, count, attributes = {}) {
	return populate(new T.InstancedBufferGeometry().copy(base), count, attributes);
}
function instancedFromOwned(base, count = base.instanceCount, attributes = {}) {
	try {
		const g = new T.InstancedBufferGeometry();
		g.name = base.name;
		g.index = base.index;
		g.attributes = { ...base.attributes };
		g.morphAttributes = base.morphAttributes;
		g.morphTargetsRelative = base.morphTargetsRelative;
		g.groups = base.groups;
		g.boundingBox = base.boundingBox;
		g.boundingSphere = base.boundingSphere;
		g.drawRange = base.drawRange;
		g.userData = base.userData;
		return populate(g, count, attributes);
	} finally {
		base.dispose();
	}
}
function instancedPlane({ width = 2, height = 2, segX = 1, segY = 1, count, attributes = {} }) {
	return instancedFromOwned(new T.PlaneGeometry(width, height, segX, segY), count, attributes);
}
function instancedGrid(columns, rows, { typed = false } = {}) {
	const geometry = new T.InstancedBufferGeometry();
	const stride = columns + 1, count = stride * (rows + 1);
	const index = new (count > 65535 ? T.Uint32BufferAttribute : T.Uint16BufferAttribute)(6 * columns * rows, 1);
	const position = new T.Float32BufferAttribute(3 * count, 3);
	const vertices = position.array, indices = index.array;
	let at = 0, face = 0;
	for (let y = 0; y <= rows; y++) for (let x = 0; x <= columns; x++) {
		vertices[at++] = x / columns;
		vertices[at++] = y / rows;
		at++;
		if (x === columns || y === rows) continue;
		const p = y * stride + x;
		indices[face++] = p;
		indices[face++] = p + 1;
		indices[face++] = p + stride;
		indices[face++] = p + stride;
		indices[face++] = p + 1;
		indices[face++] = p + stride + 1;
	}
	geometry.setIndex(typed ? index : new T.BufferAttribute(indices, 1));
	geometry.setAttribute("position", typed ? position : new T.BufferAttribute(vertices, 3));
	return geometry;
}
//#endregion
export { instancedPlane as i, instancedFromOwned as n, instancedGrid as r, instancedFrom as t };
