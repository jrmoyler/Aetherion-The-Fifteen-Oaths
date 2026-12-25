/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/shared/spiritTechniques.js
function gestureWindows(r, fallback) {
	const score = (r.spiritScore || (fallback ? fallback()[r.variant % 100].spiritScore : "")).split(" ").filter(Boolean);
	return score.map((token, i) => {
		const [, onset, shape, rotation] = token.match(/^(\d+)([a-z]+)([-+]\d+)?$/);
		const start = +onset * .01;
		const next = i === score.length - 1 ? 1 : +score[i + 1].slice(0, 2) * .01;
		return {
			start,
			shape,
			rotation: Number(rotation) || 0,
			span: Math.min(1 - start, Math.max(.33, next - start + .2))
		};
	});
}
//#endregion
export { gestureWindows as t };
