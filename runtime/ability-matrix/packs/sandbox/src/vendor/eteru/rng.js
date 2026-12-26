/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/core/rng.js
function lcg(seed) {
	let s = seed >>> 0;
	return () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296;
}
const generator = lcg;
function randomFloats(length, next) {
	const data = new Float32Array(Math.max(0, length));
	for (let i = 0; i < data.length; i++) data[i] = next();
	return data;
}
function rewindableLcg(seed) {
	const stream = {
		key: seed >>> 0,
		next: () => (stream.key = lcgStep(stream.key) >>> 0) / 4294967296
	};
	return stream;
}
function jumpGenerator(seed, squarings) {
	let mult = 1664525, offset = 1013904223;
	for (let i = 0; i < squarings; i++) {
		offset = Math.imul(mult + 1, offset);
		mult = Math.imul(mult, mult);
	}
	return lcg(Math.imul(mult, seed >>> 0) + offset >>> 0);
}
function lcgBytes(seed) {
	let s = seed >>> 0;
	return () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) >>> 24;
}
function lcgStep(seed) {
	return Math.imul(seed, 1664525) + 1013904223 | 0;
}
function mulberry32(seed) {
	let s = seed | 0;
	return () => {
		s = s + 1831565813 | 0;
		let t = Math.imul(s ^ s >>> 15, 1 | s);
		t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}
//#endregion
export { lcgStep as a, rewindableLcg as c, lcgBytes as i, jumpGenerator as n, mulberry32 as o, lcg as r, randomFloats as s, generator as t };
