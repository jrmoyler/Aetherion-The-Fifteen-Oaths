/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/engine/impactMotion.js
const { sin, cos, hypot, exp, min, max, PI } = Math;
const tau = 2 * PI;
const clamp = (u) => min(1, max(0, u));
const ease = (t, a, b) => {
	const u = clamp((t - a) / (b - a));
	return u * u * (3 - 2 * u);
};
const travelGain = (s) => {
	const k = (s.travel ?? .74) / .74;
	return k <= 1 ? k : 1 + .55 * (k - 1);
};
function impactMotion(s, phase) {
	const at = s.at ?? .26;
	const t = phase <= at ? .78 * clamp(phase / at) : .78 + 2.22 * clamp((phase - at) / (1 - at));
	const age = max(0, t - .78), snap = ease(t, .77, .78);
	const lift = clamp((t - .08) / .69) ** 2 * (1 - snap);
	const damping = (s.smoothing ?? .68) - .68;
	const recoil = snap * exp(-(5.9 + 3 * damping) * age) * cos(13 * age) * (1 - ease(t, 1.4, 1.92));
	const travel = travelGain(s);
	const fovDeg = (8.5 * lift - 10.7 * recoil) * travel;
	const kick = ease(t, .78, .91) * (1 - ease(t, .91, 1.13));
	const tail = ease(t, .84, .93) * (1 - ease(t, .93, 2.99)) * exp(-1.9 * age);
	const tremor = .012 * lift * sin(tau * 11 * t) + .031 * tail * sin(tau * 7.3 * age);
	const force = (s.shake ?? .54) / .54;
	const sway = (.034 * kick + tremor) * force;
	const heave = (-.084 * kick + tremor * cos(tau * 2.1 * age)) * force;
	const dolly = -.038 * kick * force;
	const pitch = -.033 * recoil * travel + .16 * tremor * force;
	const roll = (.02 * recoil + .26 * tremor) * force;
	const blur = (snap * (1 - ease(t, .82, .96)) + .075 * (ease(t, 1.2, 1.28) * (1 - ease(t, 1.28, 1.45)))) * clamp(s.impactBlur ?? 1);
	return {
		fovDeg,
		shiftM: hypot(sway, heave, dolly),
		blur,
		sway,
		heave,
		dolly,
		pitch,
		roll
	};
}
//#endregion
export { travelGain as n, impactMotion as t };
