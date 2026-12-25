/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { t as disposeTree } from "./dispose.js";
import * as T from "three";
import { Quaternion, Vector3 } from "three";
//#region src/actors/poseCurve.js
const clamp$3 = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const lerp = (a, b, t) => a + (b - a) * t;
function smooth(start, end, value) {
	if (value <= start) return 0;
	if (value >= end) return 1;
	const u = (value - start) / (end - start);
	return u * u * (3 - 2 * u);
}
function slope(before, after, h0, h1) {
	if (h0 <= 0 || h1 <= 0 || before * after <= 0) return 0;
	const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
	return (w0 + w1) / (w0 * h0 / before + w1 * h1 / after);
}
function poseSegment(left, start, end, right, u) {
	const h = end - start;
	const s = u * u * (3 - 2 * u), a = h * u * (1 - u) * (1 - u), b = h * u * u * (1 - u);
	return (p0, p1, p2, p3) => {
		if (p1 === p2) return p1;
		const span = p2 - p1;
		return p1 + s * span + a * slope(p1 - p0, span, start - left, h) - b * slope(span, p3 - p2, h, right - end);
	};
}
//#endregion
//#region src/actors/keyframes.js
const { PI: PI$2 } = Math;
const BASE_READY = {
	pelvis: [
		0,
		.18,
		0
	],
	spine: [
		.08,
		-.1,
		0
	],
	chest: [
		.06,
		-.14,
		0
	],
	neck: [
		-.06,
		.06,
		0
	],
	head: [
		-.04,
		.08,
		0
	],
	shoulderR: [
		0,
		0,
		-.08
	],
	upperArmR: [
		-.38,
		-.18,
		-.28
	],
	forearmR: [
		-.78,
		0,
		0
	],
	handR: [
		.12,
		0,
		0
	],
	shoulderL: [
		0,
		0,
		.08
	],
	upperArmL: [
		-.45,
		.22,
		.32
	],
	forearmL: [
		-.95,
		0,
		0
	],
	handL: [
		0,
		0,
		0
	],
	thighR: [
		-.22,
		-.1,
		-.06
	],
	shinR: [
		.38,
		0,
		0
	],
	footR: [
		-.14,
		0,
		0
	],
	thighL: [
		.16,
		.08,
		.06
	],
	shinL: [
		.24,
		0,
		0
	],
	footL: [
		-.32,
		0,
		0
	]
};
const KF_BANKS = {
	sword_horizontal_slash: [
		{
			t: 0,
			offset: [
				0,
				-.06,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .24,
			offset: [
				.05,
				-.1,
				-.08
			],
			rot: [
				0,
				-.75,
				0
			],
			bones: {
				...BASE_READY,
				chest: [
					.14,
					-.55,
					.06
				],
				head: [
					-.08,
					.52,
					0
				],
				upperArmR: [
					-.2,
					-.45,
					-1.25
				],
				forearmR: [
					-.45,
					0,
					-.25
				],
				handR: [
					.2,
					-.3,
					.4
				],
				upperArmL: [
					-.75,
					.5,
					.45
				],
				forearmL: [
					-.85,
					0,
					0
				],
				thighR: [
					-.35,
					-.2,
					-.12
				],
				shinR: [
					.58,
					0,
					0
				],
				thighL: [
					.28,
					.12,
					.1
				],
				shinL: [
					.35,
					0,
					0
				]
			}
		},
		{
			t: .48,
			offset: [
				0,
				-.08,
				.26
			],
			rot: [
				0,
				.55,
				0
			],
			bones: {
				...BASE_READY,
				chest: [
					.22,
					.62,
					-.08
				],
				head: [
					-.12,
					-.48,
					0
				],
				upperArmR: [
					-1.38,
					.68,
					-.42
				],
				forearmR: [
					-.18,
					0,
					.12
				],
				handR: [
					.05,
					.55,
					1.25
				],
				upperArmL: [
					.35,
					.1,
					.55
				],
				forearmL: [
					-.65,
					0,
					0
				],
				thighR: [
					.34,
					0,
					-.08
				],
				shinR: [
					.22,
					0,
					0
				],
				thighL: [
					-.48,
					.1,
					.08
				],
				shinL: [
					.62,
					0,
					0
				]
			}
		},
		{
			t: .75,
			offset: [
				-.06,
				-.07,
				.22
			],
			rot: [
				0,
				.82,
				0
			],
			bones: {
				...BASE_READY,
				chest: [
					.16,
					.72,
					-.05
				],
				head: [
					-.08,
					-.58,
					0
				],
				upperArmR: [
					-1.12,
					1.15,
					-.2
				],
				forearmR: [
					-.32,
					0,
					0
				],
				handR: [
					.15,
					.4,
					1.35
				],
				upperArmL: [
					.42,
					-.15,
					.58
				],
				forearmL: [
					-.7,
					0,
					0
				],
				thighR: [
					.28,
					0,
					-.08
				],
				shinR: [
					.26,
					0,
					0
				],
				thighL: [
					-.42,
					.1,
					.08
				],
				shinL: [
					.52,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.04,
				.1
			],
			rot: [
				0,
				.12,
				0
			],
			bones: BASE_READY
		}
	],
	sword_overhead_cleave: [
		{
			t: 0,
			offset: [
				0,
				-.04,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .26,
			offset: [
				0,
				.14,
				-.12
			],
			rot: [
				0,
				.05,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.18,
					0,
					0
				],
				chest: [
					-.22,
					0,
					0
				],
				head: [
					.18,
					0,
					0
				],
				upperArmR: [
					-2.65,
					-.12,
					-.22
				],
				forearmR: [
					-.55,
					0,
					0
				],
				handR: [
					-.35,
					0,
					0
				],
				upperArmL: [
					-2.55,
					.22,
					.18
				],
				forearmL: [
					-.58,
					0,
					0
				],
				thighR: [
					-.18,
					0,
					-.06
				],
				shinR: [
					.3,
					0,
					0
				],
				thighL: [
					.14,
					0,
					.06
				],
				shinL: [
					.2,
					0,
					0
				]
			}
		},
		{
			t: .52,
			offset: [
				0,
				-.24,
				.34
			],
			rot: [
				0,
				.08,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.34,
					.12,
					0
				],
				chest: [
					.42,
					.16,
					0
				],
				head: [
					-.42,
					-.12,
					0
				],
				upperArmR: [
					-.65,
					.18,
					-.14
				],
				forearmR: [
					-.22,
					0,
					0
				],
				handR: [
					.55,
					0,
					0
				],
				upperArmL: [
					-.62,
					-.18,
					.16
				],
				forearmL: [
					-.25,
					0,
					0
				],
				thighR: [
					-.56,
					-.08,
					-.08
				],
				shinR: [
					.82,
					0,
					0
				],
				footR: [
					-.24,
					0,
					0
				],
				thighL: [
					.45,
					.08,
					.08
				],
				shinL: [
					.38,
					0,
					0
				],
				footL: [
					-.42,
					0,
					0
				]
			}
		},
		{
			t: .78,
			offset: [
				0,
				-.18,
				.28
			],
			rot: [
				0,
				.04,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.22,
					.06,
					0
				],
				chest: [
					.24,
					.08,
					0
				],
				head: [
					-.24,
					-.06,
					0
				],
				upperArmR: [
					-.55,
					.1,
					-.18
				],
				forearmR: [
					-.42,
					0,
					0
				],
				handR: [
					.38,
					0,
					0
				],
				upperArmL: [
					-.52,
					-.1,
					.22
				],
				forearmL: [
					-.48,
					0,
					0
				],
				thighR: [
					-.42,
					-.06,
					-.06
				],
				shinR: [
					.62,
					0,
					0
				],
				thighL: [
					.32,
					.06,
					.06
				],
				shinL: [
					.32,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.04,
				.12
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	sword_rising_cut: [
		{
			t: 0,
			offset: [
				0,
				-.06,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .24,
			offset: [
				-.08,
				-.28,
				-.05
			],
			rot: [
				0,
				.45,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.36,
					.22,
					.1
				],
				chest: [
					.32,
					.34,
					.1
				],
				head: [
					-.36,
					-.25,
					0
				],
				upperArmR: [
					.35,
					.35,
					-.55
				],
				forearmR: [
					-.48,
					0,
					0
				],
				handR: [
					.2,
					.2,
					-.4
				],
				upperArmL: [
					-.55,
					-.2,
					.45
				],
				forearmL: [
					-.85,
					0,
					0
				],
				thighR: [
					-.68,
					0,
					-.12
				],
				shinR: [
					1.08,
					0,
					0
				],
				thighL: [
					.22,
					0,
					.12
				],
				shinL: [
					.72,
					0,
					0
				]
			}
		},
		{
			t: .5,
			offset: [
				.06,
				.38,
				.24
			],
			rot: [
				0,
				-.48,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.22,
					-.24,
					-.08
				],
				chest: [
					-.26,
					-.32,
					-.1
				],
				head: [
					.22,
					.32,
					0
				],
				upperArmR: [
					-2.55,
					-.35,
					-.42
				],
				forearmR: [
					-.15,
					0,
					0
				],
				handR: [
					-.25,
					-.3,
					.4
				],
				upperArmL: [
					.28,
					.2,
					.52
				],
				forearmL: [
					-.55,
					0,
					0
				],
				thighR: [
					-.12,
					0,
					-.08
				],
				shinR: [
					.22,
					0,
					0
				],
				thighL: [
					.24,
					0,
					.08
				],
				shinL: [
					.34,
					0,
					0
				]
			}
		},
		{
			t: .8,
			offset: [
				0,
				.08,
				.16
			],
			rot: [
				0,
				-.18,
				0
			],
			bones: {
				...BASE_READY,
				upperArmR: [
					-1.85,
					-.2,
					-.35
				],
				forearmR: [
					-.45,
					0,
					0
				],
				thighR: [
					-.34,
					0,
					-.08
				],
				shinR: [
					.58,
					0,
					0
				],
				thighL: [
					.22,
					0,
					.08
				],
				shinL: [
					.4,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.04,
				.08
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	sword_combo_3hit: [
		{
			t: 0,
			offset: [
				0,
				-.06,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .14,
			offset: [
				.05,
				-.08,
				.1
			],
			rot: [
				0,
				-.6,
				0
			],
			bones: {
				...BASE_READY,
				chest: [
					.16,
					-.45,
					0
				],
				upperArmR: [
					-.45,
					-.45,
					-1.1
				],
				forearmR: [
					-.35,
					0,
					0
				],
				handR: [
					.15,
					0,
					.5
				]
			}
		},
		{
			t: .28,
			offset: [
				0,
				-.1,
				.24
			],
			rot: [
				0,
				.65,
				0
			],
			bones: {
				...BASE_READY,
				chest: [
					.24,
					.62,
					0
				],
				upperArmR: [
					-1.32,
					.95,
					-.35
				],
				forearmR: [
					-.22,
					0,
					0
				],
				handR: [
					.12,
					.4,
					1.1
				]
			}
		},
		{
			t: .44,
			offset: [
				-.06,
				-.12,
				.34
			],
			rot: [
				0,
				.95,
				0
			],
			bones: {
				...BASE_READY,
				chest: [
					.2,
					.75,
					-.12
				],
				upperArmR: [
					-1.15,
					1.25,
					-.18
				],
				forearmR: [
					-.4,
					0,
					0
				],
				handR: [
					.1,
					.3,
					-1.2
				]
			}
		},
		{
			t: .58,
			offset: [
				.04,
				-.08,
				.46
			],
			rot: [
				0,
				-.55,
				0
			],
			bones: {
				...BASE_READY,
				chest: [
					.18,
					-.52,
					.1
				],
				upperArmR: [
					-1.42,
					-.55,
					-.95
				],
				forearmR: [
					-.2,
					0,
					0
				],
				handR: [
					.1,
					-.3,
					-.8
				]
			}
		},
		{
			t: .72,
			offset: [
				0,
				.16,
				.52
			],
			rot: [
				0,
				.05,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.18,
					0,
					0
				],
				chest: [
					-.22,
					0,
					0
				],
				upperArmR: [
					-2.62,
					-.1,
					-.22
				],
				forearmR: [
					-.5,
					0,
					0
				],
				upperArmL: [
					-2.45,
					.2,
					.2
				],
				forearmL: [
					-.55,
					0,
					0
				]
			}
		},
		{
			t: .84,
			offset: [
				0,
				-.24,
				.68
			],
			rot: [
				0,
				.1,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.38,
					.12,
					0
				],
				chest: [
					.44,
					.16,
					0
				],
				head: [
					-.42,
					-.1,
					0
				],
				upperArmR: [
					-.62,
					.15,
					-.16
				],
				forearmR: [
					-.2,
					0,
					0
				],
				handR: [
					.58,
					0,
					0
				],
				upperArmL: [
					-.58,
					-.15,
					.18
				],
				forearmL: [
					-.22,
					0,
					0
				],
				thighR: [
					-.58,
					0,
					-.08
				],
				shinR: [
					.88,
					0,
					0
				],
				thighL: [
					.48,
					0,
					.08
				],
				shinL: [
					.4,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.05,
				.45
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	sword_thrust: [
		{
			t: 0,
			offset: [
				0,
				-.05,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .24,
			offset: [
				0,
				-.12,
				-.18
			],
			rot: [
				0,
				-.55,
				0
			],
			bones: {
				...BASE_READY,
				chest: [
					.12,
					-.48,
					0
				],
				head: [
					-.06,
					.48,
					0
				],
				upperArmR: [
					.28,
					-.18,
					-.45
				],
				forearmR: [
					-1.35,
					0,
					0
				],
				handR: [
					.85,
					0,
					0
				],
				upperArmL: [
					-.95,
					.28,
					.25
				],
				forearmL: [
					-.45,
					0,
					0
				],
				thighR: [
					-.12,
					0,
					-.08
				],
				shinR: [
					.36,
					0,
					0
				],
				thighL: [
					.22,
					0,
					.08
				],
				shinL: [
					.45,
					0,
					0
				]
			}
		},
		{
			t: .48,
			offset: [
				0,
				-.18,
				.48
			],
			rot: [
				0,
				-.32,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.26,
					-.2,
					0
				],
				chest: [
					.32,
					-.28,
					0
				],
				head: [
					-.28,
					.38,
					0
				],
				upperArmR: [
					-1.48,
					-.12,
					-.08
				],
				forearmR: [
					-.08,
					0,
					0
				],
				handR: [
					1.38,
					0,
					0
				],
				upperArmL: [
					.45,
					.18,
					.42
				],
				forearmL: [
					-.48,
					0,
					0
				],
				thighR: [
					.52,
					0,
					-.08
				],
				shinR: [
					.12,
					0,
					0
				],
				thighL: [
					-.68,
					0,
					.08
				],
				shinL: [
					.82,
					0,
					0
				]
			}
		},
		{
			t: .78,
			offset: [
				0,
				-.12,
				.38
			],
			rot: [
				0,
				-.2,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.18,
					-.12,
					0
				],
				chest: [
					.2,
					-.18,
					0
				],
				head: [
					-.18,
					.24,
					0
				],
				upperArmR: [
					-1.28,
					-.1,
					-.12
				],
				forearmR: [
					-.22,
					0,
					0
				],
				handR: [
					1.15,
					0,
					0
				],
				thighR: [
					.38,
					0,
					-.08
				],
				shinR: [
					.22,
					0,
					0
				],
				thighL: [
					-.52,
					0,
					.08
				],
				shinL: [
					.65,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.05,
				.16
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	boot_slide_brake: [
		{
			t: 0,
			offset: [
				0,
				-.04,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .32,
			offset: [
				0,
				-.24,
				.14
			],
			rot: [
				0,
				.38,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.22,
					.22,
					-.08
				],
				chest: [
					-.24,
					.26,
					-.08
				],
				head: [
					.26,
					-.32,
					0
				],
				upperArmR: [
					.42,
					-.15,
					-.55
				],
				forearmR: [
					-.38,
					0,
					0
				],
				handR: [
					.25,
					0,
					0
				],
				upperArmL: [
					-.82,
					.18,
					.52
				],
				forearmL: [
					-.42,
					0,
					0
				],
				thighR: [
					-.78,
					-.15,
					-.12
				],
				shinR: [
					.98,
					0,
					0
				],
				footR: [
					.22,
					0,
					0
				],
				thighL: [
					.44,
					.12,
					.14
				],
				shinL: [
					.36,
					0,
					0
				],
				footL: [
					-.35,
					0,
					0
				]
			}
		},
		{
			t: .75,
			offset: [
				0,
				-.2,
				.22
			],
			rot: [
				0,
				.32,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.14,
					.18,
					-.06
				],
				chest: [
					-.16,
					.22,
					-.06
				],
				head: [
					.18,
					-.24,
					0
				],
				upperArmR: [
					.25,
					-.18,
					-.45
				],
				forearmR: [
					-.5,
					0,
					0
				],
				upperArmL: [
					-.65,
					.22,
					.42
				],
				forearmL: [
					-.65,
					0,
					0
				],
				thighR: [
					-.62,
					-.1,
					-.1
				],
				shinR: [
					.82,
					0,
					0
				],
				thighL: [
					.32,
					.1,
					.1
				],
				shinL: [
					.35,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.06,
				.22
			],
			rot: [
				0,
				.1,
				0
			],
			bones: BASE_READY
		}
	],
	guard_raise: [
		{
			t: 0,
			offset: [
				0,
				-.04,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .25,
			offset: [
				0,
				-.14,
				-.04
			],
			rot: [
				0,
				-.18,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.16,
					-.12,
					0
				],
				chest: [
					.18,
					-.16,
					0
				],
				head: [
					-.12,
					.18,
					0
				],
				upperArmR: [
					-1.08,
					.42,
					-.28
				],
				forearmR: [
					-1.18,
					.22,
					.38
				],
				handR: [
					.15,
					.3,
					.45
				],
				upperArmL: [
					-1.12,
					-.42,
					.26
				],
				forearmL: [
					-1.15,
					-.18,
					-.32
				],
				thighR: [
					-.36,
					-.1,
					-.1
				],
				shinR: [
					.58,
					0,
					0
				],
				thighL: [
					.28,
					.1,
					.1
				],
				shinL: [
					.42,
					0,
					0
				]
			}
		},
		{
			t: .82,
			offset: [
				0,
				-.14,
				-.04
			],
			rot: [
				0,
				-.18,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.16,
					-.12,
					0
				],
				chest: [
					.18,
					-.16,
					0
				],
				head: [
					-.12,
					.18,
					0
				],
				upperArmR: [
					-1.08,
					.42,
					-.28
				],
				forearmR: [
					-1.18,
					.22,
					.38
				],
				handR: [
					.15,
					.3,
					.45
				],
				upperArmL: [
					-1.12,
					-.42,
					.26
				],
				forearmL: [
					-1.15,
					-.18,
					-.32
				],
				thighR: [
					-.36,
					-.1,
					-.1
				],
				shinR: [
					.58,
					0,
					0
				],
				thighL: [
					.28,
					.1,
					.1
				],
				shinL: [
					.42,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.05,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	staff_cast_beam: [
		{
			t: 0,
			offset: [
				0,
				-.04,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .22,
			offset: [
				0,
				-.08,
				-.06
			],
			rot: [
				0,
				-.25,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.08,
					-.18,
					0
				],
				chest: [
					-.08,
					-.2,
					0
				],
				head: [
					.06,
					.22,
					0
				],
				upperArmR: [
					-1.35,
					-.12,
					-.25
				],
				forearmR: [
					-.55,
					0,
					0
				],
				handR: [
					.42,
					0,
					0
				],
				upperArmL: [
					-1.25,
					.25,
					.22
				],
				forearmL: [
					-.45,
					0,
					0
				],
				thighR: [
					.24,
					0,
					-.08
				],
				shinR: [
					.28,
					0,
					0
				],
				thighL: [
					-.32,
					0,
					.08
				],
				shinL: [
					.42,
					0,
					0
				]
			}
		},
		{
			t: .45,
			offset: [
				0,
				-.12,
				-.12
			],
			rot: [
				0,
				-.18,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.14,
					-.12,
					0
				],
				chest: [
					-.16,
					-.16,
					0
				],
				head: [
					.14,
					.18,
					0
				],
				upperArmR: [
					-1.58,
					-.05,
					-.12
				],
				forearmR: [
					-.15,
					0,
					0
				],
				handR: [
					.88,
					0,
					0
				],
				upperArmL: [
					-1.48,
					.32,
					.14
				],
				forearmL: [
					-.18,
					0,
					0
				],
				thighR: [
					.32,
					0,
					-.1
				],
				shinR: [
					.34,
					0,
					0
				],
				thighL: [
					-.42,
					0,
					.1
				],
				shinL: [
					.56,
					0,
					0
				]
			}
		},
		{
			t: .84,
			offset: [
				0,
				-.12,
				-.14
			],
			rot: [
				0,
				-.16,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.12,
					-.1,
					0
				],
				chest: [
					-.14,
					-.14,
					0
				],
				head: [
					.12,
					.16,
					0
				],
				upperArmR: [
					-1.54,
					-.05,
					-.14
				],
				forearmR: [
					-.18,
					0,
					0
				],
				handR: [
					.85,
					0,
					0
				],
				upperArmL: [
					-1.42,
					.3,
					.16
				],
				forearmL: [
					-.22,
					0,
					0
				],
				thighR: [
					.3,
					0,
					-.1
				],
				shinR: [
					.34,
					0,
					0
				],
				thighL: [
					-.4,
					0,
					.1
				],
				shinL: [
					.54,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.05,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	staff_slam_ground: [
		{
			t: 0,
			offset: [
				0,
				-.04,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .28,
			offset: [
				0,
				.22,
				-.08
			],
			rot: [
				0,
				.08,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.2,
					0,
					0
				],
				chest: [
					-.24,
					0,
					0
				],
				head: [
					.18,
					0,
					0
				],
				upperArmR: [
					-2.58,
					-.12,
					-.22
				],
				forearmR: [
					-.45,
					0,
					0
				],
				handR: [
					.35,
					0,
					0
				],
				upperArmL: [
					-2.35,
					.22,
					.2
				],
				forearmL: [
					-.48,
					0,
					0
				],
				thighR: [
					-.28,
					0,
					-.08
				],
				shinR: [
					.44,
					0,
					0
				],
				thighL: [
					.12,
					0,
					.08
				],
				shinL: [
					.28,
					0,
					0
				]
			}
		},
		{
			t: .52,
			offset: [
				0,
				-.3,
				.2
			],
			rot: [
				0,
				.04,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.36,
					.08,
					0
				],
				chest: [
					.4,
					.1,
					0
				],
				head: [
					-.36,
					-.08,
					0
				],
				upperArmR: [
					-.85,
					.14,
					-.18
				],
				forearmR: [
					-.28,
					0,
					0
				],
				handR: [
					.15,
					0,
					0
				],
				upperArmL: [
					-.8,
					.12,
					.24
				],
				forearmL: [
					-.32,
					0,
					0
				],
				thighR: [
					-.72,
					0,
					-.12
				],
				shinR: [
					1.15,
					0,
					0
				],
				footR: [
					-.32,
					0,
					0
				],
				thighL: [
					.44,
					0,
					.12
				],
				shinL: [
					.48,
					0,
					0
				],
				footL: [
					-.48,
					0,
					0
				]
			}
		},
		{
			t: .8,
			offset: [
				0,
				-.24,
				.18
			],
			rot: [
				0,
				.02,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.22,
					.05,
					0
				],
				chest: [
					.24,
					.06,
					0
				],
				head: [
					-.22,
					-.05,
					0
				],
				upperArmR: [
					-.75,
					.1,
					-.2
				],
				forearmR: [
					-.42,
					0,
					0
				],
				handR: [
					.18,
					0,
					0
				],
				thighR: [
					-.56,
					0,
					-.1
				],
				shinR: [
					.88,
					0,
					0
				],
				thighL: [
					.32,
					0,
					.1
				],
				shinL: [
					.42,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.05,
				.06
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	aerial_dive_cast: [
		{
			t: 0,
			offset: [
				0,
				-.08,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: {
				...BASE_READY,
				thighR: [
					-.48,
					0,
					-.08
				],
				shinR: [
					.78,
					0,
					0
				],
				thighL: [
					-.4,
					0,
					.08
				],
				shinL: [
					.68,
					0,
					0
				]
			}
		},
		{
			t: .32,
			offset: [
				0,
				1.65,
				.2
			],
			rot: [
				.18,
				0,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.25,
					0,
					0
				],
				chest: [
					-.28,
					0,
					0
				],
				head: [
					.24,
					0,
					0
				],
				upperArmR: [
					-2.62,
					-.18,
					-.32
				],
				forearmR: [
					-.32,
					0,
					0
				],
				handR: [
					.25,
					0,
					0
				],
				upperArmL: [
					-2.25,
					.28,
					.35
				],
				forearmL: [
					-.45,
					0,
					0
				],
				thighR: [
					-.55,
					0,
					-.12
				],
				shinR: [
					1.15,
					0,
					0
				],
				thighL: [
					.22,
					0,
					.12
				],
				shinL: [
					.65,
					0,
					0
				]
			}
		},
		{
			t: .56,
			offset: [
				0,
				.95,
				.45
			],
			rot: [
				.58,
				0,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.24,
					0,
					0
				],
				chest: [
					.28,
					0,
					0
				],
				head: [
					-.45,
					0,
					0
				],
				upperArmR: [
					-1.35,
					.12,
					-.22
				],
				forearmR: [
					-.18,
					0,
					0
				],
				handR: [
					.85,
					0,
					0
				],
				upperArmL: [
					.38,
					.18,
					.45
				],
				forearmL: [
					-.48,
					0,
					0
				],
				thighR: [
					.18,
					0,
					-.1
				],
				shinR: [
					.45,
					0,
					0
				],
				thighL: [
					-.42,
					0,
					.1
				],
				shinL: [
					.75,
					0,
					0
				]
			}
		},
		{
			t: .72,
			offset: [
				0,
				-.34,
				.62
			],
			rot: [
				.08,
				0,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.42,
					.1,
					0
				],
				chest: [
					.44,
					.12,
					0
				],
				head: [
					-.44,
					-.1,
					0
				],
				upperArmR: [
					-.78,
					.15,
					-.18
				],
				forearmR: [
					-.25,
					0,
					0
				],
				handR: [
					.65,
					0,
					0
				],
				upperArmL: [
					-.55,
					-.15,
					.32
				],
				forearmL: [
					-.55,
					0,
					0
				],
				thighR: [
					-.82,
					0,
					-.14
				],
				shinR: [
					1.28,
					0,
					0
				],
				thighL: [
					.46,
					0,
					.14
				],
				shinL: [
					.62,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.08,
				.52
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	stagger_knockback: [
		{
			t: 0,
			offset: [
				0,
				-.04,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .25,
			offset: [
				0,
				-.08,
				-.45
			],
			rot: [
				-.26,
				.22,
				.08
			],
			bones: {
				...BASE_READY,
				spine: [
					-.36,
					.18,
					.08
				],
				chest: [
					-.42,
					.24,
					.12
				],
				head: [
					-.28,
					-.18,
					.14
				],
				upperArmR: [
					-.45,
					-.35,
					-.95
				],
				forearmR: [
					-.4,
					0,
					0
				],
				handR: [
					0,
					0,
					0
				],
				upperArmL: [
					-.52,
					.35,
					.92
				],
				forearmL: [
					-.45,
					0,
					0
				],
				thighR: [
					-.32,
					0,
					-.12
				],
				shinR: [
					.48,
					0,
					0
				],
				thighL: [
					.28,
					0,
					.12
				],
				shinL: [
					.38,
					0,
					0
				]
			}
		},
		{
			t: .62,
			offset: [
				0,
				-.12,
				-.62
			],
			rot: [
				-.14,
				.12,
				.04
			],
			bones: {
				...BASE_READY,
				spine: [
					-.18,
					.1,
					0
				],
				chest: [
					-.22,
					.14,
					0
				],
				head: [
					.12,
					-.12,
					0
				],
				upperArmR: [
					-.35,
					-.25,
					-.55
				],
				forearmR: [
					-.65,
					0,
					0
				],
				upperArmL: [
					-.4,
					.25,
					.58
				],
				forearmL: [
					-.72,
					0,
					0
				],
				thighR: [
					-.42,
					0,
					-.1
				],
				shinR: [
					.62,
					0,
					0
				],
				thighL: [
					.32,
					0,
					.1
				],
				shinL: [
					.45,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.05,
				-.48
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	staff_thrust_fire: [
		{
			t: 0,
			offset: [
				0,
				-.04,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: {
				...BASE_READY,
				upperArmR: [
					-.52,
					-.18,
					-.32
				],
				forearmR: [
					-.9,
					0,
					0
				],
				handR: [
					-.22,
					0,
					0
				]
			}
		},
		{
			t: .16,
			offset: [
				0,
				-.1,
				-.16
			],
			rot: [
				0,
				-.34,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.08,
					-.22,
					0
				],
				chest: [
					.06,
					-.28,
					0
				],
				head: [
					-.04,
					.34,
					0
				],
				upperArmR: [
					.22,
					-.22,
					-.36
				],
				forearmR: [
					-1.38,
					0,
					0
				],
				handR: [
					.98,
					0,
					0
				],
				upperArmL: [
					-.85,
					.32,
					.28
				],
				forearmL: [
					-.62,
					0,
					0
				],
				thighR: [
					-.22,
					0,
					-.08
				],
				shinR: [
					.42,
					0,
					0
				],
				thighL: [
					.22,
					0,
					.08
				],
				shinL: [
					.44,
					0,
					0
				]
			}
		},
		{
			t: .38,
			offset: [
				0,
				-.15,
				.36
			],
			rot: [
				0,
				-.14,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.22,
					-.12,
					0
				],
				chest: [
					.24,
					-.18,
					0
				],
				head: [
					-.22,
					.28,
					0
				],
				upperArmR: [
					-1.52,
					-.06,
					-.08
				],
				forearmR: [
					-.08,
					0,
					0
				],
				handR: [
					1.42,
					0,
					0
				],
				upperArmL: [
					.42,
					.18,
					.44
				],
				forearmL: [
					-.52,
					0,
					0
				],
				thighR: [
					.44,
					0,
					-.08
				],
				shinR: [
					.18,
					0,
					0
				],
				thighL: [
					-.58,
					0,
					.08
				],
				shinL: [
					.74,
					0,
					0
				]
			}
		},
		{
			t: .72,
			offset: [
				0,
				-.1,
				.24
			],
			rot: [
				0,
				-.1,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.12,
					-.1,
					0
				],
				chest: [
					.14,
					-.12,
					0
				],
				head: [
					-.12,
					.2,
					0
				],
				upperArmR: [
					-1.36,
					-.08,
					-.14
				],
				forearmR: [
					-.22,
					0,
					0
				],
				handR: [
					1.15,
					0,
					0
				],
				upperArmL: [
					.22,
					.2,
					.38
				],
				forearmL: [
					-.68,
					0,
					0
				],
				thighR: [
					.3,
					0,
					-.08
				],
				shinR: [
					.24,
					0,
					0
				],
				thighL: [
					-.42,
					0,
					.08
				],
				shinL: [
					.54,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.04,
				.08
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	hex_shield_sprint: [
		{
			t: 0,
			offset: [
				0,
				-.04,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .25,
			offset: [
				0,
				-.1,
				.04
			],
			rot: [
				.02,
				.14,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.14,
					.12,
					0
				],
				chest: [
					.1,
					.14,
					-.03
				],
				head: [
					-.14,
					-.18,
					0
				],
				upperArmL: [
					-1.15,
					-.35,
					.18
				],
				forearmL: [
					-1.1,
					.2,
					-.22
				],
				handL: [
					.08,
					0,
					-.16
				],
				upperArmR: [
					.55,
					-.1,
					-.32
				],
				forearmR: [
					-.24,
					0,
					0
				],
				handR: [
					-.25,
					0,
					0
				],
				thighR: [
					-.68,
					0,
					-.08
				],
				shinR: [
					.85,
					0,
					0
				],
				thighL: [
					.58,
					0,
					.08
				],
				shinL: [
					.42,
					0,
					0
				]
			}
		},
		{
			t: .5,
			offset: [
				0,
				-.08,
				.08
			],
			rot: [
				.03,
				.16,
				-.02
			],
			bones: {
				...BASE_READY,
				spine: [
					.16,
					.14,
					0
				],
				chest: [
					.12,
					.16,
					-.04
				],
				head: [
					-.16,
					-.2,
					0
				],
				upperArmL: [
					-1.18,
					-.36,
					.2
				],
				forearmL: [
					-1.12,
					.22,
					-.24
				],
				handL: [
					.08,
					0,
					-.16
				],
				upperArmR: [
					.62,
					-.1,
					-.34
				],
				forearmR: [
					-.22,
					0,
					0
				],
				handR: [
					-.28,
					0,
					0
				],
				thighR: [
					.58,
					0,
					-.08
				],
				shinR: [
					.38,
					0,
					0
				],
				thighL: [
					-.72,
					0,
					.08
				],
				shinL: [
					.88,
					0,
					0
				]
			}
		},
		{
			t: .75,
			offset: [
				0,
				-.1,
				.06
			],
			rot: [
				.02,
				.12,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.14,
					.12,
					0
				],
				chest: [
					.1,
					.14,
					-.03
				],
				head: [
					-.14,
					-.18,
					0
				],
				upperArmL: [
					-1.15,
					-.35,
					.18
				],
				forearmL: [
					-1.1,
					.2,
					-.22
				],
				handL: [
					.08,
					0,
					-.16
				],
				upperArmR: [
					.55,
					-.1,
					-.32
				],
				forearmR: [
					-.24,
					0,
					0
				],
				handR: [
					-.25,
					0,
					0
				],
				thighR: [
					-.64,
					0,
					-.08
				],
				shinR: [
					.82,
					0,
					0
				],
				thighL: [
					.55,
					0,
					.08
				],
				shinL: [
					.4,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.04,
				.02
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	beam_duck_evade: [
		{
			t: 0,
			offset: [
				0,
				-.04,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .18,
			offset: [
				0,
				-.34,
				.12
			],
			rot: [
				.14,
				.2,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.44,
					.14,
					-.06
				],
				chest: [
					.42,
					.18,
					-.06
				],
				head: [
					-.48,
					-.2,
					.06
				],
				upperArmR: [
					.32,
					-.15,
					-.46
				],
				forearmR: [
					-.42,
					0,
					0
				],
				upperArmL: [
					-.72,
					.22,
					.44
				],
				forearmL: [
					-.75,
					0,
					0
				],
				thighR: [
					-.92,
					-.1,
					-.14
				],
				shinR: [
					1.35,
					0,
					0
				],
				thighL: [
					.36,
					.1,
					.14
				],
				shinL: [
					.68,
					0,
					0
				]
			}
		},
		{
			t: .36,
			offset: [
				0,
				-.52,
				.28
			],
			rot: [
				.18,
				.28,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.58,
					.18,
					-.08
				],
				chest: [
					.52,
					.22,
					-.08
				],
				head: [
					-.65,
					-.28,
					.08
				],
				upperArmR: [
					.48,
					-.15,
					-.55
				],
				forearmR: [
					-.35,
					0,
					0
				],
				handR: [
					-.2,
					0,
					0
				],
				upperArmL: [
					-.78,
					.26,
					.52
				],
				forearmL: [
					-.65,
					0,
					0
				],
				thighR: [
					-1.18,
					-.12,
					-.16
				],
				shinR: [
					1.65,
					0,
					0
				],
				footR: [
					.22,
					0,
					0
				],
				thighL: [
					.48,
					.12,
					.18
				],
				shinL: [
					.85,
					0,
					0
				],
				footL: [
					-.38,
					0,
					0
				]
			}
		},
		{
			t: .68,
			offset: [
				0,
				-.3,
				.36
			],
			rot: [
				.08,
				.2,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.32,
					.12,
					-.04
				],
				chest: [
					.28,
					.16,
					-.04
				],
				head: [
					-.34,
					-.18,
					.04
				],
				upperArmR: [
					.25,
					-.16,
					-.42
				],
				forearmR: [
					-.52,
					0,
					0
				],
				upperArmL: [
					-.62,
					.22,
					.4
				],
				forearmL: [
					-.78,
					0,
					0
				],
				thighR: [
					-.74,
					-.1,
					-.12
				],
				shinR: [
					1.05,
					0,
					0
				],
				thighL: [
					.32,
					.1,
					.12
				],
				shinL: [
					.48,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.08,
				.32
			],
			rot: [
				0,
				.08,
				0
			],
			bones: BASE_READY
		}
	],
	vault_leap_ascend: [
		{
			t: 0,
			offset: [
				0,
				-.05,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .22,
			offset: [
				0,
				-.38,
				-.06
			],
			rot: [
				.12,
				0,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.48,
					0,
					0
				],
				chest: [
					.42,
					0,
					0
				],
				head: [
					-.45,
					0,
					0
				],
				upperArmR: [
					-.45,
					-.1,
					-.22
				],
				forearmR: [
					-.78,
					0,
					0
				],
				upperArmL: [
					-.52,
					.1,
					.25
				],
				forearmL: [
					-.82,
					0,
					0
				],
				thighR: [
					-1.05,
					0,
					-.1
				],
				shinR: [
					1.58,
					0,
					0
				],
				footR: [
					-.38,
					0,
					0
				],
				thighL: [
					-.95,
					0,
					.1
				],
				shinL: [
					1.48,
					0,
					0
				],
				footL: [
					-.35,
					0,
					0
				]
			}
		},
		{
			t: .45,
			offset: [
				0,
				1.25,
				.35
			],
			rot: [
				-.18,
				0,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.22,
					0,
					0
				],
				chest: [
					-.26,
					0,
					0
				],
				head: [
					.22,
					0,
					0
				],
				upperArmR: [
					.72,
					-.18,
					-.55
				],
				forearmR: [
					-.24,
					0,
					0
				],
				handR: [
					-.25,
					0,
					0
				],
				upperArmL: [
					.72,
					.18,
					.55
				],
				forearmL: [
					-.24,
					0,
					0
				],
				thighR: [
					-.38,
					0,
					-.08
				],
				shinR: [
					.62,
					0,
					0
				],
				thighL: [
					.25,
					0,
					.08
				],
				shinL: [
					.35,
					0,
					0
				]
			}
		},
		{
			t: .78,
			offset: [
				0,
				1.55,
				.52
			],
			rot: [
				.05,
				0,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.08,
					0,
					0
				],
				chest: [
					.06,
					0,
					0
				],
				head: [
					-.12,
					0,
					0
				],
				upperArmR: [
					.48,
					-.16,
					-.46
				],
				forearmR: [
					-.42,
					0,
					0
				],
				upperArmL: [
					.48,
					.16,
					.46
				],
				forearmL: [
					-.42,
					0,
					0
				],
				thighR: [
					-.64,
					0,
					-.1
				],
				shinR: [
					1.08,
					0,
					0
				],
				thighL: [
					-.35,
					0,
					.1
				],
				shinL: [
					.78,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				.95,
				.62
			],
			rot: [
				.1,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	aerial_inferno_dive: [
		{
			t: 0,
			offset: [
				0,
				1.35,
				0
			],
			rot: [
				.12,
				0,
				0
			],
			bones: {
				...BASE_READY,
				thighR: [
					-.48,
					0,
					-.08
				],
				shinR: [
					.82,
					0,
					0
				],
				thighL: [
					-.36,
					0,
					.08
				],
				shinL: [
					.68,
					0,
					0
				]
			}
		},
		{
			t: .25,
			offset: [
				0,
				1.75,
				-.1
			],
			rot: [
				.32,
				-.32,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.24,
					-.18,
					0
				],
				chest: [
					-.28,
					-.22,
					0
				],
				head: [
					.24,
					.22,
					0
				],
				upperArmR: [
					-2.45,
					-.2,
					-.32
				],
				forearmR: [
					-.38,
					0,
					0
				],
				handR: [
					.25,
					0,
					0
				],
				upperArmL: [
					-1.85,
					.22,
					.42
				],
				forearmL: [
					-.45,
					0,
					0
				],
				thighR: [
					-.6,
					0,
					-.12
				],
				shinR: [
					1.15,
					0,
					0
				],
				thighL: [
					.18,
					0,
					.12
				],
				shinL: [
					.65,
					0,
					0
				]
			}
		},
		{
			t: .55,
			offset: [
				0,
				.65,
				.42
			],
			rot: [
				.82,
				0,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.24,
					0,
					0
				],
				chest: [
					.28,
					0,
					0
				],
				head: [
					-.68,
					0,
					0
				],
				upperArmR: [
					-1.48,
					-.05,
					-.1
				],
				forearmR: [
					-.08,
					0,
					0
				],
				handR: [
					1.35,
					0,
					0
				],
				upperArmL: [
					.58,
					.18,
					.52
				],
				forearmL: [
					-.38,
					0,
					0
				],
				thighR: [
					.22,
					0,
					-.08
				],
				shinR: [
					.42,
					0,
					0
				],
				thighL: [
					-.35,
					0,
					.08
				],
				shinL: [
					.78,
					0,
					0
				]
			}
		},
		{
			t: .82,
			offset: [
				0,
				.12,
				.55
			],
			rot: [
				.22,
				0,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.32,
					.08,
					0
				],
				chest: [
					.34,
					.1,
					0
				],
				head: [
					-.36,
					-.08,
					0
				],
				upperArmR: [
					-1.12,
					.1,
					-.18
				],
				forearmR: [
					-.24,
					0,
					0
				],
				handR: [
					.92,
					0,
					0
				],
				thighR: [
					-.72,
					0,
					-.12
				],
				shinR: [
					1.18,
					0,
					0
				],
				thighL: [
					.38,
					0,
					.12
				],
				shinL: [
					.55,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.1,
				.55
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	water_serpent_summon: [
		{
			t: 0,
			offset: [
				0,
				-.06,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .22,
			offset: [
				.06,
				-.16,
				-.04
			],
			rot: [
				0,
				-.65,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.18,
					-.32,
					.08
				],
				chest: [
					.2,
					-.45,
					.12
				],
				head: [
					-.14,
					.48,
					0
				],
				upperArmR: [
					-.6,
					-.45,
					-.9
				],
				forearmR: [
					-.45,
					0,
					0
				],
				handR: [
					.25,
					.2,
					.3
				],
				upperArmL: [
					-.85,
					.35,
					.45
				],
				forearmL: [
					-.55,
					0,
					0
				],
				thighR: [
					-.42,
					-.12,
					-.14
				],
				shinR: [
					.68,
					0,
					0
				],
				thighL: [
					.28,
					.1,
					.12
				],
				shinL: [
					.42,
					0,
					0
				]
			}
		},
		{
			t: .52,
			offset: [
				0,
				.14,
				.12
			],
			rot: [
				0,
				.42,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.18,
					.28,
					-.08
				],
				chest: [
					-.24,
					.36,
					-.08
				],
				head: [
					.28,
					-.25,
					0
				],
				upperArmR: [
					-2.35,
					.25,
					-.32
				],
				forearmR: [
					-.28,
					0,
					0
				],
				handR: [
					-.38,
					0,
					0
				],
				upperArmL: [
					-1.95,
					-.32,
					.28
				],
				forearmL: [
					-.35,
					0,
					0
				],
				thighR: [
					.22,
					0,
					-.1
				],
				shinR: [
					.28,
					0,
					0
				],
				thighL: [
					-.36,
					0,
					.1
				],
				shinL: [
					.52,
					0,
					0
				]
			}
		},
		{
			t: .8,
			offset: [
				0,
				.04,
				.1
			],
			rot: [
				0,
				.24,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.08,
					.14,
					0
				],
				chest: [
					-.1,
					.18,
					0
				],
				head: [
					.12,
					-.14,
					0
				],
				upperArmR: [
					-1.95,
					.15,
					-.28
				],
				forearmR: [
					-.42,
					0,
					0
				],
				handR: [
					-.25,
					0,
					0
				],
				upperArmL: [
					-1.52,
					-.2,
					.24
				],
				forearmL: [
					-.52,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.02,
				.04
			],
			rot: [
				0,
				-.04,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.05,
					-.16,
					0
				],
				chest: [
					.04,
					-.22,
					0
				],
				head: [
					-.09,
					.28,
					0
				],
				upperArmR: [
					-1.6,
					0,
					-.05
				],
				forearmR: [
					-.08,
					0,
					0
				],
				handR: [
					1.44,
					0,
					0
				],
				upperArmL: [
					.12,
					.15,
					.26
				],
				forearmL: [
					-.79,
					0,
					0
				]
			}
		}
	],
	singularity_palm_cast: [
		{
			t: 0,
			offset: [
				0,
				.42,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: {
				...BASE_READY,
				upperArmR: [
					-.42,
					-.24,
					-.38
				],
				forearmR: [
					-.95,
					0,
					0
				],
				handR: [
					-.2,
					0,
					0
				],
				thighR: [
					-.28,
					0,
					-.08
				],
				shinR: [
					.48,
					0,
					0
				],
				thighL: [
					-.14,
					0,
					.08
				],
				shinL: [
					.28,
					0,
					0
				]
			}
		},
		{
			t: .2,
			offset: [
				0,
				.48,
				-.04
			],
			rot: [
				0,
				-.12,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.04,
					-.12,
					0
				],
				chest: [
					.04,
					-.16,
					0
				],
				head: [
					-.04,
					.18,
					0
				],
				upperArmL: [
					-.65,
					.4,
					.35
				],
				forearmL: [
					-1.45,
					0,
					0
				],
				handL: [
					-.45,
					0,
					0
				],
				upperArmR: [
					-.42,
					-.26,
					-.4
				],
				forearmR: [
					-.92,
					0,
					0
				],
				handR: [
					-.22,
					0,
					0
				],
				thighR: [
					-.32,
					0,
					-.08
				],
				shinR: [
					.54,
					0,
					0
				],
				thighL: [
					-.16,
					0,
					.08
				],
				shinL: [
					.32,
					0,
					0
				]
			}
		},
		{
			t: .44,
			offset: [
				0,
				.52,
				.14
			],
			rot: [
				0,
				.24,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.08,
					.18,
					0
				],
				chest: [
					.08,
					.24,
					0
				],
				head: [
					-.08,
					-.32,
					0
				],
				upperArmL: [
					-1.54,
					.06,
					.08
				],
				forearmL: [
					-.06,
					0,
					0
				],
				handL: [
					-.85,
					0,
					0
				],
				upperArmR: [
					-.38,
					-.28,
					-.44
				],
				forearmR: [
					-.88,
					0,
					0
				],
				handR: [
					-.25,
					0,
					0
				],
				thighR: [
					-.3,
					0,
					-.1
				],
				shinR: [
					.52,
					0,
					0
				],
				thighL: [
					-.12,
					0,
					.1
				],
				shinL: [
					.26,
					0,
					0
				]
			}
		},
		{
			t: .8,
			offset: [
				0,
				.48,
				.1
			],
			rot: [
				0,
				.18,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.06,
					.14,
					0
				],
				chest: [
					.06,
					.18,
					0
				],
				head: [
					-.06,
					-.24,
					0
				],
				upperArmL: [
					-1.42,
					.08,
					.1
				],
				forearmL: [
					-.14,
					0,
					0
				],
				handL: [
					-.72,
					0,
					0
				],
				upperArmR: [
					-.4,
					-.24,
					-.4
				],
				forearmR: [
					-.9,
					0,
					0
				],
				handR: [
					-.22,
					0,
					0
				],
				thighR: [
					-.28,
					0,
					-.08
				],
				shinR: [
					.48,
					0,
					0
				],
				thighL: [
					-.14,
					0,
					.08
				],
				shinL: [
					.28,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				.32,
				.04
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	twin_vortex_brace: [
		{
			t: 0,
			offset: [
				0,
				-.08,
				0
			],
			rot: [
				0,
				.1,
				0
			],
			bones: BASE_READY
		},
		{
			t: .2,
			offset: [
				0,
				-.18,
				0
			],
			rot: [
				0,
				-.18,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.16,
					0,
					0
				],
				chest: [
					.18,
					-.12,
					0
				],
				head: [
					-.14,
					.12,
					0
				],
				upperArmR: [
					-1.35,
					-.55,
					-.85
				],
				forearmR: [
					-1.45,
					0,
					0
				],
				handR: [
					.2,
					.9,
					.2
				],
				upperArmL: [
					-1.35,
					.55,
					.85
				],
				forearmL: [
					-1.45,
					0,
					0
				],
				thighR: [
					-.45,
					-.15,
					-.24
				],
				shinR: [
					.72,
					0,
					0
				],
				thighL: [
					-.42,
					.15,
					.24
				],
				shinL: [
					.68,
					0,
					0
				]
			}
		},
		{
			t: .42,
			offset: [
				0,
				-.22,
				.16
			],
			rot: [
				0,
				.12,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.24,
					.1,
					0
				],
				chest: [
					.26,
					.14,
					0
				],
				head: [
					-.24,
					-.1,
					0
				],
				upperArmR: [
					-1.18,
					-.48,
					-1.18
				],
				forearmR: [
					-.24,
					0,
					0
				],
				handR: [
					.2,
					1.15,
					.25
				],
				upperArmL: [
					-1.18,
					.48,
					1.18
				],
				forearmL: [
					-.24,
					0,
					0
				],
				thighR: [
					-.52,
					-.15,
					-.26
				],
				shinR: [
					.82,
					0,
					0
				],
				thighL: [
					-.48,
					.15,
					.26
				],
				shinL: [
					.78,
					0,
					0
				]
			}
		},
		{
			t: .78,
			offset: [
				0,
				-.18,
				.12
			],
			rot: [
				0,
				.08,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.18,
					.06,
					0
				],
				chest: [
					.2,
					.08,
					0
				],
				head: [
					-.18,
					-.06,
					0
				],
				upperArmR: [
					-1.12,
					-.42,
					-1.02
				],
				forearmR: [
					-.36,
					0,
					0
				],
				handR: [
					.2,
					1.05,
					.2
				],
				upperArmL: [
					-1.12,
					.42,
					1.02
				],
				forearmL: [
					-.36,
					0,
					0
				],
				thighR: [
					-.46,
					-.12,
					-.22
				],
				shinR: [
					.72,
					0,
					0
				],
				thighL: [
					-.42,
					.12,
					.22
				],
				shinL: [
					.68,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.06,
				.04
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	ultimate_sun_charge: [
		{
			t: 0,
			offset: [
				0,
				-.06,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .25,
			offset: [
				0,
				.08,
				-.12
			],
			rot: [
				0,
				-.32,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.14,
					-.24,
					0
				],
				chest: [
					-.18,
					-.28,
					0
				],
				head: [
					.14,
					.3,
					0
				],
				upperArmR: [
					-2.25,
					-.18,
					-.38
				],
				forearmR: [
					-.65,
					0,
					0
				],
				handR: [
					.25,
					0,
					0
				],
				upperArmL: [
					-1.75,
					.24,
					.32
				],
				forearmL: [
					-.62,
					0,
					0
				],
				thighR: [
					-.28,
					0,
					-.08
				],
				shinR: [
					.44,
					0,
					0
				],
				thighL: [
					.16,
					0,
					.08
				],
				shinL: [
					.32,
					0,
					0
				]
			}
		},
		{
			t: .48,
			offset: [
				0,
				-.08,
				.08
			],
			rot: [
				0,
				-.22,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.06,
					-.16,
					0
				],
				chest: [
					.06,
					-.2,
					0
				],
				head: [
					-.06,
					.24,
					0
				],
				upperArmR: [
					-1.68,
					-.08,
					-.16
				],
				forearmR: [
					-.22,
					0,
					0
				],
				handR: [
					1.15,
					0,
					0
				],
				upperArmL: [
					-1.52,
					.28,
					.18
				],
				forearmL: [
					-.36,
					0,
					0
				],
				thighR: [
					.26,
					0,
					-.1
				],
				shinR: [
					.28,
					0,
					0
				],
				thighL: [
					-.4,
					0,
					.1
				],
				shinL: [
					.54,
					0,
					0
				]
			}
		},
		{
			t: .65,
			offset: [
				0,
				-.12,
				.22
			],
			rot: [
				0,
				-.14,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.14,
					-.12,
					0
				],
				chest: [
					.16,
					-.16,
					0
				],
				head: [
					-.14,
					.24,
					0
				],
				upperArmR: [
					-1.54,
					-.04,
					-.08
				],
				forearmR: [
					-.06,
					0,
					0
				],
				handR: [
					1.48,
					0,
					0
				],
				upperArmL: [
					-1.42,
					.34,
					.14
				],
				forearmL: [
					-.28,
					0,
					0
				],
				thighR: [
					.38,
					0,
					-.1
				],
				shinR: [
					.26,
					0,
					0
				],
				thighL: [
					-.52,
					0,
					.1
				],
				shinL: [
					.68,
					0,
					0
				]
			}
		},
		{
			t: .86,
			offset: [
				0,
				-.12,
				.2
			],
			rot: [
				0,
				-.14,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.12,
					-.12,
					0
				],
				chest: [
					.14,
					-.14,
					0
				],
				head: [
					-.12,
					.22,
					0
				],
				upperArmR: [
					-1.52,
					-.04,
					-.1
				],
				forearmR: [
					-.08,
					0,
					0
				],
				handR: [
					1.44,
					0,
					0
				],
				upperArmL: [
					-1.38,
					.32,
					.16
				],
				forearmL: [
					-.3,
					0,
					0
				],
				thighR: [
					.36,
					0,
					-.1
				],
				shinR: [
					.26,
					0,
					0
				],
				thighL: [
					-.48,
					0,
					.1
				],
				shinL: [
					.64,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.06,
				.1
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	ultimate_cannon_charge: [
		{
			t: 0,
			offset: [
				0,
				-.06,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .28,
			offset: [
				0,
				-.26,
				-.08
			],
			rot: [
				0,
				-.24,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.12,
					-.18,
					0
				],
				chest: [
					.12,
					-.22,
					0
				],
				head: [
					-.1,
					.24,
					0
				],
				upperArmR: [
					-.95,
					-.18,
					-.22
				],
				forearmR: [
					-.85,
					0,
					0
				],
				handR: [
					1.2,
					0,
					0
				],
				upperArmL: [
					-1.12,
					.32,
					.22
				],
				forearmL: [
					-.72,
					0,
					0
				],
				thighR: [
					-.58,
					-.16,
					-.22
				],
				shinR: [
					.92,
					0,
					0
				],
				thighL: [
					-.54,
					.16,
					.22
				],
				shinL: [
					.88,
					0,
					0
				]
			}
		},
		{
			t: .52,
			offset: [
				0,
				-.28,
				-.12
			],
			rot: [
				0,
				-.18,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.08,
					-.16,
					0
				],
				chest: [
					-.1,
					-.2,
					0
				],
				head: [
					.12,
					.26,
					0
				],
				upperArmR: [
					-1.44,
					-.06,
					-.12
				],
				forearmR: [
					-.22,
					0,
					0
				],
				handR: [
					1.42,
					0,
					0
				],
				upperArmL: [
					-1.38,
					.34,
					.14
				],
				forearmL: [
					-.28,
					0,
					0
				],
				thighR: [
					.36,
					-.12,
					-.18
				],
				shinR: [
					.48,
					0,
					0
				],
				thighL: [
					-.6,
					.12,
					.18
				],
				shinL: [
					.88,
					0,
					0
				]
			}
		},
		{
			t: .68,
			offset: [
				0,
				-.28,
				-.14
			],
			rot: [
				0,
				-.16,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.14,
					-.14,
					0
				],
				chest: [
					-.16,
					-.18,
					0
				],
				head: [
					.18,
					.26,
					0
				],
				upperArmR: [
					-1.56,
					-.02,
					-.1
				],
				forearmR: [
					-.06,
					0,
					0
				],
				handR: [
					1.52,
					0,
					0
				],
				upperArmL: [
					-1.48,
					.36,
					.12
				],
				forearmL: [
					-.18,
					0,
					0
				],
				thighR: [
					.42,
					-.12,
					-.18
				],
				shinR: [
					.44,
					0,
					0
				],
				thighL: [
					-.64,
					.12,
					.18
				],
				shinL: [
					.92,
					0,
					0
				]
			}
		},
		{
			t: .88,
			offset: [
				0,
				-.26,
				-.18
			],
			rot: [
				0,
				-.14,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					-.16,
					-.12,
					0
				],
				chest: [
					-.18,
					-.16,
					0
				],
				head: [
					.2,
					.24,
					0
				],
				upperArmR: [
					-1.58,
					-.02,
					-.1
				],
				forearmR: [
					-.06,
					0,
					0
				],
				handR: [
					1.5,
					0,
					0
				],
				upperArmL: [
					-1.46,
					.34,
					.14
				],
				forearmL: [
					-.2,
					0,
					0
				],
				thighR: [
					.4,
					-.12,
					-.18
				],
				shinR: [
					.44,
					0,
					0
				],
				thighL: [
					-.62,
					.12,
					.18
				],
				shinL: [
					.9,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.12,
				-.06
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	sky_evade_leap: [
		{
			t: 0,
			offset: [
				0,
				-.06,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .18,
			offset: [
				0,
				-.38,
				-.04
			],
			rot: [
				.14,
				0,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.52,
					0,
					0
				],
				chest: [
					.44,
					0,
					0
				],
				head: [
					-.48,
					0,
					0
				],
				upperArmR: [
					.52,
					-.22,
					-.38
				],
				forearmR: [
					-.42,
					0,
					0
				],
				handR: [
					-.25,
					0,
					0
				],
				upperArmL: [
					.52,
					.22,
					.38
				],
				forearmL: [
					-.45,
					0,
					0
				],
				thighR: [
					-1.12,
					0,
					-.1
				],
				shinR: [
					1.65,
					0,
					0
				],
				thighL: [
					-1.02,
					0,
					.1
				],
				shinL: [
					1.56,
					0,
					0
				]
			}
		},
		{
			t: .42,
			offset: [
				0,
				1.45,
				.28
			],
			rot: [
				-.24,
				.16,
				.08
			],
			bones: {
				...BASE_READY,
				spine: [
					-.22,
					.1,
					0
				],
				chest: [
					-.28,
					.12,
					0
				],
				head: [
					.32,
					-.12,
					0
				],
				upperArmR: [
					.82,
					-.25,
					-.75
				],
				forearmR: [
					-.25,
					0,
					0
				],
				handR: [
					-.2,
					0,
					0
				],
				upperArmL: [
					.72,
					.25,
					.85
				],
				forearmL: [
					-.28,
					0,
					0
				],
				thighR: [
					-.78,
					0,
					-.12
				],
				shinR: [
					1.42,
					0,
					0
				],
				thighL: [
					-.42,
					0,
					.12
				],
				shinL: [
					.95,
					0,
					0
				]
			}
		},
		{
			t: .74,
			offset: [
				0,
				1.68,
				.44
			],
			rot: [
				.06,
				.08,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.12,
					0,
					0
				],
				chest: [
					.1,
					0,
					0
				],
				head: [
					-.18,
					0,
					0
				],
				upperArmR: [
					-1.12,
					-.12,
					-.24
				],
				forearmR: [
					-.36,
					0,
					0
				],
				handR: [
					.62,
					0,
					0
				],
				upperArmL: [
					-.85,
					.2,
					.38
				],
				forearmL: [
					-.42,
					0,
					0
				],
				thighR: [
					-.58,
					0,
					-.1
				],
				shinR: [
					1.02,
					0,
					0
				],
				thighL: [
					.18,
					0,
					.1
				],
				shinL: [
					.58,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				1.2,
				.5
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		}
	],
	ambush_staff_point: [
		{
			t: 0,
			offset: [
				0,
				-.04,
				-.32
			],
			rot: [
				0,
				-.1,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.14,
					-.1,
					0
				],
				chest: [
					.12,
					-.14,
					0
				],
				head: [
					-.1,
					.14,
					0
				],
				upperArmR: [
					-.48,
					-.15,
					-.24
				],
				forearmR: [
					-.95,
					0,
					0
				],
				handR: [
					.35,
					0,
					0
				],
				upperArmL: [
					-.35,
					.15,
					.28
				],
				forearmL: [
					-.85,
					0,
					0
				]
			}
		},
		{
			t: .32,
			offset: [
				0,
				-.04,
				.04
			],
			rot: [
				0,
				-.06,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.04,
					-.18,
					0
				],
				chest: [
					.04,
					-.24,
					0
				],
				head: [
					-.04,
					.24,
					0
				],
				upperArmR: [
					-1.46,
					-.04,
					-.08
				],
				forearmR: [
					-.08,
					0,
					0
				],
				handR: [
					1.36,
					0,
					0
				],
				upperArmL: [
					.22,
					.18,
					.28
				],
				forearmL: [
					-.65,
					0,
					0
				]
			}
		},
		{
			t: .55,
			offset: [
				0,
				-.04,
				.06
			],
			rot: [
				0,
				-.04,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.02,
					-.2,
					0
				],
				chest: [
					.02,
					-.26,
					0
				],
				head: [
					-.02,
					.26,
					0
				],
				upperArmR: [
					-1.54,
					0,
					-.05
				],
				forearmR: [
					-.04,
					0,
					0
				],
				handR: [
					1.46,
					0,
					0
				],
				upperArmL: [
					.24,
					.18,
					.26
				],
				forearmL: [
					-.62,
					0,
					0
				]
			}
		},
		{
			t: .86,
			offset: [
				0,
				-.04,
				.06
			],
			rot: [
				0,
				-.04,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.02,
					-.2,
					0
				],
				chest: [
					.02,
					-.26,
					0
				],
				head: [
					-.02,
					.26,
					0
				],
				upperArmR: [
					-1.52,
					0,
					-.05
				],
				forearmR: [
					-.05,
					0,
					0
				],
				handR: [
					1.44,
					0,
					0
				],
				upperArmL: [
					.22,
					.18,
					.26
				],
				forearmL: [
					-.64,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.04,
				.04
			],
			rot: [
				0,
				-.038,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.03,
					-.2,
					0
				],
				chest: [
					.02,
					-.24,
					0
				],
				head: [
					-.03,
					.26,
					0
				],
				upperArmR: [
					-1.54,
					0,
					-.055
				],
				forearmR: [
					-.075,
					0,
					0
				],
				handR: [
					1.42,
					0,
					0
				],
				upperArmL: [
					.14,
					.23,
					.27
				],
				forearmL: [
					-.85,
					0,
					0
				]
			}
		}
	],
	dodge_roll_counter: [
		{
			t: 0,
			offset: [
				0,
				-.04,
				0
			],
			rot: [
				0,
				0,
				0
			],
			bones: BASE_READY
		},
		{
			t: .22,
			offset: [
				0,
				-.58,
				.06
			],
			rot: [
				.24,
				.95,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.64,
					.18,
					0
				],
				chest: [
					.58,
					.22,
					0
				],
				head: [
					-.62,
					-.24,
					0
				],
				upperArmR: [
					.35,
					-.15,
					-.45
				],
				forearmR: [
					-.45,
					0,
					0
				],
				upperArmL: [
					-.78,
					.25,
					.45
				],
				forearmL: [
					-.75,
					0,
					0
				],
				thighR: [
					-1.24,
					0,
					-.16
				],
				shinR: [
					1.74,
					0,
					0
				],
				thighL: [
					.36,
					0,
					.16
				],
				shinL: [
					.82,
					0,
					0
				]
			}
		},
		{
			t: .42,
			offset: [
				0,
				-.46,
				.12
			],
			rot: [
				.14,
				2.25,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.46,
					-.18,
					0
				],
				chest: [
					.4,
					-.22,
					0
				],
				head: [
					-.48,
					.24,
					0
				],
				upperArmR: [
					.22,
					-.22,
					-.36
				],
				forearmR: [
					-1.18,
					0,
					0
				],
				handR: [
					.85,
					0,
					0
				],
				thighR: [
					-.92,
					0,
					-.14
				],
				shinR: [
					1.42,
					0,
					0
				],
				thighL: [
					.28,
					0,
					.14
				],
				shinL: [
					.7,
					0,
					0
				]
			}
		},
		{
			t: .6,
			offset: [
				0,
				-.14,
				.18
			],
			rot: [
				0,
				PI$2,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.22,
					-.16,
					0
				],
				chest: [
					.24,
					-.22,
					0
				],
				head: [
					-.22,
					.24,
					0
				],
				upperArmR: [
					-1.56,
					-.02,
					-.06
				],
				forearmR: [
					-.04,
					0,
					0
				],
				handR: [
					1.48,
					0,
					0
				],
				upperArmL: [
					.48,
					.18,
					.48
				],
				forearmL: [
					-.48,
					0,
					0
				],
				thighR: [
					.46,
					0,
					-.1
				],
				shinR: [
					.16,
					0,
					0
				],
				thighL: [
					-.62,
					0,
					.1
				],
				shinL: [
					.78,
					0,
					0
				]
			}
		},
		{
			t: .88,
			offset: [
				0,
				-.1,
				.16
			],
			rot: [
				0,
				PI$2,
				0
			],
			bones: {
				...BASE_READY,
				spine: [
					.16,
					-.12,
					0
				],
				chest: [
					.16,
					-.16,
					0
				],
				head: [
					-.16,
					.18,
					0
				],
				upperArmR: [
					-1.52,
					-.04,
					-.08
				],
				forearmR: [
					-.08,
					0,
					0
				],
				handR: [
					1.42,
					0,
					0
				],
				thighR: [
					.38,
					0,
					-.1
				],
				shinR: [
					.22,
					0,
					0
				],
				thighL: [
					-.5,
					0,
					.1
				],
				shinL: [
					.62,
					0,
					0
				]
			}
		},
		{
			t: 1,
			offset: [
				0,
				-.06,
				.14
			],
			rot: [
				0,
				PI$2,
				0
			],
			bones: {
				...BASE_READY,
				upperArmR: [
					-1.48,
					-.04,
					-.08
				],
				forearmR: [
					-.08,
					0,
					0
				],
				handR: [
					1.38,
					0,
					0
				]
			}
		}
	]
};
//#endregion
//#region src/actors/clips.js
const { PI: PI$1, sin: sin$1, cos: cos$1, min, max, abs, exp } = Math;
const TAU = 2 * PI$1;
const smoothstep$1 = (t) => smooth(0, 1, t);
const smootherstep = (t) => {
	const u = clamp$3(t, 0, 1);
	return u * u * u * (u * (u * 6 - 15) + 10);
};
const expDecel = (t) => {
	const u = clamp$3(t, 0, 1);
	return (1 - exp(-5.5 * u)) / (1 - exp(-5.5));
};
Object.freeze([
	"origin",
	"chest",
	"head",
	"hand_L",
	"hand_R",
	"foot_L",
	"foot_R",
	"front_guard",
	"advance_guard",
	"gravity_focus",
	"vortex_guard",
	"weapon_hilt",
	"weapon_base",
	"weapon_mid",
	"weapon_tip",
	"staff_orb"
]);
Object.freeze([
	"silhouette",
	"mannequin",
	"knight",
	"mage",
	"archmage_ivory",
	"archmage_witch",
	"archmage_dusk"
]);
Object.freeze([
	"idle_ready",
	"sword_horizontal_slash",
	"sword_overhead_cleave",
	"sword_rising_cut",
	"sword_combo_3hit",
	"sword_thrust",
	"dash_forward",
	"boot_slide_brake",
	"guard_raise",
	"staff_cast_beam",
	"staff_slam_ground",
	"aerial_dive_cast",
	"dual_beam_clash_hold",
	"stagger_knockback",
	"mage_standoff_breath",
	"staff_thrust_fire",
	"hex_shield_sprint",
	"beam_duck_evade",
	"vault_leap_ascend",
	"aerial_inferno_dive",
	"water_serpent_summon",
	"hover_aura_burst",
	"orbit_chant_poise",
	"aerial_glide_chase",
	"singularity_palm_cast",
	"twin_vortex_brace",
	"ultimate_sun_charge",
	"ultimate_cannon_charge",
	"sky_evade_leap",
	"ambush_staff_point",
	"dodge_roll_counter",
	"unarmed_punch",
	"spinning_kick",
	"bow_draw_release"
]);
const BONE_NAMES = Object.freeze([
	"pelvis",
	"spine",
	"chest",
	"neck",
	"head",
	"shoulderL",
	"upperArmL",
	"forearmL",
	"handL",
	"shoulderR",
	"upperArmR",
	"forearmR",
	"handR",
	"thighL",
	"shinL",
	"footL",
	"thighR",
	"shinR",
	"footR"
]);
const CLIP_PEAKS = Object.freeze({
	idle_ready: .5,
	sword_horizontal_slash: .48,
	sword_overhead_cleave: .52,
	sword_rising_cut: .5,
	sword_combo_3hit: .78,
	sword_thrust: .48,
	dash_forward: .5,
	boot_slide_brake: .4,
	guard_raise: .35,
	staff_cast_beam: .45,
	staff_slam_ground: .52,
	aerial_dive_cast: .72,
	dual_beam_clash_hold: .5,
	stagger_knockback: .25,
	mage_standoff_breath: .5,
	staff_thrust_fire: .38,
	hex_shield_sprint: .5,
	beam_duck_evade: .36,
	vault_leap_ascend: .45,
	aerial_inferno_dive: .55,
	water_serpent_summon: .52,
	hover_aura_burst: .48,
	orbit_chant_poise: .5,
	aerial_glide_chase: .5,
	singularity_palm_cast: .44,
	twin_vortex_brace: .42,
	ultimate_sun_charge: .65,
	ultimate_cannon_charge: .68,
	sky_evade_leap: .42,
	ambush_staff_point: .55,
	dodge_roll_counter: .52,
	unarmed_punch: .43,
	spinning_kick: .5,
	bow_draw_release: .42
});
const LOOP_CLIPS = /* @__PURE__ */ new Set([
	"idle_ready",
	"dual_beam_clash_hold",
	"mage_standoff_breath",
	"hover_aura_burst",
	"orbit_chant_poise",
	"aerial_glide_chase"
]);
function clipPeak(clipName) {
	return CLIP_PEAKS[clipName] ?? .48;
}
function emptyBones() {
	const b = {};
	for (const name of BONE_NAMES) b[name] = [
		0,
		0,
		0
	];
	return b;
}
function cloneKeyPose(k, withBones) {
	if (!withBones) return {
		offset: k.offset,
		rot: k.rot
	};
	const out = {
		t: k.t ?? 0,
		offset: [
			k.offset?.[0] ?? 0,
			k.offset?.[1] ?? 0,
			k.offset?.[2] ?? 0
		],
		rot: [
			k.rot?.[0] ?? 0,
			k.rot?.[1] ?? 0,
			k.rot?.[2] ?? 0
		],
		bones: {}
	};
	for (const name of BONE_NAMES) {
		const src = k.bones?.[name];
		out.bones[name] = [
			src?.[0] ?? 0,
			src?.[1] ?? 0,
			src?.[2] ?? 0
		];
	}
	return out;
}
function sampleCatmullRom(p0, p1, p2, p3, t) {
	const t2 = t * t, t3 = t2 * t;
	return .5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}
function evalPathCatmullRom(path, u) {
	if (!path || !path.length) return null;
	if (path.length === 1) return [
		path[0][0],
		path[0][1],
		path[0][2]
	];
	if (path.length === 2) return [
		lerp(path[0][0], path[1][0], u),
		lerp(path[0][1], path[1][1], u),
		lerp(path[0][2], path[1][2], u)
	];
	const seg = clamp$3(u, 0, 1) * (path.length - 1);
	const i = min(path.length - 2, Math.floor(seg));
	const f = seg - i;
	const p0 = path[max(0, i - 1)], p1 = path[i], p2 = path[i + 1], p3 = path[min(path.length - 1, i + 2)];
	return [
		sampleCatmullRom(p0[0], p1[0], p2[0], p3[0], f),
		sampleCatmullRom(p0[1], p1[1], p2[1], p3[1], f),
		sampleCatmullRom(p0[2], p1[2], p2[2], p3[2], f)
	];
}
function sampleKeyframes(keys, u, withBones) {
	const t = clamp$3(u, 0, 1);
	if (t <= keys[0].t) return cloneKeyPose(keys[0], withBones);
	if (t >= keys[keys.length - 1].t) return cloneKeyPose(keys[keys.length - 1], withBones);
	for (let i = 0; i < keys.length - 1; i++) {
		const k1 = keys[i], k2 = keys[i + 1];
		if (t <= k2.t) {
			const k0 = i > 0 ? keys[i - 1] : k1;
			const k3 = i + 2 < keys.length ? keys[i + 2] : k2;
			const f = clamp$3((t - k1.t) / max(1e-6, k2.t - k1.t), 0, 1);
			const sample = poseSegment(k0.t, k1.t, k2.t, k3.t, f);
			const out = {
				t,
				offset: [
					0,
					0,
					0
				],
				rot: [
					0,
					0,
					0
				]
			};
			for (let c = 0; c < 3; c++) {
				out.offset[c] = sample(k0.offset?.[c] ?? 0, k1.offset?.[c] ?? 0, k2.offset?.[c] ?? 0, k3.offset?.[c] ?? 0);
				out.rot[c] = sample(k0.rot?.[c] ?? 0, k1.rot?.[c] ?? 0, k2.rot?.[c] ?? 0, k3.rot?.[c] ?? 0);
			}
			if (!withBones) return out;
			out.bones = emptyBones();
			for (const name of BONE_NAMES) {
				const b0 = k0.bones?.[name], b1 = k1.bones?.[name], b2 = k2.bones?.[name], b3 = k3.bones?.[name];
				if (b0 || b1 || b2 || b3) for (let c = 0; c < 3; c++) out.bones[name][c] = sample(b0?.[c] ?? 0, b1?.[c] ?? 0, b2?.[c] ?? 0, b3?.[c] ?? 0);
			}
			return out;
		}
	}
	return cloneKeyPose(keys[keys.length - 1], withBones);
}
function completePose(root, bones) {
	for (const name of BONE_NAMES) if (bones[name] === BASE_READY[name]) bones[name] = bones[name].slice();
	root.bones = bones;
	return root;
}
function solveProceduralClip(clip, u, withBones) {
	if (clip === "spinning_kick" || clip === "unarmed_punch") {
		const kick = clip === "spinning_kick";
		const a = clipPeak(clip);
		const power = smoothstep$1(u / a) * (1 - smoothstep$1((u - a) / (1 - a)));
		const turn = kick ? TAU * smoothstep$1((u - .04) / .92) : 0;
		const root = {
			offset: [
				0,
				(kick ? .21 : -.055) * power,
				0
			],
			rot: [
				0,
				turn,
				0
			]
		};
		if (!withBones) return root;
		const bones = { ...BASE_READY };
		bones.spine = [
			(kick ? -.35 : .28) * power,
			(kick ? .32 : -.36) * power,
			.13 * power
		];
		bones.chest = [
			.04,
			-.34 * power,
			0
		];
		bones.head = [
			(kick ? .21 : -.16) * power,
			-.16 * power,
			0
		];
		return completePose(root, bones);
	}
	if (clip === "bow_draw_release") {
		const draw = smoothstep$1(u / .4) * (1 - smoothstep$1((u - .4) / .045));
		const root = {
			offset: [
				0,
				-.045 * draw,
				0
			],
			rot: [
				0,
				0,
				0
			]
		};
		if (!withBones) return root;
		const bones = { ...BASE_READY };
		bones.spine = [
			.05,
			-.12 - .28 * draw,
			0
		];
		bones.head = [
			-.1,
			.22 + .18 * draw,
			0
		];
		bones.upperArmR = [
			-1.42,
			.12,
			-.22
		];
		bones.forearmR = [
			-.18,
			0,
			0
		];
		bones.upperArmL = [
			-1.35,
			.8 * draw,
			.4
		];
		bones.forearmL = [
			-1.8 * draw,
			0,
			0
		];
		return completePose(root, bones);
	}
	if (clip === "idle_ready") {
		const breath = sin$1(u * TAU), sway = sin$1(u * TAU * .5);
		const root = {
			offset: [
				0,
				-.03 + .015 * breath,
				0
			],
			rot: [
				0,
				0,
				0
			]
		};
		if (!withBones) return root;
		const bones = { ...BASE_READY };
		bones.chest = [
			bones.chest[0] + .03 * breath,
			bones.chest[1] + .04 * sway,
			bones.chest[2]
		];
		bones.upperArmR = [
			bones.upperArmR[0] + .04 * breath,
			bones.upperArmR[1],
			bones.upperArmR[2]
		];
		bones.upperArmL = [
			bones.upperArmL[0] + .03 * breath,
			bones.upperArmL[1],
			bones.upperArmL[2]
		];
		bones.head = [
			bones.head[0] - .025 * breath,
			bones.head[1],
			bones.head[2]
		];
		return completePose(root, bones);
	}
	if (clip === "mage_standoff_breath") {
		const breath = sin$1(u * TAU), sway = sin$1(u * TAU * .5);
		const root = {
			offset: [
				0,
				.04 + .03 * breath,
				0
			],
			rot: [
				0,
				0,
				0
			]
		};
		if (!withBones) return root;
		const bones = { ...BASE_READY };
		bones.spine = [
			.06 + .02 * breath,
			-.16,
			0
		];
		bones.chest = [
			.04 + .028 * breath,
			-.18 + .03 * sway,
			0
		];
		bones.head = [
			-.04 - .02 * breath,
			.26,
			0
		];
		bones.upperArmR = [
			-.46 + .035 * breath,
			-.18,
			-.32
		];
		bones.forearmR = [
			-.92,
			0,
			0
		];
		bones.handR = [
			-.28,
			0,
			0
		];
		bones.upperArmL = [
			-.32 + .03 * breath,
			.28,
			.36
		];
		bones.forearmL = [
			-.72 + .04 * breath,
			0,
			.12
		];
		bones.thighR = [
			-.2,
			-.08,
			-.08
		];
		bones.shinR = [
			.34,
			0,
			0
		];
		bones.thighL = [
			.18,
			.08,
			.08
		];
		bones.shinL = [
			.22,
			0,
			0
		];
		return completePose(root, bones);
	}
	if (clip === "dash_forward") {
		const stride = sin$1(u * TAU * 2.5), cosStride = cos$1(u * TAU * 2.5);
		const env = sin$1(PI$1 * clamp$3(u, 0, 1));
		const root = {
			offset: [
				0,
				-.14 * env + .05 * abs(stride) * env,
				0
			],
			rot: [
				.18 * env,
				0,
				0
			]
		};
		if (!withBones) return root;
		const bones = { ...BASE_READY };
		bones.spine = [
			.38 * env,
			.12 * stride,
			0
		];
		bones.chest = [
			.32 * env,
			-.14 * stride,
			0
		];
		bones.head = [
			-.48 * env,
			0,
			0
		];
		bones.upperArmR = [
			.68 * env,
			-.1,
			-.32
		];
		bones.forearmR = [
			-.42,
			0,
			0
		];
		bones.upperArmL = [
			-.85 * stride * env,
			.12,
			.24
		];
		bones.forearmL = [
			-1.05,
			0,
			0
		];
		bones.thighR = [
			-.62 * stride * env,
			0,
			-.06
		];
		bones.shinR = [
			.35 + .48 * max(0, cosStride) * env,
			0,
			0
		];
		bones.thighL = [
			.62 * stride * env,
			0,
			.06
		];
		bones.shinL = [
			.35 + .48 * max(0, -cosStride) * env,
			0,
			0
		];
		return completePose(root, bones);
	}
	if (clip === "dual_beam_clash_hold") {
		const surge = sin$1(u * TAU * 3), tremor = sin$1(u * 29.3) * .025;
		const root = {
			offset: [
				0,
				-.16 + .02 * surge,
				.03 * sin$1(u * TAU * 2)
			],
			rot: [
				0,
				-.15,
				0
			]
		};
		if (!withBones) return root;
		const bones = { ...BASE_READY };
		bones.spine = [
			-.12 + .04 * surge,
			-.14,
			0
		];
		bones.chest = [
			-.14 + .05 * surge,
			-.18,
			tremor
		];
		bones.head = [
			.18,
			.18,
			-tremor
		];
		bones.upperArmR = [
			-1.54 + .05 * surge + tremor,
			-.08,
			-.12
		];
		bones.forearmR = [
			-.16,
			0,
			0
		];
		bones.handR = [
			.88,
			0,
			0
		];
		bones.upperArmL = [
			-1.48 + .05 * surge - tremor,
			.24,
			.14
		];
		bones.forearmL = [
			-.22,
			0,
			0
		];
		bones.thighR = [
			.34,
			0,
			-.12
		];
		bones.shinR = [
			.36,
			0,
			0
		];
		bones.thighL = [
			-.46,
			0,
			.12
		];
		bones.shinL = [
			.62,
			0,
			0
		];
		return completePose(root, bones);
	}
	if (clip === "hover_aura_burst") {
		const env = sin$1(PI$1 * clamp$3(u, 0, 1));
		const flare = smootherstep(clamp$3(u * 1.8, 0, 1)) * smootherstep(clamp$3((1 - u) * 2.4, 0, 1));
		const pulse = sin$1(u * TAU * 2) * .03;
		const root = {
			offset: [
				0,
				.68 * env + pulse,
				0
			],
			rot: [
				-.12 * flare,
				0,
				0
			]
		};
		if (!withBones) return root;
		const bones = { ...BASE_READY };
		bones.spine = [
			-.22 * flare,
			0,
			0
		];
		bones.chest = [
			-.28 * flare,
			0,
			0
		];
		bones.head = [
			.26 * flare,
			0,
			0
		];
		bones.upperArmR = [
			-.45 - .12 * flare,
			-.22 - .18 * flare,
			-.32 - .92 * flare
		];
		bones.forearmR = [
			-.72 + .48 * flare,
			0,
			-.25 * flare
		];
		bones.handR = [
			-.32 * flare,
			0,
			0
		];
		bones.upperArmL = [
			-.45 - .12 * flare,
			.22 + .18 * flare,
			.32 + .92 * flare
		];
		bones.forearmL = [
			-.72 + .48 * flare,
			0,
			.25 * flare
		];
		bones.thighR = [
			-.24 - .3 * env,
			0,
			-.12
		];
		bones.shinR = [
			.42 + .52 * env,
			0,
			0
		];
		bones.thighL = [
			-.16 - .26 * env,
			0,
			.12
		];
		bones.shinL = [
			.34 + .48 * env,
			0,
			0
		];
		return completePose(root, bones);
	}
	if (clip === "orbit_chant_poise") {
		const hover = sin$1(u * TAU), sway = sin$1(u * TAU * .5);
		const root = {
			offset: [
				0,
				.45 + .06 * hover,
				0
			],
			rot: [
				0,
				.04 * sway,
				0
			]
		};
		if (!withBones) return root;
		const bones = { ...BASE_READY };
		bones.spine = [
			.05,
			-.12 + .03 * sway,
			0
		];
		bones.chest = [
			.06 + .02 * hover,
			-.15,
			0
		];
		bones.head = [
			.16 - .02 * hover,
			.22,
			0
		];
		bones.upperArmR = [
			-.78,
			.48,
			-.52
		];
		bones.forearmR = [
			-1.08,
			.35,
			.45
		];
		bones.handR = [
			.22,
			.85,
			.3
		];
		bones.upperArmL = [
			-.85,
			-.32,
			.48
		];
		bones.forearmL = [
			-1.12,
			-.25,
			-.35
		];
		bones.thighR = [
			-.25 + .03 * hover,
			0,
			-.08
		];
		bones.shinR = [
			.48,
			0,
			0
		];
		bones.thighL = [
			-.12 - .02 * hover,
			0,
			.08
		];
		bones.shinL = [
			.28,
			0,
			0
		];
		return completePose(root, bones);
	}
	if (clip === "aerial_glide_chase") {
		const bank = sin$1(u * TAU);
		const flutter = sin$1(u * TAU * 2) * .03;
		const root = {
			offset: [
				0,
				.85 + .06 * sin$1(u * TAU * 2),
				0
			],
			rot: [
				.74,
				.08 * bank,
				.22 * bank
			]
		};
		if (!withBones) return root;
		const bones = { ...BASE_READY };
		bones.spine = [
			.18,
			0,
			0
		];
		bones.chest = [
			.22,
			0,
			0
		];
		bones.head = [
			-.62,
			0,
			-.12 * bank
		];
		bones.upperArmR = [
			.82 + flutter,
			-.14,
			-.28
		];
		bones.forearmR = [
			-.22,
			0,
			0
		];
		bones.handR = [
			-.38,
			0,
			0
		];
		bones.upperArmL = [
			.78 - flutter,
			.14,
			.32
		];
		bones.forearmL = [
			-.28,
			0,
			0
		];
		bones.thighR = [
			.15,
			0,
			-.06
		];
		bones.shinR = [
			.22,
			0,
			0
		];
		bones.thighL = [
			.2,
			0,
			.06
		];
		bones.shinL = [
			.32,
			0,
			0
		];
		return completePose(root, bones);
	}
	if (clip === "ambush_staff_point") {
		const pose = sampleKeyframes(KF_BANKS[clip], u, withBones);
		if (!withBones) return pose;
		const pressure = smoothstep$1(u / .28) * (1 - smoothstep$1((u - .86) / .14));
		const tremor = sin$1(u * TAU * 5.7) + .37 * sin$1(u * TAU * 10.4);
		pose.bones.chest[0] += pressure * (.04 * sin$1(13 * u) + .007 * tremor);
		pose.bones.upperArmR[0] += pressure * (.031 * sin$1(19 * u) + .009 * tremor);
		pose.bones.forearmL[0] -= pressure * (.26 + .13 * sin$1(16 * u));
		pose.bones.head[2] += .085 * pressure * sin$1(6.7 * u);
		return pose;
	}
	const bank = KF_BANKS[clip];
	if (bank) return sampleKeyframes(bank, u, withBones);
	return solveProceduralClip("idle_ready", u, withBones);
}
function sampleClip(clip, u, weapon, withBones) {
	const pose = solveProceduralClip(clip, u, withBones);
	if (!withBones) return pose;
	const { bones } = pose;
	if ((weapon === "staff" || weapon === "crescent_staff" || weapon === "crystal_staff" || weapon === "fern_staff") && (clip === "idle_ready" || clip === "guard_raise" || clip === "dash_forward")) bones.handR[0] -= .55;
	else if (weapon === "greatsword") {
		bones.upperArmL[1] += .28;
		bones.forearmL[0] -= .22;
	} else if (weapon === "spear") bones.handR[0] += .28;
	else if (weapon === "shield") {
		bones.upperArmR[1] += .25;
		bones.forearmR[0] -= .35;
	}
	return pose;
}
function blendPoses(a, b, k) {
	const out = {
		offset: [
			0,
			1,
			2
		].map((i) => lerp(a.offset[i], b.offset[i], k)),
		rot: [
			0,
			1,
			2
		].map((i) => lerp(a.rot[i], b.rot[i], k))
	};
	if (!a.bones) return out;
	out.bones = emptyBones();
	for (const name of BONE_NAMES) for (let i = 0; i < 3; i++) out.bones[name][i] = lerp(a.bones[name][i], b.bones[name][i], k);
	return out;
}
function angleDiff(a, b) {
	return ((b - a + PI$1) % TAU + TAU) % TAU - PI$1;
}
function angleLerp(a, b, t) {
	return a + angleDiff(a, b) * t;
}
function evalClipEase(ease, x) {
	const u = clamp$3(x, 0, 1);
	if (ease === "linear") return u;
	if (ease === "in") return u * u * u;
	if (ease === "out") return 1 - (1 - u) ** 3;
	if (ease === "exp") return expDecel(u);
	return smootherstep(u);
}
function motionEndPhase(m) {
	const spd = m.speed ?? 1;
	if (LOOP_CLIPS.has(m.clip)) return spd % 1 || 1;
	return clamp$3(spd, 0, 1);
}
function motionPositionAt(m, u, rootPos) {
	const moveEase = m.clip === "boot_slide_brake" ? expDecel(u) : m.clip === "aerial_dive_cast" ? smoothstep$1(u) : smootherstep(u);
	if (m.path?.length) {
		const pt = evalPathCatmullRom(m.path, moveEase);
		if (pt) return pt;
	}
	const fromPt = m.from ?? rootPos;
	const toPt = m.to ?? fromPt;
	return [
		lerp(fromPt[0], toPt[0], moveEase),
		lerp(fromPt[1], toPt[1], moveEase),
		lerp(fromPt[2], toPt[2], moveEase)
	];
}
function evalMotionList(motions, tNorm, rootPos, rootRot, weapon, seconds, withBones = true) {
	if (!motions || !motions.length) {
		const clip = typeof motions === "string" ? motions : "idle_ready";
		const p = sampleClip(clip, tNorm, weapon, withBones);
		return {
			pos: [
				rootPos[0] + p.offset[0],
				rootPos[1] + p.offset[1],
				rootPos[2] + p.offset[2]
			],
			rot: [
				rootRot[0] + p.rot[0],
				rootRot[1] + p.rot[1],
				rootRot[2] + p.rot[2]
			],
			bones: p.bones,
			clip,
			clipPhase: tNorm
		};
	}
	const sorted = motions;
	const t = clamp$3(tNorm, 0, 1);
	const idx = sorted.findIndex((m) => t >= (m.at?.[0] ?? 0) - 1e-7 && t <= (m.at?.[1] ?? 1) + 1e-7);
	let active, u, travel, prev = null;
	if (idx >= 0) {
		active = sorted[idx];
		const a = active.at?.[0] ?? 0, b = active.at?.[1] ?? 1;
		const rawU = clamp$3((t - a) / max(1e-6, b - a), 0, 1);
		const spd = active.speed ?? 1;
		travel = rawU;
		u = rawU === 1 ? motionEndPhase(active) : LOOP_CLIPS.has(active.clip) ? rawU * spd % 1 : clamp$3(rawU * spd, 0, 1);
		if (idx > 0) prev = sorted[idx - 1];
	} else if (t < (sorted[0].at?.[0] ?? 0)) {
		active = sorted[0];
		u = 0;
	} else {
		const beforeIdx = sorted.findLastIndex((m) => (m.at?.[1] ?? 1) < t);
		if (beforeIdx >= 0 && beforeIdx < sorted.length - 1) {
			const m0 = sorted[beforeIdx], m1 = sorted[beforeIdx + 1];
			const rawGap = (t - m0.at[1]) / max(1e-6, m1.at[0] - m0.at[1]);
			const gapFrac = evalClipEase(m0.ease, rawGap);
			const p0 = sampleClip(m0.clip, motionEndPhase(m0), weapon, withBones);
			const p1 = sampleClip(m1.clip, 0, weapon, withBones);
			const blended = blendPoses(p0, p1, gapFrac);
			const base0 = motionPositionAt(m0, 1, rootPos);
			const base1 = motionPositionAt(m1, 0, rootPos);
			const yaw0 = m0.yaw ?? rootRot[1], yaw1 = m1.yaw ?? rootRot[1];
			return {
				pos: [
					lerp(base0[0], base1[0], gapFrac) + blended.offset[0],
					lerp(base0[1], base1[1], gapFrac) + blended.offset[1],
					lerp(base0[2], base1[2], gapFrac) + blended.offset[2]
				],
				rot: [
					rootRot[0] + blended.rot[0],
					angleLerp(yaw0 + p0.rot[1], yaw1 + p1.rot[1], gapFrac),
					rootRot[2] + blended.rot[2]
				],
				bones: blended.bones,
				clip: gapFrac < .5 ? m0.clip : m1.clip,
				clipPhase: gapFrac < .5 ? motionEndPhase(m0) : 0,
				heading: angleLerp(yaw0, yaw1, gapFrac),
				reverse: gapFrac < .5 ? m0.reverse : m1.reverse
			};
		}
		active = sorted[sorted.length - 1];
		u = motionEndPhase(active);
		travel = 1;
	}
	let pose = sampleClip(active.clip, u, weapon, withBones);
	const wPos = motionPositionAt(active, travel ?? u, rootPos);
	let aimTransition;
	let wx = wPos[0], wy = wPos[1], wz = wPos[2];
	let yaw = active.yaw ?? rootRot[1];
	let facing = yaw + pose.rot[1];
	const adjacentPrev = prev && abs((active.at?.[0] ?? 0) - (prev.at?.[1] ?? 1)) <= .025;
	const length = ((active.at?.[1] ?? 1) - (active.at?.[0] ?? 0)) * seconds;
	const blendWindow = seconds > 1 ? clamp$3(.27 / max(length, .001), .18, .4) : .18;
	if (adjacentPrev && travel < blendWindow) {
		const bf = evalClipEase(prev.ease, travel / blendWindow);
		if (withBones && (prev.aimAt || active.aimAt)) {
			const weight = prev.aimAt && active.aimAt ? bf : evalClipEase(prev.ease, travel / .18);
			aimTransition = {
				from: prev.aimAt,
				clip: prev.clip,
				weight
			};
		}
		const prevPose = sampleClip(prev.clip, motionEndPhase(prev), weapon, withBones);
		pose = blendPoses(prevPose, pose, bf);
		const prevEnd = motionPositionAt(prev, 1, rootPos);
		const start = active.path?.[0] ?? active.from ?? rootPos;
		wx += (prevEnd[0] - start[0]) * (1 - bf);
		wy += (prevEnd[1] - start[1]) * (1 - bf);
		wz += (prevEnd[2] - start[2]) * (1 - bf);
		const prevYaw = prev.yaw ?? rootRot[1];
		facing = angleLerp(prevYaw + prevPose.rot[1], facing, bf);
		yaw = angleLerp(prevYaw, yaw, bf);
	}
	if (withBones && active.clip === "staff_slam_ground" && active.aimAt && adjacentPrev && !prev.aimAt && travel < .355) aimTransition = { weight: smootherstep(clamp$3((travel - .155) / .2, 0, 1)) };
	return {
		pos: [
			wx + pose.offset[0],
			wy + pose.offset[1],
			wz + pose.offset[2]
		],
		rot: [
			rootRot[0] + pose.rot[0],
			facing,
			rootRot[2] + pose.rot[2]
		],
		bones: pose.bones,
		clip: active.clip,
		clipPhase: u,
		aimAt: active.aimAt,
		aimTransition,
		heading: yaw,
		reverse: active.reverse,
		zigzag: active.zigzag
	};
}
function motionTrack(motions) {
	return Array.isArray(motions) && motions.some((m, i) => i > 0 && (m.at?.[0] ?? 0) < (motions[i - 1].at?.[0] ?? 0)) ? motions.slice().sort((a, b) => (a.at?.[0] ?? 0) - (b.at?.[0] ?? 0)) : motions;
}
function evalMotionRoot(track, t, rootPos, rootRot, seconds) {
	return evalMotionList(track, t, rootPos, rootRot, null, seconds, false);
}
function sampleRootPosition(motions, tNorm, rootPos, rootRot, motionSeconds = 1) {
	const t = clamp$3(Number.isFinite(tNorm) ? tNorm : 0, 0, 1);
	return evalMotionRoot(motionTrack(motions), t, rootPos, rootRot, motionSeconds).pos;
}
function solvePose(motions, tNorm = 0, rootPos = [
	0,
	0,
	0
], rootRot = [
	0,
	0,
	0
], scale = 1, weapon = "sword", motionSeconds = 1) {
	const t = clamp$3(Number.isFinite(tNorm) ? tNorm : 0, 0, 1);
	const track = motionTrack(motions);
	const cur = evalMotionList(track, t, rootPos, rootRot, weapon, motionSeconds);
	const dt = min(.015, .12 / motionSeconds);
	const tPrev = max(0, t - dt), tNext = min(1, t + dt);
	const span = max(1e-4, (tNext - tPrev) * motionSeconds);
	const pA = evalMotionRoot(track, tPrev, rootPos, rootRot, motionSeconds);
	const pB = evalMotionRoot(track, tNext, rootPos, rootRot, motionSeconds);
	const vx = (pB.pos[0] - pA.pos[0]) / span;
	const vy = (pB.pos[1] - pA.pos[1]) / span;
	const vz = (pB.pos[2] - pA.pos[2]) / span;
	const yawVel = angleDiff(pA.rot[1], pB.rot[1]) / span;
	const speedHoriz = Math.hypot(vx, vz);
	const cy = cos$1(cur.rot[1]), sy = sin$1(cur.rot[1]);
	const fwdVel = vx * sy + vz * cy;
	const sideVel = vx * cy - vz * sy;
	const breath = sin$1(t * TAU * 1.65);
	const velLean = clamp$3(fwdVel * .04, -.14, .22);
	const hipSway = sin$1(t * TAU * 1.1) * .022 + clamp$3(sideVel * .028, -.07, .07);
	cur.bones.pelvis[2] += hipSway;
	cur.bones.spine[2] -= hipSway * .6;
	cur.bones.spine[0] += velLean * .55;
	cur.bones.chest[0] += velLean * .45 + .022 * breath;
	cur.bones.head[0] += -velLean * .45 - .014 * breath;
	cur.bones.shoulderL[2] += .016 * breath;
	cur.bones.shoulderR[2] -= .016 * breath;
	const drag = clamp$3(.14 + .13 * speedHoriz + .22 * max(0, fwdVel) - .1 * max(0, -vy), .05, 1.35);
	const chestPitch = cur.bones.chest[0] + cur.bones.spine[0];
	const cloak = [];
	for (let i = 0; i < 6; i++) {
		const uSeg = i / 5;
		const phase = t * TAU * 2.6 - i * .56;
		const wave = sin$1(phase) * (.045 + .03 * i + .035 * min(2.5, speedHoriz));
		const flutter = sin$1(t * TAU * 5.2 - i * .95) * (.012 + .016 * min(2.5, speedHoriz)) * uSeg;
		const sway = cos$1(phase * .78 + .4) * (.03 + .02 * i) - sideVel * .065 * (.4 + .2 * i) - yawVel * .045 * (.5 + .25 * i);
		const pitch = (i === 0 ? .16 : .08) + drag * (.18 - .018 * i) - chestPitch * .28 + wave + flutter;
		cloak.push([
			clamp$3(pitch, -.35, 1.25),
			clamp$3(sway, -.85, .85),
			clamp$3(sway * .42, -.5, .5)
		]);
	}
	const headPitch = cur.bones.head[0] + cur.bones.neck[0] + chestPitch * .6;
	const headYaw = cur.bones.head[1] + cur.bones.neck[1];
	const hairDrag = clamp$3(.12 + .14 * max(0, fwdVel) + .08 * speedHoriz - .08 * vy - headPitch * .35, -.25, 1.05);
	const hairL = [], hairR = [];
	for (let i = 0; i < 4; i++) {
		const phase = t * TAU * 3.1 - i * .72;
		const ripple = sin$1(phase) * (.038 + .024 * i + .02 * min(2, speedHoriz));
		const rx = clamp$3((i === 0 ? .14 : .05) + hairDrag * (.22 - .03 * i) + ripple, -.35, 1.05);
		const ry = clamp$3(-yawVel * .045 * (.4 + .25 * i) - headYaw * .12 + cos$1(phase * .8) * .04, -.45, .45);
		const flare = i === 0 ? .18 : .04 - .02 * i;
		const sideShift = -sideVel * .07 * (.4 + .2 * i);
		const yawFlare = yawVel * .032;
		const latWave = sin$1(phase * .9 + .5) * (.025 + .015 * i);
		hairL.push([
			rx,
			ry,
			clamp$3(flare + sideShift + yawFlare + latWave, -.65, .85)
		]);
		hairR.push([
			rx,
			ry,
			clamp$3(-flare + sideShift - yawFlare - latWave, -.85, .65)
		]);
	}
	return {
		rootPosition: [
			cur.pos[0],
			cur.pos[1],
			cur.pos[2]
		],
		rootRotation: [
			cur.rot[0],
			cur.rot[1],
			cur.rot[2]
		],
		scale,
		clip: cur.clip,
		clipPhase: cur.clipPhase,
		aimAt: cur.aimAt,
		aimTransition: cur.aimTransition,
		heading: cur.heading ?? rootRot[1],
		reverse: cur.reverse,
		zigzag: cur.zigzag,
		velocity: [
			vx,
			vy,
			vz
		],
		bones: cur.bones,
		cloak,
		hairL,
		hairR
	};
}
//#endregion
//#region src/actors/grip.js
const { sin, cos } = Math;
const up = new T.Vector3(0, 1, 0);
const forward$1 = new T.Vector3(0, 0, 1);
const identity = new T.Quaternion();
const focusTools = /* @__PURE__ */ new Set([
	"staff",
	"crescent_staff",
	"crystal_staff",
	"wand"
]);
function createActionGrip() {
	const world = new T.Vector3(), axis = new T.Vector3(), rotation = new T.Quaternion();
	const heading = new T.Quaternion();
	function place(socket, pose, x, y, z, weight = 1) {
		world.set(x, y, z).multiplyScalar(pose.scale).applyQuaternion(heading);
		world.x += pose.rootPosition[0];
		world.y += pose.rootPosition[1];
		world.z += pose.rootPosition[2];
		socket.parent.worldToLocal(world);
		if (weight === 1) socket.position.copy(world);
		else socket.position.lerp(world, weight);
		socket.updateWorldMatrix(false, false);
	}
	function orient(hilt) {
		hilt.parent.getWorldQuaternion(rotation).invert();
		hilt.quaternion.setFromUnitVectors(forward$1, axis.normalize()).premultiply(heading).premultiply(rotation);
	}
	function bow(skel, pose) {
		const u = pose.clipPhase;
		const z = -.22 - .39 * (smooth(0, .395, u) * (1 - smooth(.395, .42, u)));
		skel.sockets.weapon_tip.position.z = z + .96;
		place(skel.sockets.hand_R, pose, -.12, 1.31, .72);
		place(skel.sockets.hand_L, pose, -.12 + .48 * smooth(.42, .54, u), 1.31, .72 + z - .15 * smooth(.42, .56, u));
		axis.set(0, 0, 1);
		orient(skel.hilt);
		if (skel.string) {
			const pos = skel.string.geometry.attributes.position;
			pos.setZ(1, z);
			pos.needsUpdate = true;
			skel.arrow.position.z = z;
			skel.arrow.visible = u < .42;
		}
	}
	function groundStrike(skel, pose) {
		const u = pose.clipPhase;
		const contact = smooth(.3, .52, u) * (1 - smooth(.59, .9, u));
		const { hand_R: hand, weapon_tip: tip } = skel.sockets;
		world.fromArray(pose.aimAt);
		skel.root.worldToLocal(world);
		const reach = tip.position.length(), rise = Math.min(1.03, reach * .75);
		const span = Math.sqrt(reach * reach - rise * rise);
		world.y += rise;
		world.z -= span;
		world.applyMatrix4(skel.root.matrixWorld);
		hand.position.lerp(hand.parent.worldToLocal(world), contact);
		hand.updateWorldMatrix(false, false);
	}
	function shield(skel, pose) {
		const u = pose.clipPhase;
		const raised = pose.clip === "guard_raise" ? smooth(0, .25, u) * (1 - smooth(.82, 1, u)) : 0;
		const recoil = pose.clip === "stagger_knockback" ? sin(Math.PI * u) : 0;
		place(skel.sockets.hand_R, pose, -.39 + .32 * raised, .91 + .34 * raised - .12 * recoil, .59 + .24 * raised);
		axis.set(-.35 * (1 - raised), .08 + .22 * recoil, 1).normalize();
		orient(skel.hilt);
	}
	function ward(skel, pose) {
		const u = pose.clipPhase;
		const brace = smooth(0, .15, u) * (1 - smooth(.86, 1, u));
		place(skel.sockets.hand_R, pose, -.43, 1.04, .24, brace);
		place(skel.sockets.hand_L, pose, .21, 1.3, .72, brace);
		axis.set(-.018, 1, .082);
		orient(skel.hilt);
		skel.hilt.quaternion.slerp(identity, 1 - brace);
	}
	function cut(skel, pose) {
		const u = pose.clipPhase, peak = clipPeak(pose.clip), sign = pose.reverse ? -1 : 1;
		const strike = smooth(peak - .14, peak + .14, u);
		const wind = smooth(0, peak - .15, u), recover = smooth(peak + .16, 1, u);
		let angle = (-.88 - 1.29 * wind + 4.34 * strike - 3.05 * recover) * sign;
		let tilt = .32;
		if (pose.clip === "sword_overhead_cleave") {
			tilt = -1.42;
			angle *= .71;
		}
		if (pose.clip === "sword_rising_cut") {
			tilt = 1.27;
			angle *= .74;
		}
		if (pose.clip === "sword_thrust") angle *= .065;
		axis.set(sin(angle) * cos(tilt), sin(angle) * sin(tilt), cos(angle));
		const extend = pose.clip === "sword_thrust" ? .36 + .47 * sin(strike * Math.PI) : .58;
		let level = 1.12;
		if (pose.zigzag != null) {
			const cross = pose.zigzag === 1;
			const x = (strike * 2 - 1) * (cross ? -1 : 1);
			const y = cross ? .44 - .88 * strike : pose.zigzag === 0 ? .44 : -.44;
			axis.set(x * .68, y, 1).normalize();
			level += y * .48;
		}
		place(skel.sockets.hand_R, pose, axis.x * extend, level + axis.y * .44, axis.z * extend);
		orient(skel.hilt);
	}
	return (skel, pose) => {
		heading.setFromAxisAngle(up, pose.heading);
		const foot = skel.sockets.foot_R;
		foot.position.set(0, -.05, .06);
		if (pose.clip === "spinning_kick" || pose.clip === "unarmed_punch") {
			const u = pose.clipPhase, peak = clipPeak(pose.clip);
			const reach = smooth(peak - .22, peak, u) * (1 - smooth(peak, peak + .25, u));
			if (pose.clip === "spinning_kick") {
				const azimuth = (smooth(.28, .72, u) - .5) * 3.86;
				const reachZ = .31 + .89 * reach;
				place(foot, pose, Math.sin(azimuth) * reachZ, .17 + .92 * reach, Math.cos(azimuth) * reachZ);
			} else {
				place(skel.sockets.hand_R, pose, -.32 + .31 * reach, 1.24, .39 + .78 * reach);
				place(skel.sockets.hand_L, pose, .29, 1.35, .47 - .29 * reach);
			}
		} else if (skel.weapon === "shield") shield(skel, pose);
		else if (skel.weapon === "bow") bow(skel, pose);
		else if (pose.clip === "guard_raise" && !pose.aimAt && focusTools.has(skel.weapon)) ward(skel, pose);
		else if (pose.clip === "staff_slam_ground" && pose.aimAt) groundStrike(skel, pose);
		else if (pose.clip.startsWith("sword_") && pose.clip !== "sword_combo_3hit") cut(skel, pose);
	};
}
//#endregion
//#region src/actors/weaponGeometry.js
function bendBlade(geo, bladeLen, curve) {
	const pos = geo.attributes.position;
	const length = Math.max(1e-4, bladeLen);
	for (let i = 0; i < pos.count; i++) {
		const f = Math.max(0, pos.getZ(i) / length);
		pos.setY(i, pos.getY(i) + curve * f * f);
	}
	geo.computeVertexNormals();
}
function makeBladeGeo(length, width, thickness, curve = 0) {
	const shape = new T.Shape();
	const hw = width * .5;
	shape.moveTo(0, 0);
	shape.lineTo(hw, length * .84);
	shape.lineTo(0, length);
	shape.lineTo(-hw, length * .84);
	shape.closePath();
	const geo = new T.ExtrudeGeometry(shape, {
		depth: thickness,
		bevelEnabled: true,
		bevelThickness: thickness * .35,
		bevelSize: hw * .22,
		bevelSegments: 2,
		curveSegments: 6
	});
	geo.translate(0, 0, -thickness * .5);
	geo.rotateX(Math.PI * .5);
	if (curve !== 0) bendBlade(geo, length, curve);
	return geo;
}
function makeCurvedFullerGeo(length, bladeLen, curve) {
	const geo = new T.BoxGeometry(.008, .011, length, 1, 1, 12);
	geo.translate(0, 0, length * .5);
	bendBlade(geo, bladeLen, curve);
	return geo;
}
function addCylinder(parent, material, { top, bottom = top, length, segments, y, z }) {
	const part = new T.Mesh(new T.CylinderGeometry(top, bottom, length, segments), material);
	part.castShadow = true;
	part.position.set(0, y, z);
	part.rotation.x = Math.PI * .5;
	parent.add(part);
}
function addStaffSetting(group, metal, [, y, z], collar, finial) {
	const profile = [
		[.017, collar],
		[.027, collar + .023],
		[.019, collar + .032],
		[.034, collar + .05],
		[.031, collar + .059],
		[.014, z - .048],
		[.011, z + .047],
		[.017, finial]
	];
	const stem = new T.Mesh(new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), 16), metal);
	stem.rotation.x = Math.PI * .5;
	stem.position.y = y;
	stem.name = "staff_setting";
	group.add(stem);
	for (const sign of [-1, 1]) {
		const path = new T.CatmullRomCurve3([
			new T.Vector3(0, y, collar + .025),
			new T.Vector3(.025 * sign, y + .05 * sign, collar + .078),
			new T.Vector3(.036 * sign, y + .097 * sign, z - .055),
			new T.Vector3(.048 * sign, y + .098 * sign, z)
		]);
		const arm = new T.Mesh(new T.TubeGeometry(path, 12, .008, 6, false), metal);
		group.add(arm);
	}
}
//#endregion
//#region src/actors/weaponMaterials.js
const standard = {
	steel: {
		color: 13161186,
		metalness: .86,
		roughness: .24
	},
	darkSteel: {
		color: 2765120,
		metalness: .75,
		roughness: .38
	},
	trim: {
		color: 14198350,
		metalness: .82,
		roughness: .28
	},
	bowString: { color: 16770988 }
};
const crescent = {
	shaft: {
		color: 7083044,
		roughness: .24,
		metalness: .28,
		clearcoat: .75,
		clearcoatRoughness: .2
	},
	gold: {
		color: 15777354,
		metalness: .86,
		roughness: .22
	},
	ruby: {
		color: 16731501,
		emissive: 16718396,
		emissiveIntensity: 2.6,
		roughness: .12,
		metalness: .1
	},
	ribbon: {
		color: 14162990,
		emissive: 4851728,
		emissiveIntensity: .25,
		roughness: .55,
		side: T.DoubleSide
	}
};
const crystal = {
	shaft: {
		color: 3291981,
		metalness: .84,
		roughness: .28
	},
	setting: {
		color: 13227754,
		metalness: .9,
		roughness: .2
	},
	jewel: {
		color: 7926015,
		emissive: 1881599
	}
};
const violet = {
	shaft: {
		color: 3810844,
		metalness: .2,
		roughness: .68
	},
	setting: {
		color: 8081352,
		metalness: .3,
		roughness: .5
	},
	jewel: {
		color: 12098815,
		emissive: 7491839
	}
};
const defaultColors = {
	shadow: "#1b2234",
	body: "#8fa8c8",
	highlight: "#ffd888"
};
function weaponColors(colors) {
	if (colors == null) return defaultColors;
	const [shadow, body, highlight] = colors;
	return {
		shadow,
		body,
		highlight
	};
}
const steel = () => new T.MeshStandardMaterial(standard.steel);
const darkSteel = () => new T.MeshStandardMaterial(standard.darkSteel);
const goldTrim = () => new T.MeshStandardMaterial(standard.trim);
const bowString = () => new T.LineBasicMaterial(standard.bowString);
const handle = ({ shadow }) => new T.MeshStandardMaterial({
	color: shadow,
	metalness: .15,
	roughness: .78
});
const accent = ({ body, highlight }) => new T.MeshStandardMaterial({
	color: highlight,
	emissive: body,
	emissiveIntensity: 2.2,
	roughness: .15,
	metalness: .1
});
function crescentMaterials() {
	return {
		shaftMat: new T.MeshPhysicalMaterial(crescent.shaft),
		goldMat: new T.MeshStandardMaterial(crescent.gold),
		rubyMat: new T.MeshStandardMaterial(crescent.ruby),
		ribbonMat: new T.MeshStandardMaterial(crescent.ribbon)
	};
}
function crystalMaterials({ highlight }) {
	const isViolet = new T.Color(highlight).getHexString() === "c070ff";
	const finish = isViolet ? violet : crystal;
	return {
		isViolet,
		ironMat: new T.MeshStandardMaterial(finish.shaft),
		silverMat: new T.MeshStandardMaterial(finish.setting),
		crystalMat: new T.MeshPhysicalMaterial({
			...finish.jewel,
			emissiveIntensity: 2.3,
			roughness: .1,
			metalness: .15,
			clearcoat: .9
		})
	};
}
Object.freeze([
	"sword",
	"katana",
	"greatsword",
	"axe",
	"spear",
	"staff",
	"crescent_staff",
	"crystal_staff",
	"dagger",
	"shield",
	"none",
	"bow",
	"scythe",
	"hammer",
	"wand"
]);
const SOCKET_LAYOUTS = {
	hammer: {
		base: [
			0,
			0,
			.2
		],
		mid: [
			0,
			0,
			.75
		],
		tip: [
			0,
			0,
			1.18
		],
		orb: [
			0,
			0,
			1
		]
	},
	wand: {
		base: [
			0,
			0,
			.05
		],
		mid: [
			0,
			0,
			.3
		],
		tip: [
			0,
			0,
			.62
		],
		orb: [
			0,
			0,
			.57
		]
	},
	bow: {
		base: [
			0,
			0,
			-.16
		],
		mid: [
			0,
			0,
			0
		],
		tip: [
			0,
			0,
			.74
		],
		orb: [
			0,
			0,
			0
		]
	},
	scythe: {
		base: [
			0,
			0,
			.99
		],
		mid: [
			.41,
			0,
			1.04
		],
		tip: [
			.81,
			0,
			.76
		],
		orb: [
			.81,
			0,
			.76
		]
	},
	sword: {
		hilt: [
			0,
			0,
			0
		],
		base: [
			0,
			.06,
			.16
		],
		mid: [
			0,
			.06,
			.62
		],
		tip: [
			0,
			.06,
			1.12
		],
		orb: [
			0,
			.06,
			1.12
		]
	},
	katana: {
		hilt: [
			0,
			0,
			0
		],
		base: [
			0,
			.05,
			.18
		],
		mid: [
			0,
			.065,
			.68
		],
		tip: [
			0,
			.095,
			1.2
		],
		orb: [
			0,
			.095,
			1.2
		]
	},
	greatsword: {
		hilt: [
			0,
			0,
			0
		],
		base: [
			0,
			.07,
			.22
		],
		mid: [
			0,
			.07,
			.88
		],
		tip: [
			0,
			.07,
			1.56
		],
		orb: [
			0,
			.07,
			1.56
		]
	},
	axe: {
		hilt: [
			0,
			0,
			0
		],
		base: [
			0,
			.04,
			.38
		],
		mid: [
			0,
			.05,
			.72
		],
		tip: [
			0,
			.18,
			.92
		],
		orb: [
			0,
			.18,
			.92
		]
	},
	spear: {
		hilt: [
			0,
			0,
			0
		],
		base: [
			0,
			.02,
			.12
		],
		mid: [
			0,
			.02,
			.78
		],
		tip: [
			0,
			.02,
			1.58
		],
		orb: [
			0,
			.02,
			1.58
		]
	},
	staff: {
		hilt: [
			0,
			0,
			0
		],
		base: [
			0,
			.02,
			.24
		],
		mid: [
			0,
			.02,
			.88
		],
		tip: [
			0,
			.02,
			1.56
		],
		orb: [
			0,
			.02,
			1.42
		]
	},
	crescent_staff: {
		hilt: [
			0,
			0,
			0
		],
		base: [
			0,
			.02,
			.22
		],
		mid: [
			0,
			.02,
			.92
		],
		tip: [
			0,
			.02,
			1.66
		],
		orb: [
			0,
			.02,
			1.48
		]
	},
	crystal_staff: {
		hilt: [
			0,
			0,
			0
		],
		base: [
			0,
			.02,
			.22
		],
		mid: [
			0,
			.02,
			.95
		],
		tip: [
			0,
			.02,
			1.68
		],
		orb: [
			0,
			.02,
			1.52
		]
	},
	dagger: {
		hilt: [
			0,
			0,
			0
		],
		base: [
			0,
			.04,
			.11
		],
		mid: [
			0,
			.04,
			.28
		],
		tip: [
			0,
			.04,
			.48
		],
		orb: [
			0,
			.04,
			.48
		]
	},
	shield: {
		hilt: [
			0,
			0,
			0
		],
		base: [
			0,
			0,
			.12
		],
		mid: [
			0,
			.22,
			.14
		],
		tip: [
			0,
			.42,
			.12
		],
		orb: [
			0,
			0,
			.12
		]
	},
	none: {
		hilt: [
			0,
			0,
			0
		],
		base: [
			0,
			.03,
			.08
		],
		mid: [
			0,
			.03,
			.18
		],
		tip: [
			0,
			.03,
			.28
		],
		orb: [
			0,
			.03,
			.18
		]
	}
};
function getWeaponSocketOffsets(weapon = "sword") {
	return SOCKET_LAYOUTS[weapon] ?? SOCKET_LAYOUTS.sword;
}
function attachWeaponSockets(hiltNode, weapon = "sword") {
	const lay = getWeaponSocketOffsets(weapon);
	const makeNode = (name, pt) => {
		const n = new T.Object3D();
		n.name = name;
		n.position.set(pt[0], pt[1], pt[2]);
		hiltNode.add(n);
		return n;
	};
	return {
		weapon_hilt: hiltNode,
		weapon_base: makeNode("weapon_base", lay.base),
		weapon_mid: makeNode("weapon_mid", lay.mid),
		weapon_tip: makeNode("weapon_tip", lay.tip),
		staff_orb: makeNode("staff_orb", lay.orb)
	};
}
const BUILDERS = {
	sword(g, colors) {
		const metal = steel(), trim = goldTrim(), gripMat = handle(colors), glow = accent(colors);
		addCylinder(g, gripMat, {
			top: .017,
			bottom: .02,
			length: .24,
			segments: 10,
			y: .04,
			z: -.02
		});
		const pommel = new T.Mesh(new T.OctahedronGeometry(.032, 0), trim);
		pommel.position.set(0, .04, -.15);
		g.add(pommel);
		const guard = new T.Mesh(new T.BoxGeometry(.24, .032, .036), trim);
		guard.position.set(0, .055, .12);
		guard.castShadow = true;
		g.add(guard);
		const blade = new T.Mesh(makeBladeGeo(.98, .068, .014, 0), metal);
		blade.position.set(0, .06, .14);
		blade.castShadow = true;
		g.add(blade);
		const fuller = new T.Mesh(new T.BoxGeometry(.012, .018, .72), glow);
		fuller.position.set(0, .06, .54);
		g.add(fuller);
	},
	katana(g, colors) {
		const metal = steel(), trim = goldTrim(), gripMat = handle(colors), glow = accent(colors);
		addCylinder(g, gripMat, {
			top: .015,
			bottom: .017,
			length: .28,
			segments: 10,
			y: .04,
			z: -.02
		});
		addCylinder(g, trim, {
			top: .048,
			length: .014,
			segments: 16,
			y: .05,
			z: .15
		});
		const blade = new T.Mesh(makeBladeGeo(1.04, .042, .01, .045), metal);
		blade.position.set(0, .05, .16);
		blade.castShadow = true;
		g.add(blade);
		const fuller = new T.Mesh(makeCurvedFullerGeo(.84, 1.04, .045), glow);
		fuller.position.set(0, .052, .22);
		g.add(fuller);
	},
	greatsword(g, colors) {
		const metal = steel(), darkMetal = darkSteel(), gripMat = handle(colors), glow = accent(colors);
		addCylinder(g, gripMat, {
			top: .022,
			bottom: .024,
			length: .38,
			segments: 10,
			y: .05,
			z: -.04
		});
		const pommel = new T.Mesh(new T.SphereGeometry(.04, 10, 10), darkMetal);
		pommel.position.set(0, .05, -.25);
		g.add(pommel);
		const guard = new T.Mesh(new T.BoxGeometry(.36, .046, .052), darkMetal);
		guard.position.set(0, .068, .17);
		guard.castShadow = true;
		g.add(guard);
		const blade = new T.Mesh(makeBladeGeo(1.36, .125, .022, 0), metal);
		blade.position.set(0, .07, .2);
		blade.castShadow = true;
		g.add(blade);
		const core = new T.Mesh(new T.BoxGeometry(.024, .026, 1.02), glow);
		core.position.set(0, .07, .78);
		g.add(core);
	},
	axe(g, colors) {
		const metal = steel(), darkMetal = darkSteel();
		addCylinder(g, handle(colors), {
			top: .019,
			bottom: .022,
			length: 1.08,
			segments: 10,
			y: .04,
			z: .38
		});
		const collar = new T.Mesh(new T.BoxGeometry(.07, .08, .14), darkMetal);
		collar.position.set(0, .05, .8);
		g.add(collar);
		const headShape = new T.Shape();
		headShape.moveTo(0, -.04);
		headShape.lineTo(.24, -.12);
		headShape.quadraticCurveTo(.3, .03, .22, .2);
		headShape.lineTo(0, .1);
		headShape.closePath();
		const headGeo = new T.ExtrudeGeometry(headShape, {
			depth: .028,
			bevelEnabled: true,
			bevelThickness: .008,
			bevelSize: .008,
			bevelSegments: 2
		});
		headGeo.translate(0, 0, -.014);
		headGeo.rotateY(Math.PI * .5);
		const head = new T.Mesh(headGeo, metal);
		head.position.set(0, .06, .82);
		head.castShadow = true;
		g.add(head);
	},
	spear(g, colors) {
		const metal = steel(), trim = goldTrim();
		addCylinder(g, handle(colors), {
			top: .016,
			bottom: .018,
			length: 1.52,
			segments: 10,
			y: .02,
			z: .48
		});
		addCylinder(g, trim, {
			top: .026,
			length: .07,
			segments: 12,
			y: .02,
			z: 1.24
		});
		const tip = new T.Mesh(makeBladeGeo(.34, .075, .016, 0), metal);
		tip.position.set(0, .02, 1.26);
		tip.castShadow = true;
		g.add(tip);
	},
	staff(g, colors) {
		const darkMetal = darkSteel(), trim = goldTrim(), glow = accent(colors);
		addCylinder(g, darkMetal, {
			top: .022,
			bottom: .018,
			length: 1.48,
			segments: 12,
			y: .02,
			z: .52
		});
		const ring = new T.Mesh(new T.TorusGeometry(.068, .014, 8, 20), trim);
		ring.position.set(0, .02, 1.32);
		g.add(ring);
		for (let i = 0; i < 3; i++) {
			const ang = i * Math.PI * 2 / 3;
			const prong = new T.Mesh(new T.ConeGeometry(.016, .18, 6), trim);
			prong.position.set(Math.cos(ang) * .055, .02 + Math.sin(ang) * .055, 1.42);
			prong.rotation.x = Math.PI * .5;
			g.add(prong);
		}
		const orbMesh = new T.Mesh(new T.OctahedronGeometry(.078, 1), glow);
		orbMesh.position.set(0, .02, 1.42);
		orbMesh.name = "staff_orb_mesh";
		g.add(orbMesh);
	},
	crescent_staff(g) {
		const { shaftMat, goldMat, rubyMat, ribbonMat } = crescentMaterials();
		addCylinder(g, shaftMat, {
			top: .018,
			bottom: .014,
			length: 1.52,
			segments: 12,
			y: .02,
			z: .54
		});
		for (const [zPos, rad] of [
			[-.22, .02],
			[.22, .022],
			[.92, .023],
			[1.32, .027]
		]) addCylinder(g, goldMat, {
			top: rad,
			length: .045,
			segments: 12,
			y: .02,
			z: zPos
		});
		addStaffSetting(g, goldMat, SOCKET_LAYOUTS.crescent_staff.orb, 1.32, 1.596);
		const crescent = new T.Mesh(new T.TorusGeometry(.11, .015, 8, 20, Math.PI * 1.35), goldMat);
		crescent.position.set(0, .02, 1.48);
		crescent.rotation.z = -Math.PI * .18;
		crescent.castShadow = true;
		g.add(crescent);
		const orbMesh = new T.Mesh(new T.SphereGeometry(.068, 12, 10), rubyMat);
		orbMesh.position.set(0, .02, 1.48);
		orbMesh.name = "staff_orb_mesh";
		g.add(orbMesh);
		const finial = new T.Mesh(new T.ConeGeometry(.018, .085, 8), goldMat);
		finial.position.set(0, .02, 1.63);
		finial.rotation.x = Math.PI * .5;
		g.add(finial);
		const ribCurve = new T.CatmullRomCurve3([
			new T.Vector3(0, .01, 1.3),
			new T.Vector3(-.04, -.12, 1.18),
			new T.Vector3(.05, -.26, 1.02),
			new T.Vector3(-.02, -.38, .88)
		]);
		const ribbon = new T.Mesh(new T.TubeGeometry(ribCurve, 10, .012, 5, false), ribbonMat);
		g.add(ribbon);
	},
	crystal_staff(g, colors) {
		const { isViolet, ironMat, silverMat, crystalMat } = crystalMaterials(colors);
		addCylinder(g, ironMat, {
			top: .019,
			bottom: .013,
			length: 1.56,
			segments: 12,
			y: .02,
			z: .56
		});
		for (const zPos of [
			-.22,
			.22,
			.95,
			1.34
		]) addCylinder(g, silverMat, {
			top: .024,
			length: .042,
			segments: 12,
			y: .02,
			z: zPos
		});
		if (isViolet) {
			addCylinder(g, silverMat, {
				top: .023,
				length: .24,
				segments: 10,
				y: .02,
				z: .06
			});
			const strap = new T.Mesh(new T.BoxGeometry(.014, .18, .022), ironMat);
			strap.position.set(0, -.07, 1.32);
			strap.rotation.x = -.35;
			g.add(strap);
		}
		addStaffSetting(g, silverMat, SOCKET_LAYOUTS.crystal_staff.orb, 1.34, 1.625);
		const ringA = new T.Mesh(new T.TorusGeometry(.105, .012, 8, 20), silverMat);
		ringA.position.set(0, .02, 1.52);
		ringA.rotation.set(.35, .45, 0);
		g.add(ringA);
		const ringB = new T.Mesh(new T.TorusGeometry(.118, .011, 8, 20, Math.PI * 1.55), silverMat);
		ringB.position.set(0, .02, 1.52);
		ringB.rotation.set(-.35, -.5, .4);
		g.add(ringB);
		const orbMesh = new T.Mesh(new T.OctahedronGeometry(.082, 0), crystalMat);
		orbMesh.position.set(0, .02, 1.52);
		orbMesh.scale.set(.88, .88, 1.28);
		orbMesh.name = "staff_orb_mesh";
		g.add(orbMesh);
		const spire = new T.Mesh(new T.ConeGeometry(.016, .09, 6), silverMat);
		spire.position.set(0, .02, 1.66);
		spire.rotation.x = Math.PI * .5;
		g.add(spire);
	},
	dagger(g, colors) {
		const metal = steel(), trim = goldTrim();
		addCylinder(g, handle(colors), {
			top: .013,
			bottom: .015,
			length: .16,
			segments: 8,
			y: .035,
			z: 0
		});
		const guard = new T.Mesh(new T.BoxGeometry(.14, .022, .024), trim);
		guard.position.set(0, .04, .09);
		g.add(guard);
		const blade = new T.Mesh(makeBladeGeo(.38, .042, .01, 0), metal);
		blade.position.set(0, .04, .1);
		blade.castShadow = true;
		g.add(blade);
	},
	shield(g) {
		const darkMetal = darkSteel(), trim = goldTrim();
		const s = new T.Shape();
		s.moveTo(0, -.38);
		s.quadraticCurveTo(.28, -.2, .28, .18);
		s.lineTo(.22, .34);
		s.lineTo(-.22, .34);
		s.lineTo(-.28, .18);
		s.quadraticCurveTo(-.28, -.2, 0, -.38);
		const plate = new T.Mesh(new T.ExtrudeGeometry(s, {
			depth: .036,
			bevelEnabled: true,
			bevelThickness: .01,
			bevelSize: .01,
			bevelSegments: 2
		}), darkMetal);
		plate.position.set(0, .04, .08);
		plate.castShadow = true;
		g.add(plate);
		const boss = new T.Mesh(new T.SphereGeometry(.085, 12, 8), trim);
		boss.scale.set(1, 1, .5);
		boss.position.set(0, .04, .12);
		g.add(boss);
	},
	hammer(g, colors) {
		const darkMetal = darkSteel(), trim = goldTrim();
		addCylinder(g, handle(colors), {
			top: .04,
			bottom: .031,
			length: 1.24,
			segments: 10,
			y: 0,
			z: .4
		});
		const head = new T.Mesh(new T.BoxGeometry(.61, .26, .34), darkMetal);
		head.position.z = 1.01;
		g.add(head);
		for (const x of [
			-.26,
			0,
			.26
		]) {
			const band = new T.Mesh(new T.BoxGeometry(.047, .285, .35), trim);
			band.position.set(x, 0, 1.01);
			g.add(band);
		}
	},
	wand(g, colors) {
		const trim = goldTrim(), gripMat = handle(colors), glow = accent(colors);
		addCylinder(g, gripMat, {
			top: .014,
			bottom: .026,
			length: .68,
			segments: 10,
			y: 0,
			z: .2
		});
		const gem = new T.Mesh(new T.OctahedronGeometry(.052), glow);
		gem.position.z = .57;
		g.add(gem);
		addCylinder(g, trim, {
			top: .032,
			bottom: .019,
			length: .082,
			segments: 10,
			y: 0,
			z: .49
		});
	},
	scythe(g, colors) {
		const metal = steel(), trim = goldTrim();
		addCylinder(g, handle(colors), {
			top: .025,
			bottom: .02,
			length: 1.63,
			segments: 10,
			y: 0,
			z: .32
		});
		for (const z of [
			-.45,
			.15,
			.91,
			1.07
		]) addCylinder(g, trim, {
			top: .033,
			length: .055,
			segments: 10,
			y: 0,
			z
		});
		const edge = new T.Shape();
		edge.moveTo(-.09, .94);
		edge.quadraticCurveTo(.47, 1.04, .81, .76);
		edge.quadraticCurveTo(.52, 1.22, -.09, 1.08);
		edge.closePath();
		const blade = new T.Mesh(new T.ExtrudeGeometry(edge, {
			depth: .014,
			bevelThickness: .006,
			bevelSize: .008,
			bevelSegments: 2
		}), metal);
		blade.rotation.x = Math.PI / 2;
		g.add(blade);
	},
	bow(g, colors) {
		const metal = steel(), gripMat = handle(colors), glow = accent(colors);
		const curve = new T.CatmullRomCurve3([
			[
				0,
				-.76,
				-.22
			],
			[
				0,
				-.62,
				-.09
			],
			[
				0,
				-.34,
				.04
			],
			[
				0,
				0,
				0
			],
			[
				0,
				.34,
				.04
			],
			[
				0,
				.62,
				-.09
			],
			[
				0,
				.76,
				-.22
			]
		].map((p) => new T.Vector3(...p)));
		const limbs = new T.Mesh(new T.TubeGeometry(curve, 32, .024, 7, false), metal);
		g.add(limbs);
		const gripMesh = new T.Mesh(new T.CylinderGeometry(.036, .036, .25, 8), gripMat);
		g.add(gripMesh);
		const cord = new T.BufferGeometry().setFromPoints([
			new T.Vector3(0, -.76, -.22),
			new T.Vector3(0, 0, -.22),
			new T.Vector3(0, .76, -.22)
		]);
		const string = new T.Line(cord, bowString());
		string.name = "bow_string";
		string.frustumCulled = false;
		g.add(string);
		const arrow = new T.Group();
		arrow.name = "nocked_arrow";
		const shaft = new T.Mesh(new T.CylinderGeometry(.012, .012, .88, 7), gripMat);
		shaft.rotation.x = Math.PI / 2;
		shaft.position.z = .44;
		const tip = new T.Mesh(new T.ConeGeometry(.04, .14, 6), glow);
		tip.rotation.x = Math.PI / 2;
		tip.position.z = .89;
		arrow.add(shaft, tip);
		g.add(arrow);
	},
	none() {}
};
function buildWeaponMesh(weapon = "sword", colors) {
	const g = new T.Group();
	g.name = "weapon_" + weapon;
	(BUILDERS[weapon] ?? BUILDERS.sword)(g, weaponColors(colors));
	return {
		group: g,
		sockets: attachWeaponSockets(g, weapon)
	};
}
//#endregion
//#region src/actors/cape.js
const { clamp: clamp$2 } = T.MathUtils;
const CAPE_NX = 9;
const CAPE_NY = 10;
const CAPE_VERTS = CAPE_NX * CAPE_NY;
let template;
function buildTemplate() {
	const capeLen = .88;
	const topHalfArc = .82;
	const restX = new Float32Array(CAPE_VERTS);
	const restY = new Float32Array(CAPE_VERTS);
	const restZ = new Float32Array(CAPE_VERTS);
	for (let j = 0; j < CAPE_NY; j++) {
		const v = j / (CAPE_NY - 1);
		const flare = 1 + v * 1.15;
		for (let i = 0; i < CAPE_NX; i++) {
			const u = i / (CAPE_NX - 1) * 2 - 1;
			const ang = u * topHalfArc;
			const colR = .188;
			const x = Math.sin(ang) * colR * (1 + v * 1.35);
			const y = .84 - v * capeLen + .035 * (1 - u * u) * v;
			const z = -Math.cos(ang) * colR - v * .16 * flare;
			const k = j * CAPE_NX + i;
			restX[k] = x;
			restY[k] = y;
			restZ[k] = z;
		}
	}
	const heights = Array.from({ length: CAPE_NY }, (_, j) => j / (CAPE_NY - 1));
	const widths = Array.from({ length: CAPE_NX }, (_, i) => i / (CAPE_NX - 1) * 2 - 1);
	const constraints = [];
	const addC = (a, b, stiff) => {
		const dx = restX[b] - restX[a], dy = restY[b] - restY[a], dz = restZ[b] - restZ[a];
		constraints.push({
			a,
			b,
			restL: Math.hypot(dx, dy, dz),
			stiff
		});
	};
	for (let j = 0; j < CAPE_NY; j++) for (let i = 0; i < CAPE_NX; i++) {
		const k = j * CAPE_NX + i;
		if (i + 1 < CAPE_NX) addC(k, k + 1, .92);
		if (j + 1 < CAPE_NY) addC(k, k + CAPE_NX, .98);
		if (i + 1 < CAPE_NX && j + 1 < CAPE_NY) {
			addC(k, k + CAPE_NX + 1, .68);
			addC(k + 1, k + CAPE_NX, .68);
		}
		if (j + 2 < CAPE_NY) addC(k, k + CAPE_NX * 2, .45);
	}
	return {
		restX,
		restY,
		restZ,
		heights,
		widths,
		constraints
	};
}
function createPhysicsCape(pal, isGhost, gradientMap) {
	const group = new T.Group();
	group.name = "dummy_physics_cape";
	const pos = new Float32Array(CAPE_VERTS * 3);
	const uvs = new Float32Array(CAPE_VERTS * 2);
	const idx = [];
	for (let j = 0; j < CAPE_NY; j++) {
		const v = j / (CAPE_NY - 1);
		for (let i = 0; i < CAPE_NX; i++) {
			const u = i / (CAPE_NX - 1);
			const k = j * CAPE_NX + i;
			uvs[k * 2] = u;
			uvs[k * 2 + 1] = v;
			if (j < CAPE_NY - 1 && i < CAPE_NX - 1) {
				const a = k, b = k + 1, c = k + CAPE_NX, d = k + CAPE_NX + 1;
				idx.push(a, c, b, b, c, d);
			}
		}
	}
	const geo = new T.BufferGeometry();
	geo.setAttribute("position", new T.BufferAttribute(pos, 3));
	geo.setAttribute("uv", new T.BufferAttribute(uvs, 2));
	geo.setIndex(idx);
	const hemPos = new Float32Array(CAPE_NX * 2 * 3);
	const hemIdx = [];
	for (let i = 0; i < CAPE_NX - 1; i++) {
		const a = i, b = i + 1, c = CAPE_NX + i, d = CAPE_NX + i + 1;
		hemIdx.push(a, c, b, b, c, d);
	}
	const hemGeo = new T.BufferGeometry();
	hemGeo.setAttribute("position", new T.BufferAttribute(hemPos, 3));
	hemGeo.setIndex(hemIdx);
	const inkPos = new Float32Array(CAPE_VERTS * 3);
	const inkGeo = new T.BufferGeometry();
	inkGeo.setAttribute("position", new T.BufferAttribute(inkPos, 3));
	inkGeo.setIndex(idx);
	const opacity = isGhost ? .42 : 1;
	const capeMat = new T.MeshToonMaterial({
		color: pal.cape,
		gradientMap,
		side: T.DoubleSide,
		transparent: isGhost,
		opacity
	});
	const trimMat = new T.MeshToonMaterial({
		color: pal.trim,
		gradientMap,
		side: T.DoubleSide,
		transparent: isGhost,
		opacity
	});
	const inkMat = new T.MeshBasicMaterial({
		color: pal.ink,
		side: T.BackSide,
		transparent: isGhost,
		opacity
	});
	const capeMesh = new T.Mesh(geo, capeMat);
	capeMesh.castShadow = true;
	capeMesh.receiveShadow = true;
	const hemMesh = new T.Mesh(hemGeo, trimMat);
	const inkMesh = new T.Mesh(inkGeo, inkMat);
	group.add(capeMesh, hemMesh, inkMesh);
	template ??= buildTemplate();
	const { restX, restY, restZ, heights, widths, constraints } = template;
	const px = new Float32Array(CAPE_VERTS), py = new Float32Array(CAPE_VERTS), pz = new Float32Array(CAPE_VERTS);
	const ox = new Float32Array(CAPE_VERTS), oy = new Float32Array(CAPE_VERTS), oz = new Float32Array(CAPE_VERTS);
	let lastTime, lastX, lastY, lastZ, lastWind, lastSeed;
	function update(tSec, localVel, windMag, seedHash) {
		if (tSec === lastTime && localVel.x === lastX && localVel.y === lastY && localVel.z === lastZ && windMag === lastWind && seedHash === lastSeed) return;
		lastTime = tSec;
		lastWind = windMag;
		lastSeed = seedHash;
		lastX = localVel.x;
		lastY = localVel.y;
		lastZ = localVel.z;
		const steps = 9;
		const dt = 1 / 60;
		const dt2 = dt * dt;
		const seed = seedHash * .173;
		const dragX = clamp$2(-localVel.x * .32, -2.2, 2.2);
		const dragY = clamp$2(-localVel.y * .26, -1.8, 2.2);
		const dragZ = clamp$2(-localVel.z * .36, -2.6, 1.6);
		for (let k = 0; k < CAPE_VERTS; k++) {
			const v = heights[Math.floor(k / CAPE_NX)];
			const bx = restX[k] + dragX * v * .16;
			const by = restY[k] + dragY * v * .12;
			const bz = restZ[k] + dragZ * v * .22 - .06 * v;
			px[k] = ox[k] = bx;
			py[k] = oy[k] = by;
			pz[k] = oz[k] = bz;
		}
		for (let s = 0; s < steps; s++) {
			const ts = tSec - (steps - 1 - s) * dt;
			const gust = .65 + .45 * Math.sin(ts * 2.9 + seed) + .25 * Math.cos(ts * 6.1 + seed * 1.7);
			const wPow = (.95 + windMag * 2.4) * gust;
			for (let j = 1; j < CAPE_NY; j++) {
				const v = heights[j];
				const vWeight = .35 + .65 * v;
				for (let i = 0; i < CAPE_NX; i++) {
					const k = j * CAPE_NX + i;
					const u = widths[i];
					const vx = (px[k] - ox[k]) * .86;
					const vy = (py[k] - oy[k]) * .86;
					const vz = (pz[k] - oz[k]) * .86;
					ox[k] = px[k];
					oy[k] = py[k];
					oz[k] = pz[k];
					const wave = Math.sin(ts * 7.8 - v * 5.2 + u * 2.4 + seed) * .55 + Math.cos(ts * 11.4 - v * 7.1 - u * 3) * .32;
					const fx = dragX * 6.8 * vWeight + wave * wPow * 1.55 + u * .95 * v;
					const fy = -9.4 + dragY * 6.5 * vWeight + Math.abs(wave) * wPow * .85 + Math.max(0, -dragZ) * 1.4 * v;
					const fz = dragZ * 7.8 * vWeight - wPow * (2.1 + 1.35 * v) + wave * wPow * .9;
					px[k] += vx + fx * dt2;
					py[k] += vy + fy * dt2;
					pz[k] += vz + fz * dt2;
				}
			}
			projectConstraints();
		}
		writeGeometry();
	}
	function projectConstraints() {
		for (let iter = 0; iter < 3; iter++) {
			for (let c = 0; c < constraints.length; c++) {
				const { a, b, restL, stiff } = constraints[c];
				const dx = px[b] - px[a], dy = py[b] - py[a], dz = pz[b] - pz[a];
				const dist = Math.hypot(dx, dy, dz) || 1e-6;
				const diff = (dist - restL) / dist * stiff;
				if (a < CAPE_NX) {
					px[b] -= dx * diff;
					py[b] -= dy * diff;
					pz[b] -= dz * diff;
				} else {
					const h = diff * .5;
					px[a] += dx * h;
					py[a] += dy * h;
					pz[a] += dz * h;
					px[b] -= dx * h;
					py[b] -= dy * h;
					pz[b] -= dz * h;
				}
			}
			for (let k = CAPE_NX; k < CAPE_VERTS; k++) {
				const cy = clamp$2(py[k], .22, .84);
				const rPill = .218 + -.04600000000000001 * ((cy - .22) / .62) + .028;
				const dx = px[k], dy = py[k] - cy, dz = pz[k];
				const d = Math.hypot(dx, dy, dz);
				if (d < rPill && d > 1e-5) {
					const push = rPill / d;
					px[k] = dx * push;
					py[k] = cy + dy * push;
					pz[k] = dz * push;
				}
				if (py[k] < -.12) py[k] = -.12;
			}
		}
	}
	function writeGeometry() {
		const attr = geo.attributes.position;
		for (let k = 0; k < CAPE_VERTS; k++) attr.setXYZ(k, px[k], py[k], pz[k]);
		attr.needsUpdate = true;
		geo.computeVertexNormals();
		const norm = geo.attributes.normal;
		const inkAttr = inkGeo.attributes.position;
		for (let k = 0; k < CAPE_VERTS; k++) {
			const j = Math.floor(k / CAPE_NX);
			const i = k % CAPE_NX;
			const edgeExpand = i === 0 ? -.011 : i === CAPE_NX - 1 ? .011 : 0;
			const hemExpand = j === CAPE_NY - 1 ? -.012 : 0;
			inkAttr.setXYZ(k, px[k] + edgeExpand - norm.getX(k) * .008, py[k] + hemExpand - norm.getY(k) * .008, pz[k] - norm.getZ(k) * .008);
		}
		inkAttr.needsUpdate = true;
		const hAttr = hemGeo.attributes.position;
		const rowPrev = (CAPE_NY - 2) * CAPE_NX;
		const rowBot = (CAPE_NY - 1) * CAPE_NX;
		for (let i = 0; i < CAPE_NX; i++) {
			const k1 = rowPrev + i, k2 = rowBot + i;
			const mx = px[k1] * .32 + px[k2] * .68;
			const my = py[k1] * .32 + py[k2] * .68;
			const mz = pz[k1] * .32 + pz[k2] * .68;
			hAttr.setXYZ(i, mx + norm.getX(k2) * .003, my + norm.getY(k2) * .003, mz + norm.getZ(k2) * .003);
			hAttr.setXYZ(CAPE_NX + i, px[k2] + norm.getX(k2) * .003, py[k2] + norm.getY(k2) * .003, pz[k2] + norm.getZ(k2) * .003);
		}
		hAttr.needsUpdate = true;
		hemGeo.computeVertexNormals();
	}
	return {
		group,
		update
	};
}
//#endregion
//#region src/actors/dummyFace.js
const { clamp: clamp$1 } = T.MathUtils;
const colors = {
	rim: 1774868,
	pupil: 2297624,
	glint: 16775645,
	tear: 12120319
};
const headRadius = .222;
const eyeYaw = .365;
const eyePitch = -.105;
const eyeSurface = .2268;
function eyeAnchor(side) {
	return [
		side * eyeSurface * Math.cos(eyePitch) * Math.sin(eyeYaw),
		eyeSurface * Math.sin(eyePitch),
		eyeSurface * Math.cos(eyePitch) * Math.cos(eyeYaw)
	];
}
function eyeMaterials(pal, isGhost, opacity) {
	return {
		eyeRimMat: new T.MeshBasicMaterial({
			color: colors.rim,
			transparent: isGhost,
			opacity
		}),
		eyeBaseCol: new T.Color(pal.eye),
		eyeHotCol: new T.Color(pal.eyeHot),
		eyeGlowMat: new T.MeshStandardMaterial({
			color: pal.eye,
			emissive: pal.eye,
			emissiveIntensity: 1.75,
			roughness: .15,
			metalness: 0,
			transparent: isGhost,
			opacity
		})
	};
}
const EYE_RING_PTS = 40;
function buildCurvedEyeGeometry() {
	const pos = /* @__PURE__ */ new Float32Array(123);
	const idx = [];
	for (let i = 0; i < EYE_RING_PTS; i++) idx.push(0, 1 + i, 1 + (i + 1) % EYE_RING_PTS);
	const geo = new T.BufferGeometry();
	geo.setAttribute("position", new T.BufferAttribute(pos, 3));
	geo.setIndex(idx);
	return geo;
}
function eyeProfile(side, margin) {
	const halfWidth = .22 + margin * 1.15;
	const samples = [];
	for (let i = 0; i < EYE_RING_PTS; i++) {
		const angle = i / EYE_RING_PTS * Math.PI * 2;
		const u = Math.cos(angle), v = Math.sin(angle);
		const signed = u * side;
		const taper = Math.pow(clamp$1(1 - u * u, 0, 1), .62);
		const lid = v > 0 ? v * taper * (.84 - .12 * signed) : v * taper * 1.08;
		const hook = signed < -.55 ? -.012 * (Math.abs(signed) - .55) : 0;
		const yaw = side * eyeYaw + u * halfWidth;
		samples.push({
			signed,
			lid,
			hook,
			sinYaw: Math.sin(yaw),
			cosYaw: Math.cos(yaw)
		});
	}
	return {
		side,
		margin,
		samples
	};
}
const leftRim = eyeProfile(1, .017);
const rightRim = eyeProfile(-1, .017);
const leftGlow = eyeProfile(1, 0);
const rightGlow = eyeProfile(-1, 0);
function updateCurvedEyeGeometry(geo, { side, margin, samples }, radius, open, slant) {
	const pos = geo.attributes.position;
	const halfHeight = Math.max(.018, .068 * open + margin * .92);
	const angle = .062 + slant * .055;
	pos.setXYZ(0, radius * Math.cos(eyePitch) * Math.sin(side * eyeYaw), radius * Math.sin(eyePitch), radius * Math.cos(eyePitch) * Math.cos(side * eyeYaw));
	for (let i = 0; i < samples.length; i++) {
		const { signed, lid, hook, sinYaw, cosYaw } = samples[i];
		const pitch = eyePitch + lid * halfHeight + signed * angle + hook;
		const ring = radius * Math.cos(pitch);
		pos.setXYZ(i + 1, ring * sinYaw, radius * Math.sin(pitch), ring * cosYaw);
	}
	pos.needsUpdate = true;
	geo.computeVertexNormals();
}
function attachEyes(headPivot, { eyeRimMat, eyeGlowMat }) {
	const eyeLRimGeo = buildCurvedEyeGeometry();
	const eyeRRimGeo = buildCurvedEyeGeometry();
	const eyeLGlowGeo = buildCurvedEyeGeometry();
	const eyeRGlowGeo = buildCurvedEyeGeometry();
	let lastOpen, lastSlant;
	function updateEyes(open, slant) {
		if (open === lastOpen && slant === lastSlant) return;
		updateCurvedEyeGeometry(eyeLRimGeo, leftRim, .2245, open, slant);
		updateCurvedEyeGeometry(eyeRRimGeo, rightRim, .2245, open, slant);
		updateCurvedEyeGeometry(eyeLGlowGeo, leftGlow, eyeSurface, open, slant);
		updateCurvedEyeGeometry(eyeRGlowGeo, rightGlow, eyeSurface, open, slant);
		lastOpen = open;
		lastSlant = slant;
	}
	updateEyes(1, .15);
	const eyeLRim = new T.Mesh(eyeLRimGeo, eyeRimMat);
	const eyeRRim = new T.Mesh(eyeRRimGeo, eyeRimMat);
	const eyeLGlow = new T.Mesh(eyeLGlowGeo, eyeGlowMat);
	const eyeRGlow = new T.Mesh(eyeRGlowGeo, eyeGlowMat);
	eyeLRim.name = "eye_L_rim";
	eyeRRim.name = "eye_R_rim";
	eyeLGlow.name = "eye_L_glow";
	eyeRGlow.name = "eye_R_glow";
	headPivot.add(eyeLRim, eyeRRim, eyeLGlow, eyeRGlow);
	return updateEyes;
}
function attachIrises(frame, expressions, eyeBaseCol) {
	const { headPivot } = frame;
	const irises = [];
	if (expressions.some((e) => e.pupil != null)) {
		const irisGeo = new T.CircleGeometry(1, 36);
		const pupilGeo = new T.CircleGeometry(.51, 26);
		const glintGeo = new T.CircleGeometry(.16, 14);
		const outer = new T.MeshBasicMaterial({ color: eyeBaseCol.clone().multiplyScalar(.5) });
		const inner = new T.MeshBasicMaterial({ color: colors.pupil });
		const glint = new T.MeshBasicMaterial({ color: colors.glint });
		for (const side of [1, -1]) {
			const iris = new T.Mesh(irisGeo, outer);
			const normal = new T.Vector3().fromArray(frame.eye(side)).normalize();
			iris.position.copy(normal).multiplyScalar(.2281);
			iris.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal);
			const pupil = new T.Mesh(pupilGeo, inner), specular = new T.Mesh(glintGeo, glint);
			pupil.position.z = .04;
			specular.position.set(-.31, .32, .08);
			iris.add(pupil, specular);
			headPivot.add(iris);
			irises.push(iris);
		}
	}
	return irises;
}
function attachFace(frame, expressions, materials) {
	const { headPivot } = frame;
	const { eyeGlowMat, eyeBaseCol, eyeHotCol } = materials;
	const updateEyes = attachEyes(headPivot, materials);
	const irises = attachIrises(frame, expressions, eyeBaseCol);
	const tearMat = new T.MeshBasicMaterial({
		color: colors.tear,
		transparent: true,
		opacity: .92
	});
	const tearGeo = new T.SphereGeometry(.015, 10, 8);
	tearGeo.scale(.72, 1.35, .72);
	const tearL = new T.Mesh(tearGeo, tearMat);
	const tearR = new T.Mesh(tearGeo, tearMat);
	tearL.visible = false;
	tearR.visible = false;
	headPivot.add(tearL, tearR);
	const tmpEyeCol = new T.Color();
	return (expState) => {
		const openAmt = clamp$1(expState?.eyeOpen ?? 1, .06, 1.48);
		const slant = clamp$1((expState?.browFurrow ?? .15) - (expState?.browRaise ?? 0) * .85, -.75, 1.25);
		const mana = clamp$1(expState?.manaSpark ?? 0, 0, 1);
		updateEyes(openAmt, slant);
		tmpEyeCol.copy(eyeBaseCol).lerp(eyeHotCol, mana * .72);
		eyeGlowMat.color.copy(tmpEyeCol);
		eyeGlowMat.emissive.copy(tmpEyeCol);
		eyeGlowMat.emissiveIntensity = 1.65 + mana * 2.15;
		for (const iris of irises) {
			const size = Math.min(.012 * openAmt, .018 * (expState?.pupil ?? 0));
			iris.visible = size > 8e-4;
			iris.scale.setScalar(size);
		}
		const tears = expState?.tears ?? 0;
		const tDrop = expState?.tearDrop ?? 0;
		if (tears > .32 || tDrop > .02) {
			const dropY = -.05 - tDrop * .095;
			tearL.visible = tears > .32;
			tearR.visible = true;
			tearL.position.set(.088, dropY, headRadius - .022);
			tearR.position.set(-.088, dropY, headRadius - .022);
			tearMat.opacity = clamp$1(Math.max(tears, tDrop > 0 ? .95 : 0), 0, .95);
		} else {
			tearL.visible = false;
			tearR.visible = false;
		}
	};
}
//#endregion
//#region src/actors/dummy.js
const PI = Math.PI;
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const smoothstep = (a, b, x) => {
	const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
	return t * t * (3 - 2 * t);
};
const DUMMY_PALETTES = {
	silhouette: {
		body: "#f3f5f8",
		shadow: "#c4ccd8",
		ink: "#151820",
		eye: "#ff6b3d",
		eyeHot: "#ffd27a",
		cape: "#282d3a",
		trim: "#525c75"
	},
	mannequin: {
		body: "#f5f6f8",
		shadow: "#c9cfd9",
		ink: "#151820",
		eye: "#ff703c",
		eyeHot: "#ffd882",
		cape: "#3a404f",
		trim: "#7d879b"
	},
	knight: {
		body: "#eef2f8",
		shadow: "#bcc6d6",
		ink: "#141822",
		eye: "#ff8d2c",
		eyeHot: "#ffe28a",
		cape: "#7a1f2c",
		trim: "#e5b54c"
	},
	mage: {
		body: "#f2f5fb",
		shadow: "#c0cbe0",
		ink: "#141824",
		eye: "#3ce0ff",
		eyeHot: "#d8ffff",
		cape: "#223266",
		trim: "#5ad8ff"
	},
	archmage_ivory: {
		body: "#f7f8fc",
		shadow: "#cbd2e0",
		ink: "#161922",
		eye: "#ff4c36",
		eyeHot: "#ffe08c",
		cape: "#f4f6fb",
		trim: "#e8ba4a"
	},
	archmage_dusk: {
		body: "#34394a",
		shadow: "#1d202c",
		ink: "#0d0f16",
		eye: "#c478ff",
		eyeHot: "#b4f4ff",
		cape: "#1e1a2f",
		trim: "#9a68f0"
	},
	archmage_witch: {
		body: "#282d3b",
		shadow: "#161924",
		ink: "#0c0e14",
		eye: "#3ef096",
		eyeHot: "#d2ffe8",
		cape: "#141824",
		trim: "#34d884"
	}
};
let sharedToonGrad = null;
function getToonGradient() {
	if (sharedToonGrad) return sharedToonGrad;
	const data = new Uint8Array([
		158,
		158,
		158,
		255,
		176,
		176,
		176,
		255,
		244,
		244,
		244,
		255,
		255,
		255,
		255,
		255
	]);
	const tex = new T.DataTexture(data, 4, 1, T.RGBAFormat);
	tex.minFilter = T.NearestFilter;
	tex.magFilter = T.NearestFilter;
	tex.generateMipmaps = false;
	tex.needsUpdate = true;
	tex.userData = { shared: true };
	sharedToonGrad = tex;
	return tex;
}
let sharedShadowTex = null;
function getShadowTexture() {
	if (sharedShadowTex) return sharedShadowTex;
	const n = 64, data = new Uint8Array(n * n * 4);
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
		const dx = x / (n - 1) * 2 - 1, dy = y / (n - 1) * 2 - 1;
		const a = Math.pow(clamp(1 - Math.hypot(dx, dy), 0, 1), 1.85) * .52;
		const idx = (y * n + x) * 4;
		data[idx] = 10;
		data[idx + 1] = 12;
		data[idx + 2] = 18;
		data[idx + 3] = Math.round(a * 255);
	}
	const tex = new T.DataTexture(data, n, n, T.RGBAFormat);
	tex.minFilter = T.LinearFilter;
	tex.magFilter = T.LinearFilter;
	tex.generateMipmaps = false;
	tex.needsUpdate = true;
	tex.userData = { shared: true };
	sharedShadowTex = tex;
	return tex;
}
const shoulderY = .835;
const shoulderRadius = .172;
function dummyPosture(frame, bones, chest, headY, velocity, tSec, seedHash) {
	const { base, tilt, center, gaze } = frame;
	const { spine, chest: rib, pelvis, neck, head } = bones;
	const pitch = clamp((spine[0] + rib[0]) * .72 + velocity.z * .038, -.52, .58);
	const roll = clamp(rib[2] * .65 - velocity.x * .042, -.42, .42);
	const yaw = clamp((pelvis[1] + rib[1]) * .55, -.85, .85);
	const hover = Math.sin(tSec * 3.1 + seedHash * .37) * .022;
	const crouch = clamp(1.52 - headY, -.18, .48);
	const stretch = clamp(1 + velocity.length() * .012 - crouch * .18 + Math.sin(tSec * 3.1 + seedHash) * .01, .84, 1.12);
	base.set(chest.x * .35, Math.max(.08, chest.y - .925 + hover), chest.z * .35);
	tilt.set(pitch, yaw, roll);
	center.set(0, 1.007 * stretch + headRadius + .012, 0).applyEuler(tilt).add(base);
	gaze.set(clamp((neck[0] + head[0]) * .62 + pitch * .22, -.55, .55), clamp((neck[1] + head[1]) * .72 + yaw * .45, -1.05, 1.05), clamp((neck[2] + head[2]) * .55 + roll * .28, -.45, .45));
	return stretch;
}
function createDummyFrame(root) {
	const dummyRoot = new T.Group(), torsoPivot = new T.Group(), headPivot = new T.Group();
	dummyRoot.name = "cel_dummy_root";
	torsoPivot.name = "dummy_torso_pivot";
	headPivot.name = "dummy_head_pivot";
	root.add(dummyRoot);
	dummyRoot.add(torsoPivot, headPivot);
	const inv = new T.Matrix4(), rotation = new T.Quaternion(), point = new T.Vector3();
	const velocity = new T.Vector3();
	const frame = {
		base: new T.Vector3(),
		tilt: new T.Euler(),
		center: new T.Vector3(),
		gaze: new T.Euler()
	};
	function apply(skel, pose, previous, dt, tSec, seedHash) {
		inv.copy(root.matrixWorld).invert();
		const height = point.set(0, .06, 0).applyMatrix4(skel.bones.head.matrixWorld).applyMatrix4(inv).y;
		const chest = point.setFromMatrixPosition(skel.sockets.chest.matrixWorld).applyMatrix4(inv);
		const [x, y, z] = pose.rootPosition;
		if (previous) velocity.set(x - previous[0], y - previous[1], z - previous[2]).divideScalar(dt);
		else velocity.fromArray(pose.velocity);
		velocity.applyQuaternion(rotation.copy(root.quaternion).invert());
		const stretch = dummyPosture(frame, pose.bones, chest, height, velocity, tSec, seedHash);
		const { base, tilt, center, gaze } = frame;
		const width = 1 / Math.sqrt(stretch);
		torsoPivot.position.copy(base);
		torsoPivot.rotation.copy(tilt);
		torsoPivot.scale.set(width, stretch, width);
		headPivot.position.copy(center);
		headPivot.rotation.copy(gaze);
		headPivot.updateMatrixWorld(true);
	}
	return {
		dummyRoot,
		torsoPivot,
		headPivot,
		velocity,
		apply,
		eye: eyeAnchor,
		headRadius
	};
}
function buildPillGeometry(seg = 44) {
	const pts = [];
	const rBot = .218, rTop = shoulderRadius, yBot = .218, yTop = shoulderY;
	const botSteps = 12;
	for (let i = 0; i <= botSteps; i++) {
		const a = -PI * .5 + i / botSteps * PI * .5;
		pts.push(new T.Vector2(Math.max(1e-4, Math.cos(a) * rBot), yBot + Math.sin(a) * rBot));
	}
	const midSteps = 10;
	for (let i = 1; i < midSteps; i++) {
		const f = i / midSteps;
		const r = rBot + (rTop - rBot) * smoothstep(0, 1, f);
		pts.push(new T.Vector2(r, yBot + (yTop - yBot) * f));
	}
	const topSteps = 12;
	for (let i = 0; i <= topSteps; i++) {
		const a = i / topSteps * PI * .5;
		pts.push(new T.Vector2(Math.max(1e-4, Math.cos(a) * rTop), yTop + Math.sin(a) * rTop));
	}
	const geo = new T.LatheGeometry(pts, seg);
	geo.computeVertexNormals();
	return geo;
}
function buildOutlineGeometry(srcGeo, thickness) {
	const geo = srcGeo.clone();
	geo.computeVertexNormals();
	const pos = geo.attributes.position;
	const norm = geo.attributes.normal;
	for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + norm.getX(i) * thickness, pos.getY(i) + norm.getY(i) * thickness, pos.getZ(i) + norm.getZ(i) * thickness);
	pos.needsUpdate = true;
	return geo;
}
function attachHands(dummyRoot, bodyMat, inkMat) {
	const handGeo = new T.SphereGeometry(.112, 28, 20);
	const handInkGeo = buildOutlineGeometry(handGeo, .01);
	function attach(name) {
		const node = new T.Group();
		node.name = name;
		const mesh = new T.Mesh(handGeo, bodyMat);
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		node.add(mesh, new T.Mesh(handInkGeo, inkMat));
		dummyRoot.add(node);
		return node;
	}
	const handLNode = attach("dummy_hand_L");
	const handRNode = attach("dummy_hand_R");
	const kickNode = attach("dummy_kick_R");
	kickNode.visible = false;
	kickNode.scale.set(.91, .85, 1.62);
	return {
		handLNode,
		handRNode,
		kickNode
	};
}
function attachShadows(dummyRoot, torsoPivot) {
	const shadMatBody = new T.MeshBasicMaterial({
		map: getShadowTexture(),
		transparent: true,
		depthWrite: false,
		opacity: .62
	});
	const shadMatHand = new T.MeshBasicMaterial({
		map: getShadowTexture(),
		transparent: true,
		depthWrite: false,
		opacity: .42
	});
	const shadGeo = new T.PlaneGeometry(1, 1).rotateX(-PI * .5);
	const bodyShadow = new T.Mesh(shadGeo, shadMatBody);
	const handLShadow = new T.Mesh(shadGeo, shadMatHand);
	const handRShadow = new T.Mesh(shadGeo, shadMatHand);
	bodyShadow.name = "dummy_shadow_body";
	handLShadow.name = "dummy_shadow_handL";
	handRShadow.name = "dummy_shadow_handR";
	bodyShadow.renderOrder = 1;
	handLShadow.renderOrder = 1;
	handRShadow.renderOrder = 1;
	dummyRoot.add(bodyShadow, handLShadow, handRShadow);
	return (pose, vHandL, vHandR) => {
		const alt = Math.max(0, pose.rootPosition?.[1] ?? 0);
		const groundVis = clamp(1 - alt * .18, 0, 1);
		const shadowY = -alt + .012;
		bodyShadow.visible = groundVis > .03;
		handLShadow.visible = groundVis > .03;
		handRShadow.visible = groundVis > .03;
		if (groundVis > .03) {
			const bScale = .82 + alt * .12;
			bodyShadow.position.set(torsoPivot.position.x - .06, shadowY, torsoPivot.position.z - .05);
			bodyShadow.scale.set(bScale * .85, 1, bScale * 1.15);
			shadMatBody.opacity = .58 * groundVis;
			handLShadow.position.set(vHandL.x - .08, shadowY + .001, vHandL.z - .06);
			handLShadow.scale.setScalar(.34 + vHandL.y * .08);
			handRShadow.position.set(vHandR.x - .08, shadowY + .001, vHandR.z - .06);
			handRShadow.scale.setScalar(.34 + vHandR.y * .08);
			shadMatHand.opacity = .38 * groundVis;
		}
	};
}
function evalExpressions(expressions, tSec, duration = 4, seedHash = 0, st = {}) {
	st.eyeOpen = 1;
	st.browFurrow = .18;
	st.browRaise = 0;
	st.tears = 0;
	st.tearDrop = 0;
	st.pupil = 0;
	st.manaSpark = 0;
	const dur = Math.max(1e-5, duration);
	const tNorm = clamp(tSec / dur, 0, 1);
	if (Array.isArray(expressions)) for (const cue of expressions) {
		if (!cue) continue;
		let a = 0, b = 1;
		if (Array.isArray(cue.at) && cue.at.length >= 2) {
			a = cue.at[0];
			b = cue.at[1];
			if (a > 1 || b > 1) {
				a /= dur;
				b /= dur;
			}
		} else if (cue.start !== void 0 && cue.end !== void 0) {
			a = cue.start / dur;
			b = cue.end / dur;
		}
		const pad = Math.min(.018, (b - a) * (cue.fade ?? .22));
		if (tNorm < a - pad || tNorm > b + pad) continue;
		const wIn = smoothstep(a - pad, a + pad, tNorm);
		const wOut = cue.hold ? 1 : 1 - smoothstep(b - pad, b + pad, tNorm);
		const localU = clamp((tNorm - a) / Math.max(1e-5, b - a), 0, 1);
		const w = wIn * wOut * (cue.ramp ? localU : 1);
		if (cue.blink !== void 0) st.eyeOpen = st.eyeOpen * (1 - w) + (1 - clamp(cue.blink, 0, .96)) * w;
		if (cue.eyeWide !== void 0) st.eyeOpen = st.eyeOpen * (1 - w) + (1 + cue.eyeWide * .48) * w;
		if (cue.eyeOpen !== void 0) st.eyeOpen = st.eyeOpen * (1 - w) + cue.eyeOpen * w;
		if (cue.browAngry !== void 0) st.browFurrow = st.browFurrow * (1 - w) + (.2 + cue.browAngry * .95) * w;
		if (cue.grimace !== void 0) st.browFurrow = Math.max(st.browFurrow, (.3 + cue.grimace * .75) * w);
		if (cue.browSad !== void 0) st.browRaise = st.browRaise * (1 - w) + cue.browSad * .9 * w;
		if (cue.pupil !== void 0) st.pupil = Math.max(st.pupil, clamp(cue.pupil, 0, 1) * w);
		if (cue.manaSpark !== void 0) st.manaSpark = Math.max(st.manaSpark, cue.manaSpark * w);
		if (cue.tears !== void 0) st.tears = Math.max(st.tears, cue.tears * w);
		if (cue.tearPool !== void 0) st.tears = Math.max(st.tears, cue.tearPool * .75 * w);
		if (cue.tearDrop !== void 0 && cue.tearDrop > 0) st.tearDrop = Math.max(st.tearDrop, localU * cue.tearDrop * w);
	}
	const blinkPeriod = 4.1 + seedHash % 7 * .23;
	const bPhase = (tSec + seedHash * .31) % blinkPeriod;
	if (bPhase > blinkPeriod - .14 && st.eyeOpen > .65) {
		const u = (bPhase - (blinkPeriod - .14)) / .14;
		const blink = Math.sin(u * PI);
		st.eyeOpen = Math.max(.08, st.eyeOpen * (1 - blink * .88));
	}
	return st;
}
function buildCelDummy(skel, style, hasCloak, colors, isGhost, expressions = []) {
	const pal = { ...DUMMY_PALETTES[style] ?? DUMMY_PALETTES.silhouette };
	if (Array.isArray(colors) && colors.length === 3 && !DUMMY_PALETTES[style]) {
		pal.body = colors[1];
		pal.eye = colors[2];
	}
	const opacity = isGhost ? .42 : 1;
	const grad = getToonGradient();
	const bodyMat = new T.MeshToonMaterial({
		color: pal.body,
		gradientMap: grad,
		transparent: isGhost,
		opacity
	});
	const inkMat = new T.MeshBasicMaterial({
		color: pal.ink,
		side: T.BackSide,
		transparent: isGhost,
		opacity
	});
	const eyes = eyeMaterials(pal, isGhost, opacity);
	const { dummyRoot, torsoPivot, headPivot, velocity } = skel.frame;
	const pillGeo = buildPillGeometry(44);
	const pillMesh = new T.Mesh(pillGeo, bodyMat);
	pillMesh.name = "dummy_torso";
	pillMesh.castShadow = true;
	pillMesh.receiveShadow = true;
	const pillInk = new T.Mesh(buildOutlineGeometry(pillGeo, .014), inkMat);
	pillInk.name = "dummy_torso_ink";
	torsoPivot.add(pillMesh, pillInk);
	const cape = hasCloak ? createPhysicsCape(pal, isGhost, grad) : null;
	if (cape) torsoPivot.add(cape.group);
	const headGeo = new T.SphereGeometry(headRadius, 36, 26);
	const headMesh = new T.Mesh(headGeo, bodyMat);
	headMesh.name = "dummy_head";
	headMesh.castShadow = true;
	headMesh.receiveShadow = true;
	const headInk = new T.Mesh(buildOutlineGeometry(headGeo, .013), inkMat);
	headInk.name = "dummy_head_ink";
	headPivot.add(headMesh, headInk);
	const updateFace = attachFace(skel.frame, expressions, eyes);
	const { handLNode, handRNode, kickNode } = attachHands(dummyRoot, bodyMat, inkMat);
	const updateShadows = attachShadows(dummyRoot, torsoPivot);
	const vHandL = new T.Vector3(), vHandR = new T.Vector3(), vInvRoot = new T.Matrix4();
	function update(tSec, pose, expState, windMag, seedHash) {
		skel.root.updateMatrixWorld(true);
		vInvRoot.copy(skel.root.matrixWorld).invert();
		skel.sockets.hand_L.getWorldPosition(vHandL).applyMatrix4(vInvRoot);
		skel.sockets.hand_R.getWorldPosition(vHandR).applyMatrix4(vInvRoot);
		handLNode.position.copy(vHandL);
		handRNode.position.copy(vHandR);
		kickNode.visible = pose.clip === "spinning_kick";
		if (kickNode.visible) {
			skel.sockets.foot_R.getWorldPosition(kickNode.position).applyMatrix4(vInvRoot);
			const u = pose.clipPhase;
			const fade = T.MathUtils.smoothstep(u, .04, .22) * (1 - T.MathUtils.smoothstep(u, .78, .96));
			kickNode.scale.set(.91 * fade, .85 * fade, 1.62 * fade);
		}
		updateFace(expState);
		updateShadows(pose, vHandL, vHandR);
		if (cape) cape.update(tSec, velocity, windMag, seedHash);
	}
	return {
		dummyRoot,
		handLNode,
		handRNode,
		update
	};
}
//#endregion
//#region src/actors/skeleton.js
function buildSkeleton(weapon = "sword") {
	const root = new T.Group();
	root.name = "actor_root";
	const bones = {};
	const makeBone = (name, parent, pos) => {
		const n = new T.Group();
		n.name = name;
		n.position.set(pos[0], pos[1], pos[2]);
		parent.add(n);
		bones[name] = n;
		return n;
	};
	const pelvis = makeBone("pelvis", root, [
		0,
		.94,
		0
	]);
	const chest = makeBone("chest", makeBone("spine", pelvis, [
		0,
		.14,
		0
	]), [
		0,
		.22,
		0
	]);
	const head = makeBone("head", makeBone("neck", chest, [
		0,
		.21,
		0
	]), [
		0,
		.12,
		0
	]);
	const handL = makeBone("handL", makeBone("forearmL", makeBone("upperArmL", makeBone("shoulderL", chest, [
		.18,
		.17,
		0
	]), [
		.06,
		-.02,
		0
	]), [
		0,
		-.28,
		0
	]), [
		0,
		-.26,
		0
	]);
	const handR = makeBone("handR", makeBone("forearmR", makeBone("upperArmR", makeBone("shoulderR", chest, [
		-.18,
		.17,
		0
	]), [
		-.06,
		-.02,
		0
	]), [
		0,
		-.28,
		0
	]), [
		0,
		-.26,
		0
	]);
	const footL = makeBone("footL", makeBone("shinL", makeBone("thighL", pelvis, [
		.105,
		-.04,
		0
	]), [
		0,
		-.44,
		0
	]), [
		0,
		-.44,
		0
	]);
	const footR = makeBone("footR", makeBone("shinR", makeBone("thighR", pelvis, [
		-.105,
		-.04,
		0
	]), [
		0,
		-.44,
		0
	]), [
		0,
		-.44,
		0
	]);
	const cloak = [];
	let cParent = chest;
	for (let i = 0; i < 6; i++) {
		const seg = new T.Group();
		seg.name = "cloak_" + i;
		seg.position.set(0, i === 0 ? .17 : -.19, i === 0 ? -.12 : 0);
		cParent.add(seg);
		cloak.push(seg);
		cParent = seg;
	}
	const hairL = [], hairR = [];
	let pL = head, pR = head;
	for (let i = 0; i < 4; i++) {
		const sL = new T.Group();
		sL.name = "hairL_" + i;
		sL.position.set(i === 0 ? .095 : 0, i === 0 ? .14 : -.14, i === 0 ? -.05 : 0);
		pL.add(sL);
		hairL.push(sL);
		pL = sL;
		const sR = new T.Group();
		sR.name = "hairR_" + i;
		sR.position.set(i === 0 ? -.095 : 0, i === 0 ? .14 : -.14, i === 0 ? -.05 : 0);
		pR.add(sR);
		hairR.push(sR);
		pR = sR;
	}
	const makeSocket = (name, parent, pos) => {
		const n = new T.Object3D();
		n.name = name;
		n.position.set(pos[0], pos[1], pos[2]);
		parent.add(n);
		return n;
	};
	const frame = createDummyFrame(root);
	const { headPivot, headRadius } = frame;
	const sockets = {
		origin: makeSocket("origin", root, [
			0,
			0,
			0
		]),
		chest: makeSocket("chest", chest, [
			0,
			.08,
			0
		]),
		head: makeSocket("head", headPivot, [
			0,
			0,
			0
		]),
		face: makeSocket("face", headPivot, [
			0,
			0,
			headRadius
		]),
		eye_L: makeSocket("eye_L", headPivot, frame.eye(1)),
		eye_R: makeSocket("eye_R", headPivot, frame.eye(-1)),
		mouth: makeSocket("mouth", headPivot, [
			0,
			-.08,
			.207
		]),
		hair_back: makeSocket("hair_back", headPivot, [
			0,
			0,
			-headRadius
		]),
		boots: makeSocket("boots", root, [
			0,
			.16,
			.04
		]),
		hand_L: makeSocket("hand_L", handL, [
			0,
			-.04,
			0
		]),
		hand_R: makeSocket("hand_R", handR, [
			0,
			-.04,
			0
		]),
		foot_L: makeSocket("foot_L", footL, [
			0,
			-.05,
			.06
		]),
		foot_R: makeSocket("foot_R", footR, [
			0,
			-.05,
			.06
		]),
		front_guard: makeSocket("front_guard", chest, [
			0,
			.06,
			.68
		]),
		advance_guard: makeSocket("advance_guard", root, [
			0,
			1.22,
			2.24
		]),
		gravity_focus: makeSocket("gravity_focus", root, [
			0,
			0,
			0
		]),
		vortex_guard: makeSocket("vortex_guard", root, [
			0,
			0,
			2.74
		])
	};
	const hilt = new T.Group();
	hilt.name = "weapon_hilt";
	sockets.hand_R.add(hilt);
	Object.assign(sockets, attachWeaponSockets(hilt, weapon));
	return {
		root,
		bones,
		cloak,
		hairL,
		hairR,
		sockets,
		hilt,
		weapon,
		frame,
		grip: createGripSolver()
	};
}
function createGripSolver() {
	const local = new T.Matrix4(), point = new T.Vector3(), chest = new T.Vector3();
	const applyAction = createActionGrip();
	const direction = new T.Vector3(), forward = new T.Vector3(0, 0, 1);
	function place(socket, side, root) {
		socket.position.set(0, -.04, 0);
		socket.updateWorldMatrix(true, false);
		point.setFromMatrixPosition(socket.matrixWorld).applyMatrix4(local);
		const dx = point.x - chest.x, dz = point.z - chest.z, r = Math.hypot(dx, dz);
		const clearance = 1 - T.MathUtils.smoothstep(Math.abs(point.y - chest.y), .58, .69);
		if (clearance > 0 && r < .36) {
			const radius = r + (.36 - r) * clearance;
			point.x = chest.x + (r > 1e-4 ? dx / r : side) * radius;
			point.z = chest.z + (r > 1e-4 ? dz / r : 0) * radius;
			point.applyMatrix4(root.matrixWorld);
			socket.position.copy(socket.parent.worldToLocal(point));
		}
		socket.updateWorldMatrix(false, false);
	}
	const former = new T.Quaternion(), current = new T.Quaternion();
	const origin = new T.Vector3(), start = new T.Vector3(), end = new T.Vector3(), pole = new T.Vector3();
	function project(node, root, heading, distance, lift, source) {
		if (source) node.position.setFromMatrixPosition(source.matrixWorld);
		else node.position.setFromMatrixPosition(root.matrixWorld);
		node.position.x += Math.sin(heading) * distance * root.scale.x;
		node.position.y += lift * root.scale.y;
		node.position.z += Math.cos(heading) * distance * root.scale.z;
		node.position.applyMatrix4(local);
		node.updateMatrixWorld(true);
	}
	function aim(q, target, clip, sockets, hilt) {
		q.copy(hilt.quaternion);
		if (!target) return;
		direction.fromArray(target);
		sockets.hand_R.worldToLocal(direction);
		if (direction.lengthSq() < 1e-10) return;
		if (clip === "staff_slam_ground") forward.copy(sockets.weapon_tip.position).normalize();
		else forward.set(0, 0, 1);
		q.setFromUnitVectors(forward, direction.normalize());
	}
	return (skel, pose) => {
		const { root, sockets, hilt } = skel;
		local.copy(root.matrixWorld).invert();
		chest.setFromMatrixPosition(sockets.chest.matrixWorld).applyMatrix4(local);
		chest.set(chest.x * .35, chest.y - .26, chest.z * .35);
		place(sockets.hand_L, 1, root);
		place(sockets.hand_R, -1, root);
		hilt.quaternion.identity();
		applyAction(skel, pose);
		const blend = pose.aimTransition;
		if (pose.aimAt || blend) if (blend?.from && pose.aimAt && blend.clip !== "staff_slam_ground" && pose.clip !== "staff_slam_ground") {
			const u = blend.weight;
			origin.setFromMatrixPosition(sockets.hand_R.matrixWorld);
			start.fromArray(blend.from).sub(origin).normalize();
			end.fromArray(pose.aimAt).sub(origin).normalize();
			const lift = Math.max(0, -start.dot(end)) * 2 * u * (1 - u);
			if (Math.abs(start.y) > .98) pole.set(1, 0, 0);
			else pole.set(0, 1, 0);
			start.lerp(end, u).addScaledVector(pole, lift).add(origin);
			sockets.hand_R.worldToLocal(start);
			if (start.lengthSq() > 1e-10) hilt.quaternion.setFromUnitVectors(forward.set(0, 0, 1), start.normalize());
		} else {
			aim(current, pose.aimAt, pose.clip, sockets, hilt);
			if (blend) {
				aim(former, blend.from, blend.clip, sockets, hilt);
				hilt.quaternion.slerpQuaternions(former, current, blend.weight);
			} else hilt.quaternion.copy(current);
		}
		hilt.updateMatrixWorld(true);
		project(sockets.advance_guard, root, pose.heading, 2.24, 1.22);
		project(sockets.vortex_guard, root, pose.heading, 2.74, 0);
		const u = pose.clip === "singularity_palm_cast" ? T.MathUtils.smoothstep(pose.clipPhase, .055, .289) : 0;
		project(sockets.gravity_focus, root, pose.heading, 3.06 * u, .39 * u, sockets.hand_L);
	};
}
function applyPose(skel, pose) {
	skel.root.position.set(pose.rootPosition[0], pose.rootPosition[1], pose.rootPosition[2]);
	skel.root.rotation.set(pose.rootRotation[0], pose.rootRotation[1], pose.rootRotation[2]);
	skel.root.scale.setScalar(pose.scale ?? 1);
	for (const name of BONE_NAMES) {
		const b = skel.bones[name], r = pose.bones[name];
		if (b && r) b.rotation.set(r[0], r[1], r[2]);
	}
	for (let i = 0; i < skel.cloak.length; i++) {
		const c = pose.cloak[i];
		if (c) skel.cloak[i].rotation.set(c[0], c[1], c[2]);
	}
	for (let i = 0; i < skel.hairL.length; i++) {
		const hl = pose.hairL?.[i], hr = pose.hairR?.[i];
		if (hl) skel.hairL[i].rotation.set(hl[0], hl[1], hl[2]);
		if (hr) skel.hairR[i].rotation.set(hr[0], hr[1], hr[2]);
	}
	skel.root.updateMatrixWorld(true);
	skel.grip(skel, pose);
}
//#endregion
//#region src/actors/castDetail.js
2 * Math.PI;
function castAim(tracks) {
	const axis = new T.Vector3(), goal = new T.Vector3(), other = new T.Vector3();
	const swing = new T.Quaternion(), query = new T.Quaternion(), start = new T.Quaternion();
	return (skel, time) => {
		if (!tracks.length) return;
		const { hilt, sockets } = skel;
		let occupiedUntil = -Infinity;
		for (const cue of tracks) {
			if (time < cue.from || time > cue.until) continue;
			if (!cue.points && !cue.axis) continue;
			if (cue.points) {
				const index = (time - cue.from) / (cue.until - cue.from) * (cue.points.length - 1);
				const i = Math.min(cue.points.length - 2, Math.floor(index));
				goal.fromArray(cue.points[i]).lerp(other.fromArray(cue.points[i + 1]), index - i);
				sockets.hand_R.worldToLocal(goal);
			} else {
				sockets.hand_R.getWorldQuaternion(query);
				goal.fromArray(cue.axis).applyQuaternion(query.invert());
			}
			if (goal.lengthSq() < 1e-8) continue;
			const strength = smooth(Math.max(cue.from, Math.min(occupiedUntil, cue.start - .04)), cue.start, time) * (1 - smooth(cue.end, cue.until, time));
			occupiedUntil = Math.max(occupiedUntil, cue.end);
			axis.copy(sockets.staff_orb.position).normalize().applyQuaternion(hilt.quaternion);
			swing.setFromUnitVectors(axis, goal.normalize());
			start.copy(hilt.quaternion);
			hilt.quaternion.slerpQuaternions(start, swing.multiply(start), strength);
			hilt.updateMatrixWorld(true);
		}
	};
}
function castDetail(socket, tracks) {
	const cloud = new T.Group();
	cloud.name = "Casting focus";
	socket.add(cloud);
	const material = new T.MeshBasicMaterial({
		transparent: true,
		depthWrite: false,
		blending: T.AdditiveBlending
	});
	const flecks = new T.InstancedMesh(new T.OctahedronGeometry(1), material, 84);
	flecks.name = "Inward sparks";
	flecks.frustumCulled = false;
	flecks.renderOrder = 8;
	flecks.instanceMatrix.setUsage(T.DynamicDrawUsage);
	const ring = new T.Mesh(new T.TorusGeometry(1, .018, 4, 52, 5.56), material);
	ring.renderOrder = 8;
	cloud.add(flecks, ring);
	const particle = new T.Object3D(), hue = new T.Color(), white = new T.Color(16777215);
	function update(time) {
		const cue = tracks.findLast((c) => time >= c.from && time < c.start + .135);
		cloud.visible = !!cue;
		if (!cue) return;
		const u = smooth(cue.from, cue.start, time), release = smooth(cue.start, cue.start + .135, time);
		const power = u * (1 - release);
		const arc = .7 + Math.sin(7 * u) * .08;
		const size = cue.clash ? 1.38 : 1;
		hue.set(cue.color).lerp(white, .14 + .24 * u);
		material.color.copy(hue).multiplyScalar(1.05 + u);
		material.opacity = smooth(0, .27, u) * (1 - release) * .85;
		for (let i = 0; i < flecks.count; i++) {
			const n = i * .618034 % 1, near = i % 4 === 0;
			const f = (i * .2171 + time * (.8 + .28 * n) + u * u * .62) % 1;
			const a = i * 2.39996 + (i % 2 ? 1 : -1) * (f * arc + u * 2.3);
			const r = size * (.073 + (1 - f) ** 2 * (.32 + .51 * n)) * (1 - release * .7);
			const w = size * (.0028 + .0046 * n) * Math.sin(f * Math.PI) * (.38 + power);
			particle.position.set(Math.cos(a) * r, Math.sin(a) * r, (n - .6) * r * 1.52 + release * .84);
			particle.rotation.set(0, release * 1.47, a);
			particle.scale.set(w * (near ? 1 : 3 + u * 4), w, w);
			particle.updateMatrix();
			flecks.setMatrixAt(i, particle.matrix);
		}
		flecks.instanceMatrix.needsUpdate = true;
		ring.rotation.set(.16 * Math.sin(u * 6), .14 * Math.sin(u * 5), time * 2.9 + u * u * 5);
		ring.position.z = .035 + release * .33;
		ring.scale.setScalar(size * (.046 + .16 * u + .065 * Math.sin(u * Math.PI) + .28 * release));
	}
	update.group = cloud;
	return update;
}
//#endregion
//#region src/actors/castWake.js
const hz = 60;
const lead = 24;
const tail = 12;
const segments = 12;
const forward = new T.Vector3(0, 0, 1);
function bake(cue, sample) {
	const frames = [];
	for (let i = -24; i <= tail; i++) {
		const t = Math.max(0, cue.start + i / hz);
		const tip = new T.Vector3().fromArray(sample("staff_orb", t));
		const grip = new T.Vector3().fromArray(sample("hand_R", t));
		const speed = i === -24 ? 0 : tip.distanceTo(frames.at(-1).tip) * hz;
		frames.push({
			tip,
			grip,
			speed
		});
	}
	return {
		...cue,
		frames
	};
}
function motionFan(parent) {
	const geometry = new T.BufferGeometry(), indices = [];
	const widths = [
		.62,
		.965,
		1,
		1.055,
		1.068
	], gain = [
		0,
		.24,
		1,
		0,
		.68
	];
	const stride = widths.length;
	const buffer = () => new T.BufferAttribute(new Float32Array(13 * stride * 3), 3).setUsage(T.DynamicDrawUsage);
	const position = buffer(), color = buffer();
	for (let i = 0; i < segments; i++) for (const band of [
		0,
		1,
		3
	]) {
		const a = i * stride + band, b = a + stride;
		indices.push(a, b, a + 1, b, b + 1, a + 1);
	}
	geometry.setAttribute("position", position).setAttribute("color", color).setIndex(indices);
	const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({
		vertexColors: true,
		transparent: true,
		depthWrite: false,
		blending: T.AdditiveBlending,
		side: T.DoubleSide,
		forceSinglePass: true
	}));
	mesh.name = "Staff sweep";
	mesh.frustumCulled = false;
	mesh.renderOrder = 7;
	parent.add(mesh);
	const tip = new T.Vector3(), hand = new T.Vector3(), point = new T.Vector3();
	return (frames, age, hue) => {
		const frame = lead + age * hz;
		let peak = 0;
		for (let i = 0; i <= segments; i++) {
			const index = Math.max(0, frame - i);
			const low = Math.min(frames.length - 2, Math.floor(index));
			const a = frames[low], b = frames[low + 1], u = index - low;
			tip.lerpVectors(a.tip, b.tip, u);
			hand.lerpVectors(a.grip, b.grip, u);
			const power = smooth(.6, 9, a.speed + (b.speed - a.speed) * u) * smooth(0, 6, index) * (1 - i / segments) ** 1.5 * (1 - smooth(.02, tail / hz, age));
			peak = Math.max(peak, power);
			for (let j = 0; j < stride; j++) {
				const k = i * stride + j, value = power * gain[j];
				point.lerpVectors(hand, tip, widths[j]).toArray(position.array, k * 3);
				color.setXYZ(k, hue.r * value, hue.g * value, hue.b * value);
			}
		}
		mesh.visible = peak > .002;
		position.needsUpdate = color.needsUpdate = mesh.visible;
	};
}
function castWake(root, cues, sample) {
	const traces = cues.map((cue) => bake(cue, sample));
	const group = new T.Group();
	group.name = "Casting echoes";
	group.visible = false;
	group.matrixAutoUpdate = false;
	root.add(group);
	const fan = motionFan(group);
	const hue = new T.Color(), white = new T.Color(16777215), direction = new T.Vector3();
	const material = new T.MeshBasicMaterial({
		transparent: true,
		depthWrite: false,
		blending: T.AdditiveBlending,
		side: T.DoubleSide,
		forceSinglePass: true
	});
	const pulse = new T.Mesh(new T.RingGeometry(.963, 1, 56, 1, 0, 5.48), material);
	pulse.name = "Release arc";
	pulse.renderOrder = 8;
	group.add(pulse);
	function update(time) {
		const cue = traces.find((c) => time >= c.start - lead / hz && time < c.start + tail / hz);
		group.visible = !!cue;
		if (!cue) return;
		group.matrix.copy(root.matrix).invert();
		group.matrixWorldNeedsUpdate = true;
		const age = time - cue.start;
		hue.set(cue.color).lerp(white, .15);
		fan(cue.frames, age, hue);
		pulse.visible = age > 0;
		if (!pulse.visible) return;
		const { tip, grip } = cue.frames[lead];
		const u = age * hz / tail;
		direction.subVectors(tip, grip).normalize();
		pulse.position.copy(tip).addScaledVector(direction, .38 * u);
		pulse.quaternion.setFromUnitVectors(forward, direction);
		pulse.rotateZ(1.7 * u);
		pulse.scale.setScalar((cue.clash ? .54 : .38) * (1.3 - (1 - u) ** 3));
		material.color.copy(hue).multiplyScalar(1.8);
		material.opacity = smooth(0, .1, u) * (1 - smooth(.1, 1, u));
	}
	update.group = group;
	return update;
}
//#endregion
//#region src/actors/recovery.js
function recoveryPose(skeleton, dummy) {
	const { root, frame, sockets, hilt } = skeleton;
	const exit = root.position.clone();
	const rotation = root.quaternion.clone();
	const pivots = [frame.torsoPivot, frame.headPivot].map((node) => ({
		node,
		position: node.position.clone(),
		rotation: node.quaternion.clone(),
		scale: node.scale.clone()
	}));
	const hands = [[dummy.handLNode, sockets.hand_L], [dummy.handRNode, sockets.hand_R]].map(([node, socket]) => ({
		node,
		socket,
		position: node.position.clone()
	}));
	const point = new Vector3(), inverse = new Quaternion(), current = new Quaternion();
	const localHilt = root.getWorldQuaternion(new Quaternion()).invert().multiply(hilt.getWorldQuaternion(current));
	return {
		bind() {
			exit.sub(root.position);
		},
		apply(weight) {
			root.position.addScaledVector(exit, weight);
			root.quaternion.slerp(rotation, weight);
			for (const p of pivots) {
				p.node.position.lerp(p.position, weight);
				p.node.quaternion.slerp(p.rotation, weight);
				p.node.scale.lerp(p.scale, weight);
			}
			root.updateMatrixWorld(true);
			root.getWorldQuaternion(inverse).invert();
			hilt.getWorldQuaternion(current).premultiply(inverse).slerp(localHilt, weight);
			current.premultiply(inverse.invert());
			for (const hand of hands) {
				hand.node.position.lerp(hand.position, weight);
				root.localToWorld(point.copy(hand.node.position));
				hand.socket.position.copy(hand.socket.parent.worldToLocal(point));
			}
			hilt.quaternion.copy(current).premultiply(hilt.parent.getWorldQuaternion(inverse).invert());
			root.updateMatrixWorld(true);
		}
	};
}
//#endregion
//#region src/actors/rig.js
const DEFAULT_COLORS = {
	silhouette: [
		"#161922",
		"#f3f5f8",
		"#ff6b3d"
	],
	mannequin: [
		"#161922",
		"#f5f6f8",
		"#ff703c"
	],
	knight: [
		"#1c2330",
		"#eef2f8",
		"#ff8d2c"
	],
	mage: [
		"#16122c",
		"#f2f5fb",
		"#3ce0ff"
	],
	archmage_ivory: [
		"#1a2234",
		"#f7f8fc",
		"#f5c852"
	],
	archmage_witch: [
		"#0d1018",
		"#282d3b",
		"#3ef096"
	],
	archmage_dusk: [
		"#131020",
		"#34394a",
		"#c070ff"
	]
};
function decorateActor(skel, { style, hasCloak, weapon, isGhost, expressions }, colors) {
	const dummy = buildCelDummy(skel, style, hasCloak, colors, isGhost, expressions);
	const wBuilt = buildWeaponMesh(weapon, colors ?? (style === "archmage_dusk" ? DEFAULT_COLORS.archmage_dusk : null));
	skel.hilt.add(wBuilt.group);
	if (weapon === "bow") {
		skel.string = wBuilt.group.getObjectByName("bow_string");
		skel.arrow = wBuilt.group.getObjectByName("nocked_arrow");
	}
	return dummy;
}
function readSocketWorld(skel, socketName, outVec) {
	(skel.sockets[socketName] ?? skel.sockets.origin).getWorldPosition(outVec);
	return [
		outVec.x,
		outVec.y,
		outVec.z
	];
}
function readSocketOffsetWorld(skel, socketName, localOffset, outVec) {
	(skel.sockets[socketName] ?? skel.sockets.origin).getWorldPosition(outVec);
	const yaw = skel.root.rotation.y;
	const cy = Math.cos(yaw), sy = Math.sin(yaw);
	const ox = localOffset?.[0] ?? 0, oy = localOffset?.[1] ?? 0, oz = localOffset?.[2] ?? 0;
	return [
		outVec.x + ox * cy + oz * sy,
		outVec.y + oy,
		outVec.z - ox * sy + oz * cy
	];
}
const sampleSkelCache = /* @__PURE__ */ new Map();
function getKinematicRig(weapon) {
	const key = weapon || "sword";
	let skel = sampleSkelCache.get(key);
	if (!skel) {
		skel = buildSkeleton(key);
		sampleSkelCache.set(key, skel);
	}
	return skel;
}
function parseRigSpec(spec) {
	const rig = spec?.rig ?? spec ?? {};
	const rawStyle = rig.style ?? rig.type ?? spec?.style ?? spec?.type ?? "silhouette";
	const isHidden = rawStyle === "hidden";
	const isGhost = rawStyle === "ghost";
	const style = isHidden || isGhost ? "silhouette" : DUMMY_PALETTES[rawStyle] ? rawStyle : "silhouette";
	const weapon = rig.weapon ?? spec?.weapon ?? "sword";
	const hasCloak = rig.cloak !== void 0 ? Boolean(rig.cloak) : style === "knight" || style === "mage" || style === "archmage_ivory" || style === "archmage_witch" || style === "archmage_dusk";
	const colors = rig.colors ?? spec?.colors ?? null;
	const motions = rig.motions ?? spec?.motions ?? [];
	const expressions = rig.expressions ?? spec?.expressions ?? [];
	const rootPos = spec?.position ?? rig.position ?? [
		0,
		0,
		0
	];
	const rootRot = spec?.rotation ?? rig.rotation ?? [
		0,
		0,
		0
	];
	const scale = spec?.scale ?? rig.scale ?? 1;
	const seedHash = (spec?.as ?? "a").charCodeAt(0) * 17 + style.length * 31 & 255;
	return {
		style,
		weapon,
		hasCloak,
		colors,
		motions,
		motionSeconds: rig.motionSeconds,
		expressions,
		rootPos,
		rootRot,
		scale,
		isHidden,
		isGhost,
		seedHash
	};
}
function poseFor(cfg, tNorm) {
	return solvePose(cfg.motions, tNorm, cfg.rootPos, cfg.rootRot, cfg.scale, cfg.weapon, cfg.motionSeconds);
}
function applyFrame(skel, cfg, pose, tSec, duration) {
	const dt = .033;
	const prevNorm = Math.min(1, Math.max(0, tSec - dt) / duration);
	const previous = cfg.motionSeconds === duration ? null : tSec > 1e-4 ? sampleRootPosition(cfg.motions, prevNorm, cfg.rootPos, cfg.rootRot, cfg.motionSeconds) : pose.rootPosition;
	skel.frame.apply(skel, pose, previous, dt, tSec, cfg.seedHash);
}
function sampleSocket(spec, socketName, tSec = 0, duration = 4) {
	const cfg = parseRigSpec(spec);
	const dur = Math.max(1e-5, duration);
	const t = Math.max(0, tSec);
	const pose = poseFor(cfg, Math.min(1, t / dur));
	const kin = getKinematicRig(cfg.weapon);
	applyPose(kin, pose);
	if (kin.sockets[socketName]?.parent === kin.frame.headPivot) applyFrame(kin, cfg, pose, t, dur);
	return readSocketWorld(kin, socketName, new T.Vector3());
}
function createActor(spec, opts = {}) {
	const cfg = parseRigSpec(spec);
	const colors = cfg.colors ?? opts.palette ?? null;
	const visual = buildSkeleton(cfg.weapon);
	visual.root.name = spec?.as ?? "actor";
	const dummy = decorateActor(visual, cfg, colors);
	if (cfg.isHidden) visual.root.visible = false;
	const kinematic = buildSkeleton(cfg.weapon);
	const scratch = new T.Vector3(), expression = {};
	const defaultDuration = Math.max(1e-5, opts.duration ?? 4);
	let curT = 0, curDuration = defaultDuration, lastSample = -1, lastPose;
	let frameTime = -1, frameDuration = -1;
	let direct, prepare, wake, disposed = false;
	function setCastTrack(cues) {
		if (disposed) return;
		if (prepare) disposeTree(prepare.group);
		if (wake) disposeTree(wake.group);
		direct = castAim(cues);
		prepare = castDetail(visual.sockets.staff_orb, cues);
		frameTime = lastSample = -1;
		wake = castWake(visual.root, cues, sampleActorSocket);
	}
	function poseAt(tNorm) {
		if (lastSample === tNorm) return;
		lastPose = poseFor(cfg, tNorm);
		applyPose(kinematic, lastPose);
		direct?.(kinematic, tNorm * curDuration);
		lastSample = tNorm;
		frameTime = -1;
	}
	function prepareSocket(socketName, tSec, duration) {
		const dur = Math.max(1e-5, duration || defaultDuration), t = Math.max(0, tSec);
		poseAt(Math.min(1, t / dur));
		if (kinematic.sockets[socketName]?.parent !== kinematic.frame.headPivot) return;
		if (frameTime === t && frameDuration === dur) return;
		applyFrame(kinematic, cfg, lastPose, t, dur);
		frameTime = t;
		frameDuration = dur;
	}
	function update(tSec = 0, duration = defaultDuration, windMag = .45) {
		curT = Math.max(0, tSec);
		curDuration = Math.max(1e-5, duration || defaultDuration);
		const pose = poseFor(cfg, Math.min(1, curT / curDuration));
		applyPose(visual, pose);
		direct?.(visual, curT);
		prepare?.(curT);
		wake?.(curT);
		applyFrame(visual, cfg, pose, curT, curDuration);
		const expState = evalExpressions(cfg.expressions, curT, curDuration, cfg.seedHash, expression);
		dummy.update(curT, pose, expState, windMag, cfg.seedHash);
		return pose;
	}
	function getSocket(socketName) {
		visual.root.updateMatrixWorld(true);
		return readSocketWorld(visual, socketName, scratch);
	}
	function sampleActorSocket(socketName, tSec = curT, duration = curDuration) {
		prepareSocket(socketName, tSec, duration);
		return readSocketWorld(kinematic, socketName, scratch);
	}
	function sampleBlade(tNorm, base, tip) {
		poseAt(tNorm);
		base.setFromMatrixPosition(kinematic.sockets.weapon_base.matrixWorld);
		tip.setFromMatrixPosition(kinematic.sockets.weapon_tip.matrixWorld);
	}
	function sampleActorSocketOffset(socketName, localOffset, tSec = curT, duration = curDuration) {
		prepareSocket(socketName, tSec, duration);
		return readSocketOffsetWorld(kinematic, socketName, localOffset, scratch);
	}
	update(0, defaultDuration);
	return {
		group: visual.root,
		setCastTrack,
		captureRecovery: () => recoveryPose(visual, dummy),
		style: cfg.style,
		weapon: cfg.weapon,
		cloak: cfg.hasCloak,
		sockets: visual.sockets,
		update,
		getSocket,
		sampleBlade,
		sampleSocket: sampleActorSocket,
		sampleSocketOffset: sampleActorSocketOffset,
		dispose() {
			if (disposed) return;
			disposed = true;
			disposeTree(visual.root);
		}
	};
}
//#endregion
export { solvePose as i, sampleSocket as n, clipPeak as r, createActor as t };
