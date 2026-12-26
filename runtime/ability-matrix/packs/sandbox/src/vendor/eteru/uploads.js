/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/combat/uploads.js
function uploadPrefix(attribute, count) {
	if (!count) return;
	attribute.clearUpdateRanges();
	if (count < attribute.count) attribute.addUpdateRange(0, count * attribute.itemSize);
	attribute.needsUpdate = true;
}
//#endregion
export { uploadPrefix as t };
