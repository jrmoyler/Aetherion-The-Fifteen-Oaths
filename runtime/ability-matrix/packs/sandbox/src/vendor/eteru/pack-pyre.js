/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { r as pyreHold } from "./flames.js";
import { t as pyreCatalog } from "./catalog8.js";
import { t as mythos } from "./mythos.js";
//#region src/packs/pyre/index.js
function pyre(group, r) {
	if (!r.score) r = {
		...r,
		score: pyreCatalog()[r.variant || 0].score
	};
	const tick = mythos(group, r, { culture: 1 });
	const pause = pyreHold(r.variant);
	if (!pause) return tick;
	const [stop, hold] = pause;
	return (time, wx, wz) => {
		const x = time / r.duration;
		const frozen = x > stop && x < stop + hold;
		const t = x < stop ? x : frozen ? stop : stop + (x - stop - hold) * (1 - stop) / (1 - stop - hold);
		const drift = frozen ? 1 - .97 * Math.sin(Math.PI * (x - stop) / hold) : 1;
		tick(t * r.duration, (wx || 0) * drift, (wz || 0) * drift);
	};
}
//#endregion
//#region src/packs/pyre/runtime.js
var runtime_default = definePackRuntime({
	key: "pyre",
	kinds: [defineRuntime({
		kind: "pyre",
		render: pyre,
		look: { fiery: true },
		camera: { rig: "flame" }
	})]
});
//#endregion
export { runtime_default as default };
