/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { t as biomeCatalog } from "./catalog4.js";
import { t as biome$1 } from "./biome.js";
//#region src/packs/biome/index.js
function biome(group, r) {
	return biome$1(group, r, { fallback: biomeCatalog });
}
//#endregion
//#region src/packs/biome/runtime.js
var runtime_default = definePackRuntime({
	key: "biome",
	kinds: [defineRuntime({
		kind: "biome",
		render: biome,
		camera: { rig: "growth" }
	})]
});
//#endregion
export { runtime_default as default };
