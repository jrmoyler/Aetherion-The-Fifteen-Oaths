/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/engine/events/flames.js
const stages = {
	pyre: [
		[0, .392],
		[.126, .463],
		[.29, .49],
		[.531, .469]
	],
	ritual: [
		[0, .516],
		[.185, .553],
		[.387, .505],
		[.627, .373]
	],
	mythos: [
		[0, .435],
		[.155, .485],
		[.338, .517],
		[.579, .421]
	]
};
const spellSchedule = (kind) => stages[kind] || stages.mythos;
function pyreHold(variant) {
	return variant >= 50 && variant <= 59 ? [.365 + .017 * (variant - 50), .21] : null;
}
const chainDelay = .23;
const gateContact = .55;
//#endregion
export { spellSchedule as i, gateContact as n, pyreHold as r, chainDelay as t };
