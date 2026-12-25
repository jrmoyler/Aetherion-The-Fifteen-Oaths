/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { t as frontier } from "./frontier.js";
//#region src/packs/frontier/runtime.js
var runtime_default = definePackRuntime({
	key: "frontier",
	kinds: [defineRuntime({
		kind: "frontier",
		render: frontier,
		camera: { rig: "force" }
	})]
});
//#endregion
export { runtime_default as default };
