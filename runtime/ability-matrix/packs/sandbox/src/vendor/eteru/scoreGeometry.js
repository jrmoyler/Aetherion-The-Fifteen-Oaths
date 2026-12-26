/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { i as buildGeometry } from "./ribbon.js";
//#region src/shared/scoreGeometry.js
function scoreBatch(layout) {
	const attributes = Object.entries(layout);
	const data = {}, index = [];
	let count = 0, capacity = 0;
	function reserve(length) {
		const first = count;
		count += length;
		if (count > capacity) {
			capacity = Math.max(256, capacity * 2, count);
			for (const [name, width] of attributes) {
				const next = new Float32Array(capacity * width);
				if (first) next.set(data[name].subarray(0, first * width));
				data[name] = next;
			}
		}
		return first;
	}
	function finish() {
		const specs = {};
		for (const [name, width] of attributes) {
			specs[name] = [data[name]?.subarray(0, count * width) ?? [], width];
			data[name] = null;
		}
		const geometry = buildGeometry(specs, index);
		count = capacity = index.length = 0;
		return geometry;
	}
	return {
		data,
		index,
		reserve,
		finish,
		get count() {
			return count;
		}
	};
}
function set3(buffer, vertex, x, y, z) {
	const base = 3 * vertex;
	buffer[base] = x;
	buffer[base + 1] = y;
	buffer[base + 2] = z;
}
function set4(buffer, vertex, x, y, z, w) {
	const base = 4 * vertex;
	buffer[base] = x;
	buffer[base + 1] = y;
	buffer[base + 2] = z;
	buffer[base + 3] = w;
}
//#endregion
export { set3 as n, set4 as r, scoreBatch as t };
