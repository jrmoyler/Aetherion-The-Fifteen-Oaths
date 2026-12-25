/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { t as hueOf } from "./color.js";
//#region src/engine/flat/portal.js
const { sin, cos, max, min } = Math;
function disc(ctx, x, y, r, color, alpha) {
	ctx.save();
	const g = ctx.createRadialGradient(x, y, 0, x, y, r);
	g.addColorStop(0, color);
	g.addColorStop(1, color + "00");
	ctx.globalAlpha *= min(1, alpha);
	ctx.fillStyle = g;
	ctx.fillRect(x - r, y - r, r * 2, r * 2);
	ctx.restore();
}
function drawPortal(ctx, s, t, wx, image, slit = false) {
	const pic = image("cut_" + (slit ? 2501 : 859) + "_" + s.realm);
	const p = t / s.duration, open = s.loop ? 1 : min(1, p / .25, (1 - p) / .25), h = 8.98 / s.size;
	ctx.save();
	ctx.translate(0, 2.68 / s.size);
	ctx.scale(max(.002, open) * s.aperture, 1);
	if (pic) {
		const shift = hueOf(s.colors[1]) - hueOf(slit ? "#7855fc" : "#3886ff");
		ctx.save();
		ctx.scale(1, -1);
		if (Math.abs(shift) > 1) ctx.filter = "hue-rotate(" + shift + "deg)";
		ctx.drawImage(pic, -h * 390 / 920, -h * .5, h * 780 / 920, h);
		ctx.restore();
	} else disc(ctx, 0, 0, 2.9, s.colors[1], .7);
	const density = (s.lod > 1 ? 68 : 168) * s.density;
	ctx.globalCompositeOperation = "lighter";
	for (let bucket = 0; bucket < 6; bucket++) {
		ctx.strokeStyle = bucket % 3 ? s.colors[1] : s.colors[2];
		ctx.globalAlpha = (.28 + .078 * bucket) * open;
		ctx.lineWidth = bucket === 0 ? .018 : .011;
		ctx.beginPath();
		for (let i = bucket; i < density; i += 6) {
			const a = 2.4 * i + t * (.45 + .03 * (i % 9)), u = (i * .373 + t * .48) % 1;
			const r = (slit ? 1.12 : 1.75) + u * u * (.5 + s.turbulence * .83);
			const x = cos(a) * r * (slit ? .84 : .99) + .047 * wx * u * u, y = sin(a) * r * (slit ? 1.75 : 1.34) - .47;
			const l = .091 * (1 - u);
			ctx.moveTo(x, y);
			ctx.lineTo(x + l * sin(a), y - l * cos(a));
		}
		ctx.stroke();
	}
	ctx.globalAlpha = .13 * open;
	ctx.fillStyle = s.colors[2];
	for (let i = 0; i < 80; i++) {
		const a = i * 2.39 + t * .19, r = .08 + (i * .35 + t * .16) % 1 * 1.12 * (s.depth ?? 1);
		ctx.fillRect(sin(a) * r, cos(a) * r - .31, .018, .018);
	}
	ctx.restore();
}
const portalFlat = (ctx, s, t, wx, wz, kit) => drawPortal(ctx, s, t, wx, kit.picture);
const riftFlat = (ctx, s, t, wx, wz, kit) => drawPortal(ctx, s, t, wx, kit.picture, true);
//#endregion
export { disc, drawPortal, portalFlat, riftFlat };
