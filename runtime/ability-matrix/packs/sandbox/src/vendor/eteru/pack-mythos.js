/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { t as mythosCatalog } from "./catalog6.js";
import { t as mythos$1 } from "./mythos.js";
//#region src/packs/mythos/index.js
function mythos(group, r) {
	return mythos$1(group, r, { fallback: mythosCatalog });
}
//#endregion
//#region src/packs/mythos/runtime.js
var runtime_default = definePackRuntime({
	key: "mythos",
	kinds: [defineRuntime({
		kind: "mythos",
		render: mythos,
		camera: { rig: "force" }
	})]
});
//#endregion
export { runtime_default as default };
