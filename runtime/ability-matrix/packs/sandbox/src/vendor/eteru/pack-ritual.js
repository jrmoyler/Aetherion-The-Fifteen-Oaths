/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { t as ritualCatalog } from "./catalog11.js";
import { t as mythos } from "./mythos.js";
//#region src/packs/ritual/index.js
function ritual(group, r) {
	if (!r.score) r = {
		...r,
		score: ritualCatalog()[r.variant || 0].score
	};
	const variant = r.variant ?? 0;
	return mythos(group, {
		...r,
		inscription: [
			5 + variant % 5,
			(variant % 2 ? 1 : -1) * (.18 + .056 * (variant % 6)),
			Math.floor(variant / 5)
		]
	}, { culture: 2 });
}
//#endregion
//#region src/packs/ritual/runtime.js
var runtime_default = definePackRuntime({
	key: "ritual",
	kinds: [defineRuntime({
		kind: "ritual",
		render: ritual,
		camera: {
			rig: "sigil",
			shot: "rise"
		}
	})]
});
//#endregion
export { runtime_default as default };
