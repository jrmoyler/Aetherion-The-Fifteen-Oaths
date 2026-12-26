/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { n as sculpt, t as roughBody } from "./sculpt.js";
import * as T from "three";
//#region src/reactions/shoreMask.js
function shoreOffset(shore) {
	return shore + 1.6 * shore ** 3;
}
function waterWeight(x, z, shore) {
	if (shore <= -1) return 0;
	if (shore >= 1) return 1;
	const depth = shoreOffset(shore) - x + .074 * Math.sin(6 * z) + .045 * Math.sin(15 * z);
	const f = Math.min(1, Math.max(0, .5 + depth / .18));
	return f * f * (3 - 2 * f);
}
function shoreSectors(shore, compact) {
	const n = compact ? 4 : 16;
	return Array.from({ length: n }, (_, i) => {
		const angle = Math.PI * 2 * (i + .5) / n;
		const wet = waterWeight(Math.cos(angle) * .77, Math.sin(angle) * .77, shore);
		return {
			angle,
			wet,
			dry: 1 - wet
		};
	});
}
//#endregion
//#region src/shared/fractureBed.js
const { cos, sin, PI } = Math;
function layout(count, seed, shore) {
	const rows = [];
	for (let i = 0; i < count; i++) {
		const angle = i * 2.39996 + seed * .27;
		const dx = cos(angle), dz = sin(angle);
		const bank = shore === null ? 1 : 1 - waterWeight(.77 * dx, .77 * dz, shore);
		if (bank < .01) continue;
		rows.push({
			i,
			angle,
			dx,
			dz,
			bank,
			weight: .5 + .5 * sin(37.1 * i + seed),
			width: .32 + .14 * cos(i * 83),
			slope: sin(i * 53.41)
		});
	}
	return {
		rows,
		seed,
		shore
	};
}
function fractureBed(group, r) {
	const { start, batch, fine, glow, shade } = sculpt(group, r);
	const n = fine ? 63 : 26;
	const slabs = batch(roughBody(0, r.id, .27), "dark", n);
	const fissures = batch(new T.OctahedronGeometry(1), "plasma", n);
	const spray = batch(roughBody(0, r.seed, .28), "basalt", n);
	let profile, empty = false;
	return (age, p, x, z, scale) => {
		start(age, p);
		if (age < 0 && empty) return;
		slabs.begin();
		fissures.begin();
		spray.begin();
		empty = age < 0;
		if (empty) return;
		const shore = r.reaction === "shore" && Number.isFinite(r.shore) ? r.shore : null;
		if (!profile || profile.seed !== r.seed || profile.shore !== shore) profile = layout(n, r.seed, shore);
		const radius = scale * (1 - Math.exp(-age * 8.6));
		const heat = 1 - T.MathUtils.smoothstep(age, .24, 1.93);
		const lift = age * 6 * Math.exp(-age * 5);
		shade.add(x, .048, z, 7 * radius, 6 * radius, 1, -PI / 2);
		glow.add(x, .11, z, 4 * radius * heat, 4 * radius * heat, 1, -PI / 2);
		for (const { i, angle, dx, dz, bank, weight, width, slope } of profile.rows) {
			const d = radius * (.54 + weight * 1.77), size = width * radius * bank;
			const tilt = (.15 + .72 * lift) * slope;
			const u = x + d * dx, v = z + d * dz;
			slabs.add(u, .06 + size * (.32 + lift), v, size * 1.52, size * .68, size, i * .18, -angle, tilt);
			fissures.add(u, .089, v, size * 2.5, size * .31 * heat, size * .47, 0, -angle, .05);
			const h = age * (3 + 5 * weight - 7.5 * age);
			if (h > 0) spray.add(x + (d + age * 2.1) * dx, h * scale, z + (d + age * 2.1) * dz, size * .33, size * .48, size * .53, angle + age * 7, i, age * 4);
		}
	};
}
//#endregion
export { shoreOffset as n, shoreSectors as r, fractureBed as t };
