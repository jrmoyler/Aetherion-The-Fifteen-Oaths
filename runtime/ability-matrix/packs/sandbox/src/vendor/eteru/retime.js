/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/engine/retime.js
function map(s, u, axis) {
	if (!s.phaseTiming?.length || u <= 0 || u >= 1) return u;
	let a = 0, b = 0;
	for (const point of s.phaseTiming) {
		const x = point[axis], y = point[1 - axis];
		if (u === x) return y;
		if (u < x) return b + (y - b) * (u - a) / (x - a);
		a = x;
		b = y;
	}
	return b + (1 - b) * (u - a) / (1 - a);
}
const onRoll = (s, p) => map(s, p, 0);
const inSource = (s, p) => map(s, p, 1);
function sourceSeconds(s, seconds, rate = s.rate) {
	if (!s.phaseTiming?.length || seconds <= 0) return seconds;
	const total = s.duration / ((rate ?? 1) * (s.energy ?? 1));
	const turns = seconds / total;
	const n = Math.floor(turns);
	if (n > 0 && !(s.repeat ?? s.loop)) return seconds;
	return total * (n + inSource(s, turns - n));
}
//#endregion
export { onRoll as n, sourceSeconds as r, inSource as t };
