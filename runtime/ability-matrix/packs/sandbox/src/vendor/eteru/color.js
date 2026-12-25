/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/core/color.js
const isPalette = (p) => Array.isArray(p) && p.length === 3 && p.every((c) => typeof c === "string" && /^#[a-f0-9]{6}$/i.test(c));
function hueOf(hex) {
	const [r, g, b] = hex.slice(1).match(/../g).map((s) => parseInt(s, 16) / 255).map((v) => v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
	const l = Math.cbrt(.41222 * r + .53633 * g + .05145 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .28172 * g + .62998 * b);
	return Math.round(Math.atan2(.025904 * l + .782772 * m - .808676 * s, 1.977998 * l - 2.428592 * m + .450594 * s) * 180 / Math.PI + 360) % 360;
}
const srgbToLin = (c) => c < .04045 ? c * .0773993808 : (c * .9478672986 + .0521327014) ** 2.4;
const linToSrgb = (c) => c < .0031308 ? c * 12.92 : 1.055 * c ** .41666 - .055;
const hexByte = (c) => Math.max(0, Math.min(255, Math.round(c * 255))).toString(16).padStart(2, "0");
const parseHex = (hex) => {
	const n = parseInt(hex.replace("#", ""), 16);
	return [
		(n >> 16 & 255) / 255,
		(n >> 8 & 255) / 255,
		(n & 255) / 255
	];
};
function rgbToHsl(r, g, b) {
	const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (min + max) / 2;
	let h = 0, s = 0;
	if (min !== max) {
		const d = max - min;
		s = l <= .5 ? d / (max + min) : d / (2 - max - min);
		h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
		h /= 6;
	}
	return [
		h,
		s,
		l
	];
}
function hue2rgb(p, q, t) {
	if (t < 0) t += 1;
	if (t > 1) t -= 1;
	if (t < 1 / 6) return p + (q - p) * 6 * t;
	if (t < .5) return q;
	if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
	return p;
}
function hslToRgb(h, s, l) {
	h = (h % 1 + 1) % 1;
	s = Math.max(0, Math.min(1, s));
	l = Math.max(0, Math.min(1, l));
	if (s === 0) return [
		l,
		l,
		l
	];
	const q = l <= .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
	return [
		hue2rgb(p, q, h + 1 / 3),
		hue2rgb(p, q, h),
		hue2rgb(p, q, h - 1 / 3)
	];
}
function shiftColorHslSrgb(hex, fn) {
	const [r0, g0, b0] = parseHex(hex).map(srgbToLin).map(linToSrgb);
	const [h, s, l] = rgbToHsl(r0, g0, b0);
	const [nh, ns, nl] = fn(h, s, l);
	const [r, g, b] = hslToRgb(nh, ns, nl).map(srgbToLin).map(linToSrgb);
	return "#" + hexByte(r) + hexByte(g) + hexByte(b);
}
function scaleOffsetHsl(hex, scalar, dh, ds, dl) {
	const [sr, sg, sb] = parseHex(hex);
	let r = srgbToLin(sr) * scalar, g = srgbToLin(sg) * scalar, b = srgbToLin(sb) * scalar;
	const [h, s, l] = rgbToHsl(r, g, b);
	[r, g, b] = hslToRgb(h + dh, s + ds, l + dl);
	return "#" + hexByte(linToSrgb(r)) + hexByte(linToSrgb(g)) + hexByte(linToSrgb(b));
}
//#endregion
export { shiftColorHslSrgb as i, isPalette as n, scaleOffsetHsl as r, hueOf as t };
