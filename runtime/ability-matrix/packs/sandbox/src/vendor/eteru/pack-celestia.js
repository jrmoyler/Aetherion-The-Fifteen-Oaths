/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { t as celestiaCatalog } from "./catalog5.js";
import { t as celestia$1 } from "./celestia.js";
//#region src/packs/celestia/index.js
function celestia(group, r, extension) {
	return celestia$1(group, r, extension, { fallback: celestiaCatalog });
}
//#endregion
//#region src/packs/celestia/runtime.js
var runtime_default = definePackRuntime({
	key: "celestia",
	kinds: [defineRuntime({
		kind: "celestia",
		render: celestia,
		camera: { rig: "aura" }
	})]
});
//#endregion
export { runtime_default as default };
