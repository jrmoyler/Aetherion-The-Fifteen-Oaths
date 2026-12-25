/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { f as kindOf } from "./registry.js";
//#region src/engine/events/index.js
const memo = /* @__PURE__ */ new WeakMap();
const quiet = Object.freeze([]);
function contacts(s) {
	if (!s || s.main === false || s.shieldMode === "still") return quiet;
	const old = memo.get(s);
	if (old) return old;
	let events;
	if (Array.isArray(s.contacts)) events = s.contacts.map((e) => e.type === "wave" && s.cine ? {
		...e,
		shock: true
	} : e);
	else if (Number.isFinite(s.impactAt)) events = [{
		at: s.impactAt,
		type: "impact",
		span: .25,
		power: 1
	}];
	else events = kindOf(s.kind).contacts?.(s) || quiet;
	const list = events.length ? events.filter((e) => Number.isFinite(e.at) && e.at >= 0 && e.at < 1 && e.power > 0).map((e) => ({
		...e,
		x: e.x || 0,
		y: e.y || 0,
		span: e.span || .25
	})).sort((a, b) => a.at - b.at) : quiet;
	memo.set(s, list);
	return list;
}
//#endregion
//#region src/engine/cameraFrames.js
const { sin, cos, PI, tan, hypot } = Math;
function orbitFrame(targetY, elevation, distance, azimuth, lens = 38, targetX = 0) {
	const radius = distance * cos(elevation);
	return {
		eye: [
			targetX + radius * sin(azimuth),
			targetY + distance * sin(elevation),
			radius * cos(azimuth)
		],
		aim: [
			targetX,
			targetY,
			0
		],
		lens,
		bank: 0,
		rush: 0,
		half: distance * tan(lens * PI / 360)
	};
}
function railFrame(aim, yaw, height, radius, lens) {
	return {
		eye: [
			aim[0] + radius * sin(yaw),
			aim[1] + height,
			aim[2] + radius * cos(yaw)
		],
		aim,
		lens,
		bank: 0,
		half: hypot(height, radius) * tan(lens * PI / 360),
		rush: 0
	};
}
function setFrameMotion(frame, bank = 0, rush = 0) {
	frame.bank = bank;
	frame.rush = rush;
	return frame;
}
//#endregion
export { contacts as i, railFrame as n, setFrameMotion as r, orbitFrame as t };
