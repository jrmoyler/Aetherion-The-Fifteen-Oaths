/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/packs/bolide/motion.js
const { sin, cos, PI } = Math, tau = PI * 2;
const unit = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => x * x * (3 - 2 * x);
const family = (s) => Math.floor(s.variant / 5);
function flights(s) {
	const { hit, count, spread, pace } = s.cine, side = s.variant % 5, type = family(s);
	const paths = [{
		hit,
		x: 0,
		z: 0,
		radius: s.cine.radius,
		roll: 0,
		sign: 0
	}];
	for (let i = 1; i < count; i++) {
		const u = i / (count - 1), angle = u * tau + .3 * side;
		let x = spread * cos(angle), z = spread * sin(angle), delay = (i - 1) * pace;
		let radius = s.cine.radius * (.31 + .22 * (1 - u));
		const sign = i % 2 ? 1 : -1;
		switch (type) {
			case 2:
				radius = s.cine.radius * (i === 1 ? .92 : .69);
				x = sign * spread * (i === 1 ? 1 : .7);
				z = i > 2 ? 1.41 : 0;
				delay = i * pace;
				break;
			case 4:
				if (side === 1) {
					x = (u - .56) * spread * 2;
					z = x * .44;
				}
				if (side === 2) {
					x *= u;
					z *= u;
				}
				if (side === 3) delay = 0;
				break;
			case 5:
				radius = .26;
				delay = i % 2 * pace;
				break;
			case 6:
				x = sign * (.62 + u * spread);
				z = .94 * cos(4 * angle + 1.4);
				break;
			case 7:
				x *= .67;
				z *= .67;
				delay = pace * i;
				break;
		}
		paths.push({
			hit: hit + delay + (type === 2 ? 0 : .027),
			x,
			z,
			radius,
			roll: angle,
			sign
		});
	}
	return paths;
}
function headAt(s, p, body, out = []) {
	const { height, launch, hit: mainHit, radius, drift, curve, spin } = s.cine;
	const { x = 0, z = 0, hit = mainHit, radius: R = radius, roll = 0, sign = 0 } = body || {};
	const prep = unit(p / launch);
	const f = unit((p - launch) / (hit - launch)), drop = f * f * (1.15 - .15 * f);
	const air = sin(PI * f), phase = spin * f + roll;
	let px = drift * (1 - drop) + curve * air, py = height - 1.6 * prep * prep - (height - 1.6 - R * .83) * drop;
	let pz = -1 + drop + .72 * air * sin(3 * f);
	const type = family(s);
	if (type === 2) {
		px += 1.46 * air * cos(phase);
		pz += 1.6 * air * sin(phase);
	}
	if (type === 3) {
		px += 1.3 * air * cos(phase);
		pz += 1.2 * air * sin(phase);
	}
	if (type === 5) {
		px += .82 * air * sin(phase);
		pz += .6 * air * cos(phase);
	}
	if (type === 6) {
		px += 1.28 * air * sin(phase);
		pz += .26 * air * cos(phase);
	}
	if (type === 7) pz += 1.55 * air * cos(phase);
	if (sign) if (type === 4) {
		const split = smooth(unit((p - launch - .125) / .18));
		px += split * (x + sign * air);
		pz += split * (z + sin(phase) * air);
	} else if (type === 5) {
		const rad = 2.16 * (1 - drop);
		px += x * drop + rad * cos(phase + 2 * p);
		pz += z * drop + rad * sin(phase + 2 * p);
		py += rad * .45 * cos(phase + 2 * p);
	} else if (type === 2) {
		px += x + sign * 1.85 * (1 - drop);
		pz += z;
	} else {
		px += x + sign * air * 2.7;
		pz += z + (1 - drop) * 1.5 * sin(phase);
	}
	if (p > hit) py -= Math.min(2, (p - hit) * 94);
	out[0] = px;
	out[1] = py;
	out[2] = pz;
	return out;
}
//#endregion
export { unit as i, flights as n, headAt as r, family as t };
