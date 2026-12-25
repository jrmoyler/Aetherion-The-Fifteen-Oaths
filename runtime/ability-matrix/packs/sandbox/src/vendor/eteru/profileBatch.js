/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import * as T from "three";
//#region src/effects/collections/profileBatch.js
const glslFloat = (value) => Number(value).toFixed(4);
const uniform = (value) => ({ value });
function profileSamples(count, random, bias) {
	const jitter = new Float32Array(count * 4), samples = new Float32Array(count * 4);
	for (let i = 0; i < count; i++) {
		const offset = i * 4;
		jitter[offset] = random();
		jitter[offset + 1] = random();
		jitter[offset + 2] = random();
		jitter[offset + 3] = random();
		samples[offset] = random();
		samples[offset + 1] = random();
		samples[offset + 2] = (i + bias) / count;
		samples[offset + 3] = i;
	}
	return {
		jitter: [jitter, 4],
		samples: [samples, 4]
	};
}
function mountProfile(group, geometry, material, name, order) {
	const mesh = new T.Mesh(geometry, material);
	mesh.frustumCulled = false;
	mesh.renderOrder = order;
	mesh.name = name;
	group.add(mesh);
}
//#endregion
export { uniform as i, mountProfile as n, profileSamples as r, glslFloat as t };
