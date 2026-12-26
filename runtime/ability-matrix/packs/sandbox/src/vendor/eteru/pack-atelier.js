/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { i as glsl_exports, n as bindDrawUniforms, r as fxMaterial, t as applyPlayEnvelope } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { n as jumpGenerator, r as lcg } from "./rng.js";
import { r as sampleParticleDepth, t as depthSource } from "./particleDepth.js";
import { n as releaseResources } from "./dispose.js";
import { t as geometry_exports } from "./geometry.js";
import { a as mistControls, i as planCombat, o as mistSettings, t as combatConfig } from "./plan2.js";
import * as T from "three";
//#region src/packs/atelier/camera.js
const { sin: sin$1, PI: PI$1, min: min$1, max: max$1 } = Math;
const ease = (t, a, b) => {
	const u = min$1(1, max$1(0, (t - a) / (b - a)));
	return u * u * (3 - 2 * u);
};
function stages(s) {
	if (s.variant === 0) return [
		[0, "Needle Draw"],
		[.28, "Harmonic Corset"],
		[.74, "Seam Snap"],
		[.9, "Golden Afterglow"]
	];
	if (s.variant === 1) return [
		[0, "Armillary Spin"],
		[.26, "Frozen Shards"],
		[.7, "Temporal Rewind"],
		[.92, "Singularity"]
	];
	if (s.variant === 2) return [
		[0, "Hyphae Network"],
		[.28, "Chalice Canopy"],
		[.56, "Medusa Spores"],
		[.82, "Forest Breath"]
	];
	return [
		[0, "Magnetic Dipole"],
		[.28, "Rosensweig Spikes"],
		[.56, "Slag Bombardment"],
		[.82, "Forge Ricochet"]
	];
}
function move(state, frame, phase, travel, gate, sign, reach) {
	const push = min$1(1.1, travel / .75) * gate;
	const variant = state.variant;
	if (variant === 0) {
		const snap = ease(phase, .68, .82);
		frame.yaw += sign * reach * (.45 - .85 * ease(phase, .08, .88));
		frame.zoom += push * (.24 * ease(phase, .2, .68) - .32 * snap);
		frame.rush = .22 * reach * sin$1(PI$1 * snap);
	} else if (variant === 1) {
		const hold = ease(phase, .22, .32) * (1 - ease(phase, .68, .78));
		frame.yaw += sign * reach * (.65 * ease(phase, .24, .72));
		frame.lift += push * .85 * hold;
		frame.zoom += push * (.18 * hold - .25 * ease(phase, .72, .95));
	} else if (variant === 2) {
		frame.lift += push * (1.15 - .65 * ease(phase, .25, .85));
		frame.aim -= push * .35;
		frame.yaw += sign * reach * .38 * sin$1(PI$1 * phase);
	} else {
		const blast = ease(phase, .52, .68);
		frame.lift += push * (.6 + 1.1 * blast);
		frame.zoom -= push * .28 * blast;
		frame.rush = .26 * reach * sin$1(PI$1 * blast);
	}
}
const atelierCamera = {
	rig: "orbit",
	stages,
	move
};
//#endregion
//#region src/packs/atelier/flat.js
const { cos, sin, PI, min, max } = Math;
const TAU$4 = PI * 2;
const clamp$1 = (v, a, b) => max(a, min(b, v));
function drawAtelier(ctx, r, t) {
	const dur = max(.1, r.duration || 4);
	const p = r.loop ? t / dur % 1 : clamp$1(t / dur, 0, 1);
	const [shadow, mid, high] = r.colors;
	const span = r.weaveSpan ?? 1;
	const baseAlpha = ctx.globalAlpha;
	ctx.save();
	ctx.globalCompositeOperation = "lighter";
	const glow = (x, y, rad, alpha) => {
		const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
		g.addColorStop(0, high);
		g.addColorStop(.35, mid + "cc");
		g.addColorStop(1, shadow + "00");
		ctx.globalAlpha = clamp$1(alpha * baseAlpha, 0, 1);
		ctx.fillStyle = g;
		ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
	};
	if (r.variant === 0) {
		const snap = p < .74 ? 1 : max(.1, 1 - (p - .74) * 3.5);
		const rad = 1.4 * span * snap;
		glow(0, 1.3, rad * 1.2, .55);
		ctx.strokeStyle = high;
		ctx.lineWidth = .045;
		for (let i = 0; i < 6; i++) {
			const a = i / 6 * TAU$4 + p * 1.2;
			ctx.globalAlpha = clamp$1(.8 * baseAlpha, 0, 1);
			ctx.beginPath();
			ctx.moveTo(cos(a) * rad, .25);
			ctx.lineTo(cos(a + 2.1) * rad, 2.35);
			ctx.stroke();
		}
	} else if (r.variant === 1) {
		const tau = p < .26 ? p / .26 : p < .7 ? 1 : max(0, 1 - (p - .7) / .3);
		glow(0, 1.4, 1.8 * span, .5);
		for (let i = 0; i < 3; i++) {
			ctx.strokeStyle = i === 2 ? high : mid;
			ctx.lineWidth = .04;
			ctx.globalAlpha = clamp$1(.75 * baseAlpha, 0, 1);
			ctx.beginPath();
			ctx.ellipse(0, 1.4, (1.8 - i * .35) * span, (.7 + i * .35) * span, tau * (i + 1) * .6, 0, TAU$4);
			ctx.stroke();
		}
	} else if (r.variant === 2) {
		const breath = .6 + .4 * sin(p * TAU$4 * 2);
		glow(0, .25, 2 * span, .45 * breath);
		for (let i = 0; i < 8; i++) {
			const a = i / 8 * TAU$4;
			const sy = .3 + (p + i * .13) % 1 * 1.8;
			glow(cos(a) * .9 * span, sy, .22, .7);
		}
	} else {
		const erupt = p < .56 ? 0 : (p - .56) / .44;
		glow(0, 1.4, 1.5 * span * (1 + erupt), .75);
		ctx.fillStyle = shadow;
		ctx.globalAlpha = clamp$1(.9 * baseAlpha, 0, 1);
		ctx.beginPath();
		for (let i = 0; i <= 16; i++) {
			const a = i / 16 * TAU$4;
			const rr = (.75 + i % 2 * .45 * (1 - erupt * .5)) * span;
			const x = cos(a) * rr, y = 1.4 + sin(a) * rr;
			if (i === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		}
		ctx.closePath();
		ctx.fill();
	}
	ctx.restore();
}
//#endregion
//#region src/core/blocks.js
const blockSpecs = /* @__PURE__ */ new Map();
const blockRuntimes = /* @__PURE__ */ new Map();
const validId = (v) => typeof v === "string" && /^blk-[a-z0-9-]+$/.test(v);
function defineBlock(spec) {
	if (!validId(spec?.id)) throw Error("defineBlock: `id` must match ^blk-[a-z0-9-]+$");
	if (typeof spec.name !== "string" || !spec.name.trim()) throw Error("defineBlock " + spec.id + ": `name` is required");
	if (typeof spec.build !== "function") throw Error("defineBlock " + spec.id + ": `build(ctx, params)` function is required");
	const normalized = Object.freeze({
		id: spec.id,
		name: spec.name,
		description: spec.description ?? spec.name,
		archetype: spec.archetype ?? "aura-trail",
		role: spec.role ?? "attack",
		type: spec.type ?? "aura",
		element: spec.element ?? "Arcane",
		scale: spec.scale ?? "medium",
		playback: spec.playback ?? "once",
		previewSurface: spec.previewSurface ?? false,
		duration: spec.duration ?? 2.5,
		params: Object.freeze({ ...spec.params }),
		anchors: Object.freeze({ ...spec.anchors }),
		events: Object.freeze([...spec.events ?? []]),
		actions: Object.freeze([...spec.actions ?? [
			"start",
			"stop",
			"fade"
		]]),
		budgets: Object.freeze(spec.budgets ?? {
			lod0: {
				draws: 4,
				verts: 24e3,
				instances: 512
			},
			lod1: {
				draws: 4,
				verts: 16e3,
				instances: 320
			},
			lod2: {
				draws: 2,
				verts: 8e3,
				instances: 128
			},
			lod3: {
				draws: 1,
				verts: 3e3,
				instances: 48
			}
		}),
		build: spec.build
	});
	blockSpecs.set(spec.id, normalized);
	blockRuntimes.set(spec.id, normalized);
	return normalized;
}
function defaultsForBlock(specOrId) {
	const b = typeof specOrId === "string" ? blockSpecs.get(specOrId) : specOrId;
	if (!b) return {};
	const out = {};
	for (const [k, s] of Object.entries(b.params ?? {})) if (s && "default" in s) out[k] = s.default;
	return out;
}
function retintHex(hex, style) {
	const col = new T.Color(hex);
	if (style === "natural") col.lerp(new T.Color().setScalar(.24 * col.r + .64 * col.g + .12 * col.b), .19).multiplyScalar(.79);
	else if (style === "toon" || style === "cartoon" || style === "ink") col.offsetHSL(0, .15, .02);
	else if (style === "stylized") col.offsetHSL(.015, .07, .035);
	return "#" + col.getHexString();
}
function stillFields(_pos, out = {}) {
	out.wind ??= [0, 0];
	out.gravity ??= [
		0,
		-9.81,
		0
	];
	out.vortex = null;
	return out;
}
function fieldProbe(ctx, y) {
	const position = [
		0,
		y,
		0
	], sample = {};
	return () => ctx.fields(position, sample);
}
function createBlockContext(opts = {}) {
	const group = opts.group ?? new T.Group();
	const palette = (opts.palette ?? [
		"#201438",
		"#ff7722",
		"#fff4d0"
	]).map((h) => retintHex(h, opts.style || "cinematic"));
	const lod = Math.max(0, Math.min(3, Number(opts.lod ?? 0) | 0));
	const lodFactor = [
		1,
		.7,
		.42,
		.2
	][lod];
	return {
		T,
		group,
		glsl: glsl_exports,
		material: fxMaterial,
		applyPlayEnvelope,
		geo: geometry_exports,
		rng: lcg((opts.seed ?? 1) >>> 0),
		jumpRng: (n) => jumpGenerator((opts.seed ?? 1) >>> 0, n),
		lod,
		lodFactor,
		style: opts.style || "cinematic",
		isFilm: ["cinematic", "natural"].includes(opts.style || "cinematic"),
		palette,
		colors: palette,
		seed: (opts.seed ?? 1) >>> 0,
		size: opts.size ?? 1,
		scale: opts.scale ?? 1,
		duration: opts.duration ?? 2.5,
		anchors: opts.anchors ?? {
			get: () => null,
			sample: () => null,
			set: () => {}
		},
		fields: opts.fields ?? stillFields,
		emitLight: opts.emitLight ?? (() => {}),
		emitPost: opts.emitPost ?? (() => {}),
		debug: opts.debug ?? (() => {})
	};
}
const blockBuilderOf = (id) => blockRuntimes.get(id)?.build ?? null;
//#endregion
//#region src/blocks/catalog/parameters.js
const stdBudgets = (draws0 = 3, verts0 = 4e3, inst0 = 64) => Object.freeze({
	lod0: {
		draws: draws0,
		verts: verts0,
		instances: inst0
	},
	lod1: {
		draws: draws0,
		verts: Math.round(verts0 * .65),
		instances: Math.round(inst0 * .7)
	},
	lod2: {
		draws: Math.max(1, draws0 - 1),
		verts: Math.round(verts0 * .35),
		instances: Math.round(inst0 * .4)
	},
	lod3: {
		draws: 1,
		verts: Math.round(verts0 * .18),
		instances: Math.round(inst0 * .2)
	}
});
const num = (def, min, max, label, description) => ({
	type: "number",
	default: def,
	minimum: min,
	maximum: max,
	label,
	description
});
const int = (def, min, max, label, description) => ({
	type: "integer",
	default: def,
	minimum: min,
	maximum: max,
	label,
	description
});
const bool = (def, label, description) => ({
	type: "boolean",
	default: def,
	label,
	description
});
const str = (def, label, description) => ({
	type: "string",
	default: def,
	label,
	description
});
const en = (def, values, label, description) => ({
	type: "string",
	default: def,
	enum: Object.freeze(values),
	label,
	description
});
const medium = (...values) => en("none", ["none", ...values], "Volume", "Volumetric material for this effect.");
const contactPlane = {
	yaw: num(0, -180, 180, "Yaw", "Horizontal angle of the shield normal in degrees."),
	pitch: num(0, -90, 90, "Pitch", "Elevation of the shield normal in degrees."),
	count: int(1, 1, 16, "Hits", "Number of contacts in the volley."),
	spread: num(.55, 0, 3, "Spread", "Maximum distance from the centre of the target plane in metres."),
	impactAt: num(.35, .01, .98, "First Contact", "First contact on the local 0–1 timeline."),
	lastImpactAt: num(.58, .01, .99, "Last Contact", "Final contact on the local 0–1 timeline.")
};
function freezeBlock(b) {
	const params = {};
	for (const [k, v] of Object.entries(b.params)) params[k] = Object.freeze({ ...v });
	return Object.freeze({
		...b,
		params: Object.freeze(params),
		anchors: Object.freeze({ ...b.anchors }),
		events: Object.freeze(b.events.map((e) => Object.freeze({ ...e }))),
		actions: Object.freeze([...b.actions])
	});
}
//#endregion
//#region src/blocks/catalog/combat.js
const combatBlocks = [
	{
		id: "blk-ribbon-slash",
		name: "Ribbon Slash",
		description: "Swept 3D weapon blade ribbon hugging live weapon anchors with fiery gradient and trailing sparks.",
		type: "slash",
		role: "attack",
		archetype: "slash-blade",
		element: "Fire",
		scale: "medium",
		playback: "once",
		duration: 1.1,
		params: {
			from: str("", "From Anchor", "Base anchor ref (e.g. hero.weapon_base) sampled over trailSpan."),
			to: str("", "To Anchor", "Tip anchor ref (e.g. hero.weapon_tip) sampled over trailSpan."),
			trailSpan: num(.24, .04, .6, "Trail Span", "Seconds of motion history swept into the ribbon."),
			radius: num(2.1, .5, 6, "Radius", "Fallback swing arc radius when anchors are absent."),
			arcAngle: num(165, 30, 330, "Arc Angle", "Sweep angle in degrees for standalone swing."),
			tilt: num(18, -90, 90, "Tilt", "Blade plane tilt angle in degrees."),
			width: num(.62, .1, 2, "Blade Width", "Ribbon blade width in metres."),
			intensity: num(1.6, .2, 4, "Intensity", "Emissive glow multiplier."),
			sparkCount: int(32, 0, 120, "Spark Count", "Trailing spark embers along the cut.")
		},
		anchors: {
			origin: [
				0,
				1.2,
				0
			],
			muzzle: [
				0,
				1.2,
				0
			],
			impact: [
				1.5,
				1.2,
				.5
			]
		},
		events: [{
			at: .45,
			type: "cut",
			power: .85,
			span: .22
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"cut"
		],
		budgets: stdBudgets(2, 3200, 48)
	},
	{
		id: "blk-crescent-wave",
		name: "Crescent Wave",
		description: "Supersonic flying crescent energy blade with razor rim and ember wake.",
		type: "slash",
		role: "attack",
		archetype: "slash-blade",
		element: "Arcane",
		scale: "medium",
		playback: "once",
		duration: 1.4,
		params: {
			medium: medium("edge"),
			from: str("", "From Anchor", "World socket sampled at release."),
			to: str("", "To Anchor", "Intercept the target socket at the impact beat."),
			radius: num(1.6, .4, 5, "Radius", "Crescent span radius in metres."),
			thickness: num(.48, .1, 1.5, "Thickness", "Chord depth of the crescent blade."),
			travel: num(5.5, 0, 16, "Travel Distance", "Forward flight distance in metres."),
			tilt: num(22, -90, 90, "Tilt", "Roll angle of the crescent blade in degrees."),
			speed: num(1.2, .2, 4, "Speed", "Flight speed multiplier."),
			intensity: num(1.7, .2, 4, "Intensity", "Emissive brightness multiplier.")
		},
		anchors: {
			origin: [
				0,
				1.2,
				-2
			],
			target: [
				0,
				1.2,
				3.5
			],
			impact: [
				0,
				1.2,
				3.5
			]
		},
		events: [{
			at: .35,
			type: "cut",
			power: .8,
			span: .2
		}, {
			at: .82,
			type: "impact",
			power: .7,
			span: .25
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"launch"
		],
		budgets: stdBudgets(3, 2800, 40)
	},
	{
		id: "blk-motion-trail",
		name: "Motion Trail",
		description: "Multi-ribbon dash and body trail sampling live anchor paths or procedural slipstream.",
		type: "trail",
		role: "movement",
		archetype: "aura-trail",
		element: "Air",
		scale: "medium",
		playback: "loop",
		duration: 2,
		params: {
			medium: medium("wake"),
			from: str("", "From Anchor", "Primary anchor ref sampled via ctx.anchors.sample."),
			to: str("", "To Anchor", "Secondary anchor ref for ribbon width."),
			aura: bool(false, "Flight aura", "Sweep a tapered plasma shell along the primary socket instead of spanning two points."),
			trailSpan: num(.35, .08, .8, "Trail Span", "History duration in seconds."),
			ribbonCount: int(3, 1, 5, "Ribbon Count", "Number of layered slipstream ribbons."),
			width: num(.38, .05, 1.5, "Ribbon Width", "Cross-section width in metres."),
			spread: num(.35, 0, 1.5, "Spread", "Radial offset between secondary ribbons."),
			intensity: num(1.3, .2, 3, "Intensity", "Trail luminance multiplier.")
		},
		anchors: {
			origin: [
				0,
				1.2,
				0
			],
			muzzle: [
				0,
				1.2,
				0
			]
		},
		events: [],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(5, 3600, 1)
	},
	{
		id: "blk-impact-flash",
		name: "Impact Flash",
		description: "Anisotropic star flare with expanding pressure shell, spark burst, and dynamic point light.",
		type: "impact",
		role: "attack",
		archetype: "burst-explosion",
		element: "Light",
		scale: "medium",
		playback: "once",
		duration: .85,
		params: {
			size: num(1.4, .3, 5, "Size", "Overall burst radius scale."),
			rays: int(8, 4, 16, "Star Rays", "Number of anisotropic diffraction rays."),
			flashPower: num(2.2, .2, 5, "Flash Power", "Peak core flare brightness."),
			sparkCount: int(36, 8, 96, "Spark Count", "Radial needle sparks."),
			lightIntensity: num(6, 0, 12, "Light Intensity", "Peak dynamic light emitted via ctx.emitLight.")
		},
		anchors: {
			origin: [
				0,
				1.2,
				0
			],
			impact: [
				0,
				1.2,
				0
			]
		},
		events: [{
			at: .08,
			type: "impact",
			power: 1,
			span: .3
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"impact"
		],
		budgets: stdBudgets(3, 1800, 48)
	},
	{
		id: "blk-beam-tube",
		name: "Beam Tube",
		description: "Hyper-core energy lance wrapped in spiraling helices, muzzle seal, and target flare.",
		type: "beam",
		role: "attack",
		archetype: "beam-ray",
		element: "Light",
		scale: "epic",
		playback: "once",
		duration: 2.6,
		params: {
			medium: medium("lance", "recoil"),
			palm: str("", "Palm", "Socket for the deflection wave."),
			from: str("", "From Anchor", "Optional muzzle anchor ref."),
			to: str("", "To Anchor", "Optional target anchor ref."),
			length: num(7.5, 1, 24, "Length", "Beam length when anchors are absent."),
			radius: num(.42, .01, 2, "Core Radius", "Beam core radius in metres."),
			sootSheath: num(0, 0, 1, "Soot", "Dark cinders and compression rings at the beam front."),
			dashed: num(0, 0, 1, "Dashes", "Break the beam into short, travelling segments."),
			reflectLength: num(0, 0, 40, "Reflection Length", "Distance travelled after reflection in metres."),
			normalYaw: contactPlane.yaw,
			normalPitch: contactPlane.pitch,
			helixCount: int(2, 0, 4, "Helix Count", "Spiraling outer energy helices."),
			yaw: num(68, -180, 180, "Yaw", "Horizontal aim angle in degrees."),
			pitch: num(0, -85, 85, "Pitch", "Vertical elevation angle in degrees."),
			coreGlow: num(1.4, .2, 3, "Core Glow", "White-hot inner laser filament intensity."),
			intensity: num(2, .2, 5, "Intensity", "Beam energy radiance.")
		},
		anchors: {
			origin: [
				0,
				1.2,
				-3.2
			],
			muzzle: [
				0,
				1.2,
				-3.2
			],
			target: [
				0,
				1.2,
				3.8
			],
			impact: [
				0,
				1.2,
				3.8
			]
		},
		events: [{
			at: .15,
			type: "phase:Fire",
			power: .9,
			span: .2
		}, {
			at: .22,
			type: "impact",
			power: 1,
			span: .65
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"fire"
		],
		budgets: stdBudgets(6, 6400, 32)
	},
	{
		id: "blk-beam-clash",
		name: "Beam Clash",
		description: "Opposing dual beams locked in a struggle sphere with shockwave disc and climax whiteout.",
		type: "beam",
		role: "attack",
		archetype: "beam-ray",
		element: "Arcane",
		scale: "epic",
		playback: "once",
		duration: 3,
		params: {
			medium: medium("collision"),
			from: str("", "From Anchor", "Optional left caster muzzle anchor ref (e.g. ivory_mage.staff_orb)."),
			to: str("", "To Anchor", "Optional right caster muzzle anchor ref (e.g. nocturne_witch.staff_orb)."),
			leftColor: str("#ff9828", "Left Beam Color", "Hex color for the left opposing beam."),
			rightColor: str("#2cc6ff", "Right Beam Color", "Hex color for the right opposing beam."),
			clashRatio: num(.5, 0, 1, "Clash Ratio", "Normalized position of clash sphere between beams."),
			span: num(7, 2, 16, "Total Span", "Distance between opposing beam muzzles."),
			beamRadius: num(.36, .1, 1.5, "Beam Radius", "Radius of each opposing beam."),
			sphereRadius: num(1.05, .3, 3, "Clash Radius", "Turbulent struggle sphere radius."),
			whiteoutPeak: num(.35, 0, 1, "Whiteout Peak", "Peak post-processing whiteout at climax."),
			bloomPeak: num(2.2, 0, 4, "Bloom Spike", "Peak bloom spike emitted at climax."),
			intensity: num(2, .3, 4, "Intensity", "Overall plasma brightness.")
		},
		anchors: {
			origin: [
				0,
				1.2,
				0
			],
			muzzle: [
				-3.5,
				1.2,
				0
			],
			target: [
				3.5,
				1.2,
				0
			],
			impact: [
				0,
				1.2,
				0
			]
		},
		events: [{
			at: .1,
			type: "contact",
			power: .9,
			span: .7
		}, {
			at: .78,
			type: "blast",
			power: 1.2,
			span: .35
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"impact"
		],
		budgets: stdBudgets(6, 5200, 48)
	},
	{
		id: "blk-arc-lightning",
		name: "Arc Lightning",
		description: "Deterministic branching jagged lightning bolts with ionization aura and strobe light.",
		type: "lightning",
		role: "attack",
		archetype: "lightning-arc",
		element: "Lightning",
		scale: "medium",
		playback: "once",
		duration: 1.4,
		params: {
			medium: medium("ion"),
			from: str("", "From Anchor", "Optional start anchor ref."),
			to: str("", "To Anchor", "Optional strike anchor ref."),
			length: num(5.5, 1, 16, "Length", "Bolt span when anchors are absent."),
			yaw: num(0, -180, 180, "Yaw", "Horizontal aim angle in degrees when target anchor is absent."),
			pitch: num(-25, -85, 85, "Pitch", "Vertical elevation angle in degrees when target anchor is absent."),
			branches: int(6, 0, 12, "Branches", "Secondary forked lightning branches."),
			jaggedness: num(.42, .05, 1.5, "Jaggedness", "Lateral kink displacement amplitude."),
			width: num(.22, .05, 1, "Stroke Width", "Bolt ribbon half-width."),
			flickerHz: num(14, 2, 30, "Flicker Hz", "Discrete deterministic re-arc rate."),
			intensity: num(2.2, .3, 5, "Intensity", "Electric arc emission.")
		},
		anchors: {
			origin: [
				0,
				2.6,
				0
			],
			muzzle: [
				0,
				2.6,
				0
			],
			impact: [
				0,
				.1,
				0
			]
		},
		events: [{
			at: .15,
			type: "contact",
			power: .9,
			span: .45
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"strike"
		],
		budgets: stdBudgets(3, 4800, 32)
	},
	{
		id: "blk-charge-orb",
		name: "Charge Orb",
		description: "Condensing magic core drawing spiraling intake filaments through concentric casting rings.",
		type: "aura",
		role: "support",
		archetype: "rune-seal",
		element: "Arcane",
		scale: "medium",
		playback: "once",
		duration: 2.2,
		params: {
			medium: medium("sun", "storm", "crystal"),
			radius: num(.68, .2, 2.5, "Core Radius", "Condensed orb radius at full charge."),
			filamentCount: int(22, 6, 48, "Filaments", "Spiraling intake energy ribbons."),
			ringCount: int(3, 1, 4, "Rune Rings", "Concentric rotating condensation rings."),
			condensePower: num(1.5, .3, 3, "Condense Power", "Inward compression and glow curve."),
			lightIntensity: num(4.5, 0, 12, "Light Intensity", "Peak illumination of nearby actors and scenery."),
			intensity: num(1.8, .3, 4, "Intensity", "Core radiance multiplier.")
		},
		anchors: {
			origin: [
				0,
				1.3,
				0
			],
			muzzle: [
				0,
				1.3,
				0
			]
		},
		events: [{
			at: .85,
			type: "phase:Charged",
			power: 1,
			span: .2
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"charge"
		],
		budgets: stdBudgets(5, 4200, 36)
	},
	{
		id: "blk-hex-barrier",
		name: "Hex Barrier",
		description: "Faceted hexagonal energy dome or wall that ripples under impact stress and fractures on breach.",
		type: "barrier",
		role: "defense",
		archetype: "shield-barrier",
		element: "Arcane",
		scale: "medium",
		playback: "once",
		duration: 2.8,
		params: {
			medium: medium("glass"),
			...contactPlane,
			shape: en("dome", [
				"dome",
				"wall",
				"prism",
				"single"
			], "Shape", "Dome, planar hex array, faceted prism, or single emergency hex panel."),
			radius: num(1.85, .6, 5, "Radius", "Barrier radius in metres."),
			stress: num(.35, 0, 1, "Impact Stress", "Impact ripple and crack intensity 0..1."),
			breach: bool(false, "Breach", "Shatter and open the barrier at breachAt."),
			breachAt: num(.65, .1, .95, "Breach Time", "Normalized time when breach fracture occurs."),
			hexScale: num(7.5, 2, 16, "Hex Density", "Honeycomb lattice tiling frequency."),
			intensity: num(1.5, .3, 4, "Intensity", "Fresnel and lattice brightness.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			impact: [
				0,
				1.25,
				1.4
			],
			ground: [
				0,
				0,
				0
			]
		},
		events: [{
			at: .35,
			type: "contact",
			power: .7,
			span: .3
		}, {
			at: .65,
			type: "break",
			power: 1,
			span: .35
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"raise",
			"impact",
			"break",
			"still",
			"powered"
		],
		budgets: stdBudgets(3, 3600, 80)
	},
	{
		id: "blk-runic-ring",
		name: "Runic Ring",
		description: "Stacked counter-rotating magic circles etched with procedural glyphs and radial sigils.",
		type: "seal",
		role: "support",
		archetype: "rune-seal",
		element: "Light",
		scale: "medium",
		playback: "loop",
		duration: 3.5,
		params: {
			medium: medium("script"),
			radius: num(1.8, .4, 6, "Radius", "Outer magic circle radius."),
			stackCount: int(3, 1, 6, "Stack Count", "Number of stacked casting rings."),
			stackSpacing: num(.42, .1, 1.5, "Stack Spacing", "Vertical spacing between stacked rings."),
			spinSpeed: num(.85, -3, 3, "Spin Speed", "Angular speed multiplier."),
			glyphDensity: int(12, 4, 24, "Glyph Density", "Radial sigil subdivisions around each ring."),
			tiltX: num(0, -90, 90, "Tilt X", "Pitch tilt in degrees (0 = horizontal floor)."),
			tiltY: num(0, -180, 180, "Tilt Y", "Yaw rotation in degrees."),
			tiltZ: num(0, -180, 180, "Tilt Z", "Roll tilt in degrees."),
			intensity: num(1.6, .3, 4, "Intensity", "Sigil luminance multiplier.")
		},
		anchors: {
			origin: [
				0,
				.05,
				0
			],
			muzzle: [
				0,
				.8,
				0
			]
		},
		events: [{
			at: .1,
			type: "phase:Cast",
			power: .6,
			span: .8
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(6, 384, 1)
	},
	{
		id: "blk-water-barrier",
		name: "Water Barrier",
		description: "Swirling translucent dome of liquid runes with animated caustics and orbiting droplets.",
		type: "barrier",
		role: "defense",
		archetype: "water-fluid",
		element: "Water",
		scale: "medium",
		playback: "loop",
		duration: 3.2,
		params: {
			radius: num(1.7, .6, 4.5, "Radius", "Liquid barrier radius in metres."),
			flowSpeed: num(1.2, .2, 3, "Flow Speed", "Caustic swirl speed."),
			causticScale: num(4.5, 1, 10, "Caustic Scale", "Surface caustic frequency."),
			dropletCount: int(36, 8, 80, "Droplets", "Orbiting water droplet sheen particles."),
			intensity: num(1.4, .3, 3, "Intensity", "Caustic and rim brightness.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			impact: [
				0,
				1.2,
				1.3
			]
		},
		events: [{
			at: .3,
			type: "splash",
			power: .6,
			span: .4
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"raise",
			"impact",
			"still"
		],
		budgets: stdBudgets(3, 3400, 48)
	},
	{
		id: "blk-portal-gate",
		name: "Portal Gate",
		description: "Swirling dimensional vortex aperture framed by an outer carved rune torus and edge sparks.",
		type: "portal",
		role: "movement",
		archetype: "vortex-gravity",
		element: "Void",
		scale: "epic",
		playback: "loop",
		duration: 4,
		params: {
			radius: num(1.85, .6, 5, "Radius", "Portal gate radius in metres."),
			swirlSpeed: num(1.35, .2, 4, "Swirl Speed", "Vortex angular velocity."),
			ringThickness: num(.22, .05, .6, "Rim Thickness", "Outer carved torus thickness."),
			aperture: num(.85, .1, 1, "Aperture", "Openness fraction of the portal disc."),
			intensity: num(1.7, .3, 4, "Intensity", "Event-horizon radiance.")
		},
		anchors: {
			origin: [
				0,
				1.6,
				0
			],
			muzzle: [
				0,
				1.6,
				0
			]
		},
		events: [{
			at: .15,
			type: "phase:Open",
			power: .8,
			span: .7
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(3, 3200, 40)
	}
].map(freezeBlock);
//#endregion
//#region src/blocks/catalog/environment.js
const environmentBlocks = [
	{
		id: "blk-spark-burst",
		name: "Spark Burst",
		description: "High-velocity radial or directional hot sparks with ballistic arcs and floor bounce.",
		type: "impact",
		role: "attack",
		archetype: "burst-explosion",
		element: "Fire",
		scale: "medium",
		playback: "once",
		duration: 1.3,
		params: {
			count: int(84, 16, 240, "Count", "Number of spark streaks."),
			speed: num(6.5, 1, 16, "Speed", "Initial ejection speed (m/s)."),
			spread: num(2.4, .1, 3.14, "Cone Spread", "Half-angle spread in radians."),
			gravity: num(7.5, 0, 20, "Gravity", "Downward acceleration (m/s^2)."),
			drag: num(.8, 0, 3, "Air Drag", "Exponential velocity damping."),
			sparkSize: num(.22, .05, .8, "Spark Size", "Length scale of each streak."),
			intensity: num(1.9, .3, 4, "Intensity", "Emissive heat multiplier.")
		},
		anchors: {
			origin: [
				0,
				1.2,
				0
			],
			impact: [
				0,
				1.2,
				0
			]
		},
		events: [{
			at: .05,
			type: "blast",
			power: .8,
			span: .25
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(1, 1e3, 128)
	},
	{
		id: "blk-ember-stream",
		name: "Ember Stream",
		description: "Buoyant rising swirling embers bending smoothly under local wind fields.",
		type: "fire",
		role: "ambient",
		archetype: "fire-plume",
		element: "Fire",
		scale: "medium",
		playback: "loop",
		duration: 3.5,
		params: {
			count: int(72, 12, 200, "Count", "Number of drifting embers."),
			riseSpeed: num(2.1, .4, 6, "Rise Speed", "Upward buoyancy speed (m/s)."),
			radius: num(1.3, .2, 4, "Radius", "Base emission radius."),
			height: num(3.6, 1, 8, "Column Height", "Vertical travel span."),
			swirl: num(1.3, 0, 4, "Swirl", "Helical turbulence amplitude."),
			emberSize: num(.14, .03, .4, "Ember Size", "Quad size in metres."),
			intensity: num(1.6, .3, 3, "Intensity", "Emissive glow multiplier.")
		},
		anchors: { origin: [
			0,
			0,
			0
		] },
		events: [],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(1, 800, 100)
	},
	{
		id: "blk-fire-stream",
		name: "Fire Stream",
		description: "Volumetric conical flame jet built from crossed multi-sheet combustion ribbons.",
		type: "fire",
		role: "attack",
		archetype: "fire-plume",
		element: "Fire",
		scale: "medium",
		playback: "once",
		duration: 2,
		params: {
			length: num(4.8, 1, 12, "Length", "Flame stream reach in metres."),
			coneAngle: num(22, 5, 60, "Cone Angle", "Expansion half-angle in degrees."),
			turbulence: num(1.2, .1, 3, "Turbulence", "FBM flame curl amplitude."),
			sheetCount: int(4, 2, 8, "Sheet Count", "Crossed volumetric ribbon sheets."),
			intensity: num(1.9, .3, 4, "Intensity", "Combustion brightness.")
		},
		anchors: {
			origin: [
				0,
				1.2,
				-1.8
			],
			muzzle: [
				0,
				1.2,
				-1.8
			],
			target: [
				0,
				1.2,
				3
			]
		},
		events: [{
			at: .25,
			type: "contact",
			power: .85,
			span: .55
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(2, 2400, 32)
	},
	{
		id: "blk-volume-plume",
		name: "Volume Plume",
		description: "A rising 3D cloud with turbulent billows, illuminated rims and depth-aware extinction.",
		type: "smoke",
		role: "ambient",
		archetype: "fire-plume",
		element: "Fire",
		scale: "medium",
		playback: "once",
		duration: 2.8,
		params: {
			medium: medium("steam", "dust", "haze"),
			puffCount: int(22, 6, 48, "Billow Detail", "Finer scales add more rolling folds to the volume."),
			radius: num(1.5, .4, 4, "Spread Radius", "Lateral plume expansion."),
			rise: num(2.6, .5, 6, "Legacy Rise", "Plume height in metres when Height is zero."),
			height: num(0, 0, 8, "Height", "Maximum cloud height in metres. Zero follows Legacy Rise."),
			speed: num(1, .25, 3, "Growth Speed", "Speed of expansion, ascent and internal flow."),
			turbulence: num(1, 0, 2, "Turbulence", "Strength of rolling eddies."),
			rimGlow: num(.85, 0, 2, "Rim Glow", "Internal fire/sun rim scattering."),
			density: num(1, .2, 2, "Density", "Optical thickness through the cloud.")
		},
		anchors: { origin: [
			0,
			.2,
			0
		] },
		events: [{
			at: .1,
			type: "blast",
			power: .6,
			span: .35
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(1, 24, 1)
	},
	{
		id: "blk-water-splash",
		name: "Water Splash",
		description: "Erupting sculpted fluid crown with surface foam ripple and ballistic spray mist.",
		type: "splash",
		role: "feedback",
		archetype: "water-fluid",
		element: "Water",
		scale: "medium",
		playback: "once",
		duration: 1.5,
		params: {
			radius: num(1.5, .4, 4, "Radius", "Splash crown radius."),
			height: num(2.1, .5, 5, "Crown Height", "Peak splash eruption height."),
			dropletCount: int(64, 16, 160, "Spray Count", "Ballistic water droplets."),
			crownLobes: int(9, 5, 16, "Crown Lobes", "Fluid crown wave peaks."),
			intensity: num(1.5, .3, 3, "Intensity", "Foam and specular sheen.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			ground: [
				0,
				0,
				0
			]
		},
		events: [{
			at: .18,
			type: "splash",
			power: .85,
			span: .35
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"splash"
		],
		budgets: stdBudgets(3, 2800, 80)
	},
	{
		id: "blk-ice-ribbons",
		name: "Ice Ribbons",
		description: "Faceted crystalline glacier ribbons and frozen prism spears thrusting along a path.",
		type: "ice",
		role: "attack",
		archetype: "debris-fracture",
		element: "Ice",
		scale: "medium",
		playback: "once",
		duration: 1.8,
		params: {
			medium: medium("ice"),
			ribbonCount: int(4, 2, 10, "Ribbon Count", "Helical faceted ice ribbons."),
			spearCount: int(10, 4, 24, "Spear Count", "Crystalline frozen prism spears."),
			length: num(4.5, 1, 10, "Length", "Forward crystal thrust reach."),
			radius: num(1.1, .3, 3, "Radius", "Helical spread radius."),
			yaw: num(63, -180, 180, "Yaw", "Horizontal aim angle in degrees (63 = default diagonal)."),
			pitch: num(0, -85, 85, "Pitch", "Vertical elevation angle in degrees."),
			intensity: num(1.6, .3, 4, "Intensity", "Specular frost radiance.")
		},
		anchors: {
			origin: [
				0,
				1,
				-1.8
			],
			target: [
				0,
				1,
				2.7
			],
			impact: [
				0,
				1,
				2.7
			]
		},
		events: [{
			at: .4,
			type: "impact",
			power: .9,
			span: .3
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(2, 3200, 24)
	},
	{
		id: "blk-ground-wave",
		name: "Ground Wave",
		description: "Radial creeping fire or frost shockwave carpet hugging the floor plane.",
		type: "shockwave",
		role: "attack",
		archetype: "shockwave-ground",
		element: "Fire",
		scale: "epic",
		playback: "once",
		duration: 1.8,
		params: {
			medium: medium("fault"),
			maxRadius: num(4.6, 1, 12, "Max Radius", "Maximum floor wave expansion."),
			bandWidth: num(.75, .1, 2, "Band Width", "Thickness of the advancing front."),
			height: num(.32, 0, 1.2, "Crest Height", "Vertical lift of the leading wave crest."),
			lobes: int(6, 0, 12, "Radial Lobes", "Organic perimeter wave lobes."),
			intensity: num(1.8, .3, 4, "Intensity", "Floor wave glow.")
		},
		anchors: {
			origin: [
				0,
				.04,
				0
			],
			ground: [
				0,
				0,
				0
			]
		},
		events: [{
			at: .35,
			type: "wave",
			power: .9,
			span: .45
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(2, 2400, 1)
	},
	{
		id: "blk-ground-crack",
		name: "Ground Crack",
		description: "Branching glowing magma or mana fissures etching outward across the ground surface.",
		type: "ground-mark",
		role: "feedback",
		archetype: "shockwave-ground",
		element: "Earth",
		scale: "medium",
		playback: "once",
		duration: 2.6,
		params: {
			radius: num(3.2, .8, 8, "Radius", "Fissure reach across the ground."),
			branches: int(6, 3, 12, "Branches", "Primary radiating fracture fissures."),
			crackWidth: num(.18, .05, .6, "Crack Width", "Fissure width in metres."),
			glowHeat: num(1.9, .2, 4, "Glow Heat", "Inner molten fissure luminance."),
			fadeTail: bool(true, "Fade Out", "Fade fissures out at end of duration.")
		},
		anchors: {
			origin: [
				0,
				.04,
				0
			],
			ground: [
				0,
				0,
				0
			],
			impact: [
				0,
				.04,
				0
			]
		},
		events: [{
			at: .12,
			type: "quake",
			power: .85,
			span: .35
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(2, 2200, 1)
	},
	{
		id: "blk-crater-burst",
		name: "Crater Burst",
		description: "Upward erupting plasma-rock blast with scorched crater rim decal and flying debris.",
		type: "explosion",
		role: "attack",
		archetype: "burst-explosion",
		element: "Earth",
		scale: "epic",
		playback: "once",
		duration: 2,
		params: {
			radius: num(2.4, .6, 6, "Crater Radius", "Floor crater and blast radius."),
			blastHeight: num(3.8, 1, 10, "Blast Height", "Vertical plume eruption height."),
			rockCount: int(18, 6, 48, "Rock Count", "Ejected tumbling crater slabs."),
			intensity: num(1.8, .3, 4, "Intensity", "Core blast emission.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			ground: [
				0,
				0,
				0
			],
			impact: [
				0,
				.5,
				0
			]
		},
		events: [{
			at: .1,
			type: "quake",
			power: 1,
			span: .3
		}, {
			at: .14,
			type: "blast",
			power: 1,
			span: .35
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"impact"
		],
		budgets: stdBudgets(4, 3400, 48)
	},
	{
		id: "blk-fracture-debris",
		name: "Fracture Debris",
		description: "Tumbling 3D stone and crystal shards driven by analytic gravity and optional vortex fields.",
		type: "debris",
		role: "ambient",
		archetype: "debris-fracture",
		element: "Earth",
		scale: "medium",
		playback: "once",
		duration: 2.6,
		params: {
			medium: medium("splinters"),
			count: int(32, 8, 96, "Shard Count", "Number of 3D rock/crystal shards."),
			radius: num(2, .5, 6, "Spawn Radius", "Initial dispersion radius."),
			blastSpeed: num(4.8, 0, 12, "Blast Speed", "Initial outward/upward impulse."),
			levitate: num(.35, 0, 1, "Levitate Blend", "Fraction of shards caught in vortex orbit."),
			shardSize: num(.22, .06, .6, "Shard Size", "Scale of faceted shards."),
			spinRate: num(4.5, 0, 12, "Spin Rate", "Angular tumble rate (rad/s).")
		},
		anchors: {
			origin: [
				0,
				.6,
				0
			],
			ground: [
				0,
				0,
				0
			]
		},
		events: [{
			at: .08,
			type: "quake",
			power: .7,
			span: .3
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(1, 1600, 64)
	},
	{
		id: "blk-vortex-singularity",
		name: "Vortex Singularity",
		description: "Dark gravitational black-hole sphere with lensing accretion halo and inward spiraling wisps.",
		type: "rift",
		role: "attack",
		archetype: "vortex-gravity",
		element: "Void",
		scale: "epic",
		playback: "once",
		duration: 3.2,
		params: {
			medium: medium("horizon"),
			coreRadius: num(.62, .2, 2, "Core Radius", "Event horizon dark sphere radius."),
			haloRadius: num(2.35, .6, 6, "Halo Radius", "Lensing accretion disc radius."),
			wispCount: int(48, 12, 120, "Wisp Count", "Inward spiraling debris wisps."),
			swirlSpeed: num(2.1, .5, 5, "Swirl Speed", "Accretion rotation speed."),
			postStrength: num(.45, 0, 1, "Post Strength", "Bloom/exposure spike emitted via emitPost."),
			intensity: num(1.8, .3, 4, "Intensity", "Accretion ring brightness.")
		},
		anchors: {
			origin: [
				0,
				1.4,
				0
			],
			impact: [
				0,
				1.4,
				0
			]
		},
		events: [{
			at: .25,
			type: "phase:Pull",
			power: .85,
			span: .5
		}, {
			at: .82,
			type: "blast",
			power: 1,
			span: .25
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(3, 3200, 64)
	},
	{
		id: "blk-shockwave-ring",
		name: "Shockwave Ring",
		description: "Crisp supersonic blast torus and refraction ring expanding rapidly from impact.",
		type: "shockwave",
		role: "attack",
		archetype: "shockwave-ground",
		element: "Air",
		scale: "medium",
		playback: "once",
		duration: 1.1,
		params: {
			maxRadius: num(3.6, .8, 10, "Max Radius", "Maximum ring expansion radius."),
			tubeRadius: num(.14, .03, .6, "Tube Thickness", "Cross-section thickness of the ring."),
			tiltX: num(90, -90, 90, "Tilt X", "Ring pitch in degrees (90 = horizontal)."),
			tiltZ: num(0, -90, 90, "Tilt Z", "Ring roll in degrees."),
			intensity: num(1.7, .3, 4, "Intensity", "Supersonic crest luminance.")
		},
		anchors: { origin: [
			0,
			1.2,
			0
		] },
		events: [{
			at: .15,
			type: "wave",
			power: .85,
			span: .3
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(2, 2200, 1)
	},
	{
		id: "blk-aura-halo",
		name: "Aura Halo",
		description: "Vertical cylindrical power-up flame/ki aura sheath with rising energy wisps.",
		type: "aura",
		role: "support",
		archetype: "aura-trail",
		element: "Light",
		scale: "medium",
		playback: "loop",
		duration: 3,
		params: {
			medium: medium("mantle"),
			radius: num(.95, .4, 3, "Radius", "Aura cylinder radius."),
			height: num(2.4, 1, 5, "Height", "Vertical aura column height."),
			wispCount: int(24, 8, 64, "Wisp Count", "Rising vertical energy wisps."),
			riseSpeed: num(1.5, .3, 4, "Rise Speed", "Upward ki scroll speed."),
			intensity: num(1.6, .3, 4, "Intensity", "Aura radiance multiplier.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			ground: [
				0,
				0,
				0
			]
		},
		events: [{
			at: .1,
			type: "phase:Aura",
			power: .6,
			span: .8
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(3, 2200, 32)
	},
	{
		id: "blk-dust-shaft",
		name: "Dust Shaft",
		description: "Volumetric god-ray light beam with gently drifting suspended dust motes.",
		type: "environment",
		role: "ambient",
		archetype: "weather-sky",
		element: "Light",
		scale: "medium",
		playback: "loop",
		duration: 4.5,
		params: {
			radius: num(1.2, .3, 4, "Radius", "Shaft cone base radius."),
			height: num(5.2, 2, 12, "Height", "Vertical light beam span."),
			tilt: num(14, -45, 45, "Tilt", "Sunbeam slant angle in degrees."),
			moteCount: int(36, 8, 96, "Dust Motes", "Suspended floating motes in the beam."),
			intensity: num(1.1, .2, 3, "Intensity", "God-ray opacity multiplier.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			ground: [
				0,
				0,
				0
			]
		},
		events: [],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(2, 1200, 48)
	},
	{
		id: "blk-light-pulse",
		name: "Light Pulse",
		previewSurface: true,
		description: "Dynamic scene point-light envelope emitting synchronized illumination pulses via emitLight.",
		type: "feedback",
		role: "feedback",
		archetype: "aura-trail",
		element: "Light",
		scale: "small",
		playback: "once",
		duration: 1.2,
		params: {
			intensity: num(8, .5, 20, "Peak Intensity", "Peak point-light intensity."),
			distance: num(11, 2, 30, "Light Range", "Point-light falloff distance in metres."),
			peakAt: num(.22, .05, .9, "Peak At", "Normalized time of peak light pulse."),
			height: num(1.2, 0, 4, "Height", "Vertical emitter offset in metres."),
			flareSize: num(.32, 0, 1.5, "Core Flare Size", "Optional tiny flare sprite radius (0 = zero mesh)."),
			pulseHz: num(0, 0, 20, "Flicker Hz", "Optional sinusoidal pulse flicker rate.")
		},
		anchors: { origin: [
			0,
			1.2,
			0
		] },
		events: [{
			at: .22,
			type: "blast",
			power: .7,
			span: .25
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(1, 16, 1)
	},
	{
		id: "blk-post-cue",
		name: "Post Cue",
		description: "Lightweight post-processing envelope driving whiteout, bloomSpike, and exposureBoost via emitPost.",
		type: "feedback",
		role: "feedback",
		archetype: "aura-trail",
		element: "Arcane",
		scale: "small",
		playback: "once",
		duration: 1,
		params: {
			whiteout: num(.55, 0, 1, "Whiteout", "Peak screen flash whiteout 0..1."),
			bloomSpike: num(2, 0, 5, "Bloom Spike", "Peak additive bloom spike."),
			exposureBoost: num(1.45, .5, 3, "Exposure Boost", "Peak exposure multiplier."),
			peakAt: num(.35, .05, .9, "Peak At", "Normalized time of peak post cue."),
			markerGlow: num(.35, 0, 1, "Marker Glow", "Subtle halo marker visibility for standalone preview.")
		},
		anchors: { origin: [
			0,
			1.2,
			0
		] },
		events: [{
			at: .35,
			type: "phase:PostCue",
			power: .9,
			span: .3
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(1, 16, 1)
	}
].map(freezeBlock);
//#endregion
//#region src/blocks/catalog/prismatic.js
const prismaticBlocks = [
	{
		id: "blk-aurora-weave",
		name: "Aurora Weave",
		description: "Harmonic iridescent ribbon weave with Fresnel cosine-spectrum shading and flowing sine ripples.",
		type: "aura",
		role: "ambient",
		archetype: "aura-trail",
		element: "Air",
		scale: "epic",
		playback: "loop",
		duration: 4.5,
		params: {
			radius: num(2.2, .6, 6, "Span Radius", "Weave span radius in metres."),
			height: num(2.4, .5, 6, "Curtain Height", "Vertical aurora height."),
			ribbonCount: int(4, 1, 8, "Weave Ribbons", "Harmonic ribbon count."),
			waveSpeed: num(1.2, .1, 4, "Wave Speed", "Oscillation speed multiplier."),
			iridescence: num(.85, 0, 2, "Iridescence", "Prismatic color shift strength."),
			intensity: num(1.5, .2, 4, "Intensity", "Emissive glow multiplier.")
		},
		anchors: {
			origin: [
				0,
				1.2,
				0
			],
			peak: [
				0,
				2.8,
				0
			]
		},
		events: [{
			at: .5,
			type: "phase:PeakWeave",
			power: .6,
			span: .4
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(4, 6200, 8)
	},
	{
		id: "blk-orbital-helix",
		name: "Orbital Helix",
		description: "Twin counter-rotating luminous energy helices with trailing stardust particles.",
		type: "rift",
		role: "support",
		archetype: "vortex-gravity",
		element: "Arcane",
		scale: "medium",
		playback: "loop",
		duration: 4,
		params: {
			radius: num(1.4, .3, 4, "Orbit Radius", "Helix orbit radius."),
			height: num(2.8, .6, 7, "Helix Height", "Helix vertical span."),
			turns: num(1.8, .5, 5, "Helix Turns", "Number of full spiral turns."),
			sparkCount: int(64, 8, 160, "Stardust Count", "Orbital glint count."),
			intensity: num(1.6, .3, 4, "Intensity", "Emissive brightness multiplier.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			core: [
				0,
				1.4,
				0
			]
		},
		events: [{
			at: .5,
			type: "phase:Conjunction",
			power: .75,
			span: .35
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(3, 3400, 64)
	},
	{
		id: "blk-astral-bloom",
		name: "Astral Bloom",
		description: "Parametric multi-tier lotus petal surface with luminous vein filigree and pulsing star core.",
		type: "seal",
		role: "support",
		archetype: "rune-seal",
		element: "Light",
		scale: "epic",
		playback: "loop",
		duration: 5,
		params: {
			radius: num(2.1, .6, 5.5, "Bloom Radius", "Outer petal radius."),
			petals: int(8, 4, 16, "Petal Lobes", "Symmetrical petal lobe count."),
			cupDepth: num(.85, .1, 2, "Cup Depth", "Vertical lotus bowl curvature."),
			spin: num(.45, -3, 3, "Spin Speed", "Rotation speed rad/s."),
			intensity: num(1.6, .3, 4, "Intensity", "Emissive glow multiplier.")
		},
		anchors: {
			origin: [
				0,
				1.2,
				0
			],
			core: [
				0,
				1.2,
				0
			]
		},
		events: [{
			at: .5,
			type: "phase:FullBloom",
			power: .9,
			span: .4
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(2, 4200, 4)
	},
	{
		id: "blk-crystal-vein",
		name: "Crystal Vein",
		description: "Erupting faceted crystal spires with internal mineral veins and Fresnel edge highlights.",
		type: "crystal",
		role: "attack",
		archetype: "debris-fracture",
		element: "Ice",
		scale: "medium",
		playback: "once",
		duration: 2.6,
		params: {
			radius: num(1.8, .5, 5, "Cluster Radius", "Spread radius of crystal spires."),
			spireCount: int(12, 4, 24, "Crystal Spires", "Number of extruded crystal shards."),
			height: num(2.4, .6, 6, "Spire Height", "Peak crystal height."),
			intensity: num(1.6, .3, 4, "Intensity", "Edge highlight brightness.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			tip: [
				0,
				2.2,
				0
			]
		},
		events: [{
			at: .25,
			type: "impact",
			power: .85,
			span: .25
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"shatter"
		],
		budgets: stdBudgets(12, 1800, 24)
	},
	{
		id: "blk-solar-lensing",
		name: "Solar Lensing",
		description: "Gravitational black-hole Einstein-ring distortion with warped accretion bands and corona glow.",
		type: "rift",
		role: "attack",
		archetype: "vortex-gravity",
		element: "Shadow",
		scale: "epic",
		playback: "loop",
		duration: 4.5,
		params: {
			coreRadius: num(.85, .3, 2.5, "Event Horizon", "Black hole horizon radius."),
			ringRadius: num(2.8, 1, 6.5, "Accretion Radius", "Accretion disc outer radius."),
			dopplerBoost: num(1.35, .2, 3, "Doppler Boost", "Relativistic brightness asymmetry."),
			intensity: num(1.8, .3, 4, "Intensity", "Corona glow multiplier.")
		},
		anchors: {
			origin: [
				0,
				1.6,
				0
			],
			core: [
				0,
				1.6,
				0
			]
		},
		events: [{
			at: .5,
			type: "phase:HorizonPeak",
			power: .95,
			span: .4
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(3, 3200, 8)
	},
	{
		id: "blk-rune-shell",
		name: "Rune Shell",
		description: "Parametric 3D wrapped geometry shell (dome, cone, torus, lotus) with animated glyph energy veins.",
		type: "seal",
		role: "defense",
		archetype: "rune-seal",
		element: "Light",
		scale: "medium",
		playback: "loop",
		duration: 4,
		params: {
			shape: en("dome", [
				"dome",
				"cone",
				"torus",
				"lotus"
			], "Shell Profile", "Wrapped 3D shell primitive."),
			radius: num(1.8, .5, 5, "Shell Radius", "Shell radius in metres."),
			glyphScale: num(8, 2, 20, "Glyph Frequency", "Procedural glyph subdivision frequency."),
			intensity: num(1.5, .3, 4, "Intensity", "Glyph emissive multiplier.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			crown: [
				0,
				2.2,
				0
			]
		},
		events: [{
			at: .4,
			type: "phase:GlyphPulse",
			power: .7,
			span: .35
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(1, 2800, 1)
	}
].map(freezeBlock);
//#endregion
//#region src/blocks/angelPlan.js
function angelRecipe(input = {}) {
	const { power, seed, colors, lod, wingMotion } = input;
	return combatConfig({
		type: "special",
		variant: "angelic",
		power,
		seed,
		lod,
		wingMotion,
		wingPitch: input.wingPitch,
		...mistSettings(input),
		skin: "light",
		camera: "cinema",
		defenses: ["hit"],
		enemies: 1,
		impact: "launch",
		force: 154,
		colors: [
			colors?.[0],
			colors?.[1],
			colors?.[2],
			"#fffce9",
			colors?.[4]
		]
	});
}
function angelTimeline(config) {
	const plan = planCombat(config);
	const { angel } = plan.beats[0];
	const point = (id, label, time, color) => ({
		id,
		label,
		at: time / plan.duration,
		color
	});
	return {
		duration: +plan.duration.toFixed(5),
		beats: [
			point("lift", "Takeoff", angel.lift, "#38d9ff"),
			point("hover", "Hover", angel.hover, "#ffe59a"),
			point("release", "Dive", angel.launch, "#ffb543"),
			point("impact", "Impact", angel.contact, "#fffce9"),
			point("recover", "Recovery", angel.recover, "#a8c8ff")
		]
	};
}
//#endregion
//#region src/blocks/catalog/signatures.js
const strike = angelTimeline(angelRecipe());
const signatureBlocks = [
	{
		id: "blk-homing-ribbons",
		name: "Homing Ribbons",
		description: "Weaving 3D homing energy ribbons with blazing heads, golden wakes, and cascading bouncing spark showers.",
		type: "projectile",
		role: "attack",
		archetype: "aura-trail",
		element: "Light",
		scale: "epic",
		playback: "once",
		duration: 2.4,
		params: {
			medium: medium("intercept"),
			from: str("", "Source", "Caster socket that guides the stream."),
			to: str("", "Target", "Socket where all projectiles converge."),
			strandCount: int(6, 2, 14, "Strand Count", "Number of sinuous 3D ribbon strands."),
			span: num(8.5, 2, 18, "Span", "Forward travel span in metres."),
			loopAmp: num(2.2, .4, 5, "Loop Amplitude", "Lateral and vertical weave loop amplitude."),
			width: num(.14, .04, .5, "Ribbon Width", "Ribbon cross-section half-width in metres."),
			sparkCount: int(96, 16, 220, "Spark Count", "Cascading golden and icy-blue spark streaks."),
			yaw: num(0, -180, 180, "Yaw", "Horizontal flight orientation in degrees."),
			intensity: num(2, .3, 4.5, "Intensity", "Head and trail emissive brightness.")
		},
		anchors: {
			origin: [
				0,
				1.35,
				-3.8
			],
			muzzle: [
				0,
				1.35,
				-3.8
			],
			target: [
				0,
				1.35,
				4.7
			],
			impact: [
				0,
				1.35,
				4.7
			]
		},
		events: [{
			at: .25,
			type: "phase:Launch",
			power: .75,
			span: .25
		}, {
			at: .88,
			type: "impact",
			power: .95,
			span: .25
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"launch"
		],
		budgets: stdBudgets(4, 5200, 112)
	},
	{
		id: "blk-inferno-plume",
		name: "Inferno Plume",
		description: "Multi-layered roaring crimson and amber combustion cone with white-gold furnace core and ember-lit soot plumes.",
		type: "fire",
		role: "attack",
		archetype: "fire-plume",
		element: "Fire",
		scale: "epic",
		playback: "once",
		duration: 2.2,
		params: {
			from: str("", "From Anchor", "Optional emitter socket."),
			to: str("", "To Anchor", "Optional destination at the end of the plume."),
			breath: bool(false, "Furnace Breath", "Use a turbulent volume and carry emitter motion into the flame."),
			quenchSource: str("", "Water source", "Water coil origin. Use the moving crest instead of a fixed quench time."),
			plumeReach: num(6.5, 1.5, 35, "Plume Reach", "Forward fire cone reach in metres."),
			quenchAt: num(1, 0, 1, "Quench at", "Normalized arrival of the opposing element. Set to 1 for a free flame."),
			quenchColor: str("#49eddd", "Coolant color", "Surface tint on the cold side of the reaction."),
			radius: num(2.2, .5, 5, "Cone Radius", "Outer fire plume expansion radius."),
			flameSheets: int(7, 3, 12, "Flame Sheets", "Twisted animated combustion ribbon shells."),
			smokePuffs: int(28, 8, 64, "Smoke Puffs", "Billowing dark soot smoke puffs."),
			yaw: num(0, -180, 180, "Yaw", "Horizontal aim angle in degrees."),
			pitch: num(-28, -85, 85, "Pitch", "Vertical plume elevation angle in degrees."),
			intensity: num(2.1, .3, 4.5, "Intensity", "Furnace core and flame brightness.")
		},
		anchors: {
			origin: [
				0,
				1.6,
				0
			],
			muzzle: [
				0,
				1.6,
				0
			],
			impact: [
				0,
				.2,
				4.5
			]
		},
		events: [{
			at: .22,
			type: "blast",
			power: .9,
			span: .45
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(5, 4400, 64)
	},
	{
		id: "blk-water-serpent",
		name: "Water Serpent",
		description: "Towering coiled turquoise-emerald tidal serpent wave erupting from a caustic floor ring with white crest foam.",
		type: "water-flow",
		role: "defense",
		archetype: "water-fluid",
		element: "Water",
		scale: "epic",
		playback: "once",
		duration: 2.2,
		params: {
			medium: medium("breaker"),
			radius: num(2.4, .8, 5.5, "Radius", "Base tidal coil radius in metres."),
			coilHeight: num(3.2, .8, 6, "Coil Height", "Vertical serpent surge height in metres."),
			turns: num(2.2, .8, 4.5, "Coil Turns", "Number of helical serpent coils."),
			dropletCount: int(84, 16, 180, "Droplet Count", "Swirling spray water droplets."),
			yaw: num(0, -180, 180, "Yaw", "Horizontal orientation in degrees."),
			intensity: num(1.75, .3, 4, "Intensity", "Caustic and crest foam luminance.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			ground: [
				0,
				0,
				0
			],
			crown: [
				0,
				3.2,
				0
			]
		},
		events: [{
			at: .25,
			type: "splash",
			power: .9,
			span: .45
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"splash"
		],
		budgets: stdBudgets(4, 4800, 120)
	},
	{
		id: "blk-twin-vortex",
		name: "Twin Vortex",
		description: "Counter-rotating twin elemental cyclone funnels sculpted from spiraling hurricane shells and flying debris wisps.",
		type: "wind",
		role: "attack",
		archetype: "vortex-gravity",
		element: "Arcane",
		scale: "epic",
		playback: "once",
		duration: 2,
		params: {
			medium: medium("gates"),
			separation: num(3.6, 1, 8, "Separation", "Lateral spacing between left and right cyclones."),
			vortexRadius: num(1.85, .5, 4, "Vortex Radius", "Upper cyclone funnel radius in metres."),
			vortexDepth: num(3.4, 1, 8, "Vortex Depth", "Vertical cyclone funnel height in metres."),
			yaw: num(0, -180, 180, "Yaw", "Horizontal orientation in degrees."),
			leftColor: str("#3888ff", "Left Cyclone Color", "Hex color for the left cyclone."),
			rightColor: str("#36f0b0", "Right Cyclone Color", "Hex color for the right cyclone."),
			intensity: num(1.9, .3, 4, "Intensity", "Cyclone ribbon and wisp radiance.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			ground: [
				0,
				0,
				0
			]
		},
		events: [{
			at: .2,
			type: "wave",
			power: .85,
			span: .55
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(6, 4600, 96)
	},
	{
		id: "blk-cloud-parting-blast",
		name: "Cloud-Parting Blast",
		description: "Colossal incandescent nuclear sun-dome and Mach shock ring that physically parts twilight sky clouds open into a giant clear window.",
		type: "explosion",
		role: "attack",
		archetype: "burst-explosion",
		element: "Light",
		scale: "epic",
		playback: "once",
		duration: 6.5,
		params: {
			domeRadius: num(18, 3, 55, "Dome Radius", "Peak nuclear hemisphere blast radius in metres."),
			cloudRadius: num(56, 10, 110, "Cloud Radius", "Overhead twilight cloud canopy radius in metres."),
			cloudAltitude: num(16, 2, 50, "Cloud Altitude", "Height of the swirling cloud sea layer in metres."),
			partRadius: num(32, 5, 80, "Part Radius", "Radius of the circular sky opening carved through clouds."),
			peakAt: num(.38, .1, .75, "Peak At", "Normalized time of peak dome brightness and whiteout."),
			whiteoutPeak: num(.72, 0, 1, "Whiteout Peak", "Peak post-processing whiteout emitted at ignition climax."),
			intensity: num(2.2, .3, 5, "Intensity", "Dome, corona, and shockwave luminance.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			sky: [
				0,
				16,
				0
			],
			impact: [
				0,
				4,
				0
			]
		},
		events: [{
			at: .22,
			type: "blast",
			power: 1,
			span: .45
		}, {
			at: .58,
			type: "wave",
			power: .9,
			span: .35
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(5, 5200, 1)
	},
	{
		id: "blk-butterfly-flower",
		name: "Butterfly & Flower",
		description: "A translucent white butterfly alights on the swaying crown of a violet wildflower.",
		type: "growth",
		role: "ambient",
		archetype: "aura-trail",
		element: "Nature",
		scale: "small",
		playback: "once",
		duration: 6,
		params: {
			flowerScale: num(1, .2, 4, "Flower Scale", "Scale of the violet wildflower."),
			butterflyScale: num(1, .2, 4, "Butterfly Scale", "Scale of the translucent white butterfly."),
			approachHeight: num(1.6, .3, 5, "Approach Height", "Starting altitude of the butterfly glide path."),
			approachSpread: num(2.2, .3, 6, "Approach Spread", "Horizontal S-curve approach span."),
			landAt: num(.58, .2, .9, "Landing Phase", "Normalized time when butterfly alights on the blossom."),
			flapHz: num(9.5, 2, 24, "Flap Rate Hz", "Wing flap frequency during flight."),
			intensity: num(1.45, .3, 4, "Intensity", "Petal sheen and translucent wing glow.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			flower: [
				0,
				.38,
				0
			]
		},
		events: [{
			at: .58,
			type: "phase:Alight",
			power: .4,
			span: .35
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(6, 1600, 18)
	},
	{
		id: "blk-zoltraak-barrage",
		name: "Prism Barrage",
		description: "Staggered bolts travel from a casting socket to a flat target, throwing directional sparks on contact.",
		type: "volley",
		role: "attack",
		archetype: "projectile-volley",
		element: "Light",
		scale: "medium",
		playback: "once",
		duration: 2.5,
		params: {
			...contactPlane,
			from: str("", "From Anchor", "Emitter sampled separately at each launch."),
			to: str("", "To Anchor", "Target plane centre sampled at each contact."),
			count: {
				...contactPlane.count,
				default: 7
			},
			radius: num(.055, .01, .4, "Bolt Radius", "Bright filament radius in metres."),
			trailLength: num(4.5, .1, 18, "Trail Length", "Maximum illuminated tail length in metres."),
			groundFurrow: bool(false, "Ground Furrow", "Tear up the ground beneath the lead projectile."),
			shieldSplash: bool(true, "Shield Splash", "Spray reflected sparks from each impact."),
			intensity: num(1, .1, 4, "Intensity", "Emission multiplier for bolts and sparks.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			muzzle: [
				0,
				1.2,
				4
			],
			impact: [
				0,
				1.2,
				-4
			]
		},
		events: [{
			at: .35,
			type: "impact",
			power: .9,
			span: .23
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"fire"
		],
		budgets: stdBudgets(4, 3200, 690)
	},
	{
		id: "blk-aether-loom",
		name: "Golden Loom",
		description: "Luminous needles stitch a hyperboloid corset of taut threads that vibrate in standing-wave harmonics before cinching shut.",
		type: "seal",
		role: "attack",
		archetype: "rune-seal",
		element: "Light",
		scale: "epic",
		playback: "once",
		duration: 3.2,
		params: {
			from: str("", "From Anchor", "Optional caster socket anchoring the loom spindle."),
			to: str("", "To Anchor", "Optional target socket bound inside the stitched corset."),
			stitchCount: int(6, 3, 12, "Stitch Strands", "Number of needle-drawn threads weaving the corset."),
			radius: num(1.55, .4, 4.5, "Corset Radius", "Radial cage span around the bound target in metres."),
			harmonics: num(3, 1, 7, "String Harmonics", "Standing-wave harmonic nodes vibrating along each taut thread."),
			snapAt: num(.74, .45, .92, "Seam Snap", "Normalized timestamp when taut threads cinch inward and rupture."),
			intensity: num(1.85, .3, 4.5, "Intensity", "Luminous thread, needle and snap rosette radiance.")
		},
		anchors: {
			origin: [
				0,
				1.25,
				0
			],
			muzzle: [
				0,
				1.4,
				-2.6
			],
			target: [
				0,
				1.3,
				2.2
			],
			impact: [
				0,
				1.3,
				2.2
			]
		},
		events: [{
			at: .36,
			type: "contact",
			power: .65,
			span: .34
		}, {
			at: .74,
			type: "cut",
			power: 1,
			span: .22
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"cut"
		],
		budgets: stdBudgets(8, 4600, 72)
	},
	{
		id: "blk-chrono-astrolabe",
		name: "Chronoshatter Astrolabe",
		description: "Tri-axial gimbal armillary rings erupt prismatic time-shards, lock them motionless in mid-air stasis, and rewind them into the core.",
		type: "rift",
		role: "support",
		archetype: "vortex-gravity",
		element: "Arcane",
		scale: "epic",
		playback: "once",
		duration: 4.4,
		params: {
			radius: num(1.95, .6, 5, "Astrolabe Radius", "Outer armillary ring radius in metres."),
			shardCount: int(56, 16, 140, "Time Shards", "Suspended prismatic glass shards frozen mid-burst."),
			freezeAt: num(.26, .12, .45, "Freeze Onset", "Normalized timestamp when escaping shards lock into temporal stasis."),
			rewindAt: num(.7, .5, .88, "Rewind Onset", "Normalized timestamp when time reverses back into the singularity."),
			dispersion: num(1.15, 0, 2.5, "Prism Dispersion", "Spectral chromatic rim split across glass facets and stasis dome."),
			intensity: num(1.8, .3, 4.5, "Intensity", "Celestial brass, sapphire ticks and core luminance.")
		},
		anchors: {
			origin: [
				0,
				1.4,
				0
			],
			core: [
				0,
				1.4,
				0
			]
		},
		events: [{
			at: .26,
			type: "wave",
			power: .75,
			span: .42
		}, {
			at: .92,
			type: "blast",
			power: .95,
			span: .18
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"impact"
		],
		budgets: stdBudgets(7, 5200, 140)
	},
	{
		id: "blk-mycelium-bloom",
		name: "Mycelial Nocturne Bloom",
		description: "Branching bioluminescent hyphae creep across the earth, sprouting translucent chalices that exhale drifting medusa spores.",
		type: "growth",
		role: "ambient",
		archetype: "ground-decal",
		element: "Nature",
		scale: "medium",
		playback: "loop",
		duration: 6.4,
		params: {
			radius: num(2.1, .4, 5.5, "Mycelium Span", "Radial reach of glowing root hyphae across the ground in metres."),
			capCount: int(9, 3, 20, "Biolum Chalices", "Number of translucent chalice fruiting bodies sprouting along root nodes."),
			sporeCount: int(36, 8, 96, "Medusa Spores", "Floating jellyfish-like bioluminescent spores drifting upward."),
			pulseRate: num(1.25, .3, 3.5, "Breath Tempo", "Bioluminescent heartbeat wave frequency across hyphae and chalices."),
			clearCenter: num(0, 0, 1.5, "Inner Clearing", "Clear central radius so hero props or flowers stand unobstructed."),
			intensity: num(1.65, .3, 4, "Intensity", "Turquoise-emerald and warm nectar bioluminescence.")
		},
		anchors: {
			origin: [
				0,
				0,
				0
			],
			canopy: [
				0,
				1.35,
				0
			]
		},
		events: [{
			at: .45,
			type: "wave",
			power: .45,
			span: .45
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(6, 4800, 116)
	},
	{
		id: "blk-ferro-crucible",
		name: "Ferrofluid Crucible",
		description: "A levitating obsidian liquid-metal sphere bristles with magnetic spikes over molten valleys before hurling slag and ricocheting forge sparks.",
		type: "explosion",
		role: "attack",
		archetype: "burst-explosion",
		element: "Fire",
		scale: "epic",
		playback: "once",
		duration: 3.6,
		params: {
			coreRadius: num(.82, .25, 2.5, "Crucible Radius", "Base radius of the levitating liquid-metal core in metres."),
			spikeGain: num(.72, .15, 1.6, "Magnetic Spikes", "Amplitude of Rosensweig ferrofluid spikes pulled along field lines."),
			spikeFreq: num(6, 3, 12, "Harmonic Lobes", "Spatial frequency of magnetic spike tessellation across the sphere."),
			eruptAt: num(.56, .25, .82, "Slag Eruption", "Normalized timestamp when hardened iron spikes detach and bombard the ground."),
			sparkCount: int(72, 16, 180, "Forge Sparks", "Ballistic anvil sparks ricocheting across the floor."),
			intensity: num(2, .4, 5, "Intensity", "Incandescent valley magma and forge-spark brightness.")
		},
		anchors: {
			origin: [
				0,
				1.45,
				0
			],
			impact: [
				0,
				.05,
				0
			]
		},
		events: [{
			at: .56,
			type: "blast",
			power: 1.1,
			span: .32
		}],
		actions: [
			"start",
			"stop",
			"fade",
			"impact"
		],
		budgets: stdBudgets(6, 6200, 204)
	},
	{
		id: "blk-angelic-strike",
		name: "Angelic Strike",
		description: "A winged warrior rises over a target, dives and lands a radiant sword strike.",
		type: "slash",
		role: "attack",
		archetype: "slash-blade",
		element: "Light",
		scale: "epic",
		playback: "once",
		duration: strike.duration,
		params: {
			power: en("ultimate", [
				"quick",
				"normal",
				"heavy",
				"ultimate"
			], "Power", "Choose the combat choreography and impact strength."),
			wingMotion: en("falcon", [
				"falcon",
				"flutter",
				"butterfly"
			], "Wing Motion", "Choose a falcon dive, repeated wing beats or butterfly motion."),
			wingSpan: num(1, .65, 1.35, "Wingspan", "Scale the feathered wings around the shoulder sockets."),
			wingPitch: int(29, 0, 60, "Forward tilt °", "Rotate the wing bases forward in flight."),
			wings: bool(true, "Wings", "Show the animated wings."),
			halos: bool(true, "Target halos", "Build four rotating rings above the impact point."),
			mist: bool(true, "Reactive mist", "Use the Combat ground mist simulation."),
			...Object.fromEntries(Object.entries(mistControls).map(([key, { min, max, label }]) => [key, int(100, min, max, "Mist · " + label, "Combat mist setting in percent.")])),
			impactFx: bool(true, "Impact FX", "Show the landing flash, shock and debris."),
			hostVisible: bool(true, "Show hero", "Display the attacking warrior."),
			bodyScale: num(1, .75, 1.25, "Body Scale", "Scale the combatants about their feet."),
			sceneScale: num(1, .25, 2.5, "Scene Scale", "Scale the entire duel and its camera together.")
		},
		anchors: { origin: [
			0,
			0,
			0
		] },
		events: [{
			at: strike.beats.find((b) => b.id === "impact").at,
			type: "impact",
			power: 1,
			span: .16
		}],
		actions: [
			"start",
			"stop",
			"fade"
		],
		budgets: stdBudgets(240, 11e4, 3e3)
	}
].map(freezeBlock);
//#endregion
//#region src/blocks/catalog.js
const BLOCK_CATALOG = Object.freeze([
	...combatBlocks,
	...environmentBlocks,
	...prismaticBlocks,
	...signatureBlocks
]);
Object.freeze(BLOCK_CATALOG.map((b) => b.id));
const BLOCK_BY_ID = Object.freeze(Object.fromEntries(BLOCK_CATALOG.map((b) => [b.id, b])));
//#endregion
//#region src/blocks/shared.js
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
	const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
	return t * t * (3 - 2 * t);
};
const DEG = Math.PI / 180;
function gaussianPulse(delta, width) {
	const x = delta / width;
	return Math.exp(-(x * x));
}
function paletteUniforms(ctx) {
	const T = ctx.T;
	return {
		uShadow: { value: new T.Color(ctx.palette[0]) },
		uMid: { value: new T.Color(ctx.palette[1]) },
		uHigh: { value: new T.Color(ctx.palette[2]) },
		uTime: { value: 0 },
		uPhase: { value: 0 },
		uEnv: { value: 1 },
		uSeed: { value: ctx.seed % 997 * .137 + 1 },
		uIntensity: { value: 1 }
	};
}
function timeState(t, ctx, params, playback = "once") {
	const dur = Math.max(.05, ctx.duration || 2.5);
	const still = params.shieldMode === "still" || playback === "still";
	const raw = still ? dur * .42 : Math.max(0, t);
	const p = still ? .42 : playback === "loop" ? raw / dur % 1 : clamp(raw / dur, 0, 1);
	return {
		p,
		env: playback === "loop" ? 1 : smoothstep(0, .06, p) * (1 - smoothstep(.84, 1, p)),
		t: raw,
		dur,
		still
	};
}
function createTracker(ctx) {
	const objects = /* @__PURE__ */ new Set(), geometries = /* @__PURE__ */ new Set(), materials = /* @__PURE__ */ new Set();
	function attach(object, name, order, parent) {
		object.name = name;
		object.renderOrder = order;
		object.frustumCulled = false;
		parent.add(object);
		objects.add(object);
		return object;
	}
	return {
		add(obj) {
			if (!obj) return obj;
			ctx.group.add(obj);
			objects.add(obj);
			return obj;
		},
		trackGeo(geometry) {
			geometries.add(geometry);
			return geometry;
		},
		trackMat(material) {
			materials.add(material);
			return material;
		},
		mesh(name, geo, mat, order = 1, parent = ctx.group) {
			return attach(new ctx.T.Mesh(geo, mat), name, order, parent);
		},
		instances(name, geo, mat, count, order = 1, parent = ctx.group) {
			const mesh = new ctx.T.InstancedMesh(geo, mat, count);
			mesh.instanceMatrix.setUsage(ctx.T.DynamicDrawUsage);
			return attach(mesh, name, order, parent);
		},
		dispose() {
			const roots = [];
			for (const object of objects) if (!objects.has(object.parent)) roots.push(object);
			releaseResources(roots, geometries, materials);
			for (const root of roots) root.removeFromParent();
			objects.clear();
			geometries.clear();
			materials.clear();
		}
	};
}
function createLocalLight(ctx, color, distance, minHeight = -Infinity) {
	const point = new ctx.T.Vector3();
	const light = {
		color,
		position: [
			0,
			0,
			0
		],
		intensity: 0,
		distance
	};
	return (local, intensity, tint = color) => {
		point.copy(local);
		if (ctx.group?.parent) ctx.group.localToWorld(point);
		point.y = Math.max(minHeight, point.y);
		point.toArray(light.position);
		light.color = tint;
		light.intensity = intensity;
		ctx.emitLight(light);
	};
}
function resolvePoint(ctx, refOrVec, tSample, fallback = null) {
	if (Array.isArray(refOrVec) && refOrVec.length >= 3) return [
		refOrVec[0],
		refOrVec[1],
		refOrVec[2]
	];
	if (typeof refOrVec === "string" && refOrVec.length) {
		const sampled = ctx.anchors?.sample?.(refOrVec, tSample);
		if (Array.isArray(sampled) && sampled.length >= 3) return sampled;
		const got = ctx.anchors?.get?.(refOrVec);
		if (Array.isArray(got) && got.length >= 3) return got;
	}
	return fallback;
}
function createRibbonSpace(ctx) {
	const inverse = new ctx.T.Matrix4(), point = new ctx.T.Vector3();
	return {
		refresh() {
			ctx.group.updateWorldMatrix(true, false);
			inverse.copy(ctx.group.matrixWorld).invert();
			if (inverse.elements[15] === 0) inverse.identity();
		},
		write(out, world, dx = 0, dy = 0) {
			point.set(world[0] + dx, world[1] + dy, world[2]).applyMatrix4(inverse).toArray(out);
		}
	};
}
function createDynamicRibbon(ctx, steps) {
	const vertCount = (steps + 1) * 2;
	const pos = ctx.geo.dynamicAttribute(vertCount, 3);
	const uv = new Float32Array(vertCount * 2);
	const edge = new Float32Array(vertCount);
	for (let i = 0; i <= steps; i++) {
		const u = i / steps;
		const vi = i * 2;
		uv[vi * 2] = u;
		uv[vi * 2 + 1] = 0;
		edge[vi] = 0;
		uv[(vi + 1) * 2] = u;
		uv[(vi + 1) * 2 + 1] = 1;
		edge[vi + 1] = 1;
	}
	return {
		geometry: ctx.geo.buildGeometry({
			position: pos,
			uv: [uv, 2],
			aEdge: [edge, 1]
		}, ctx.geo.stripIndices(steps)),
		posAttr: pos,
		steps
	};
}
function createShardBase(ctx, elongation = 1.8, seed = 17) {
	const rng = ctx.jumpRng(seed);
	const g = new ctx.T.OctahedronGeometry(1, 0);
	const pos = g.attributes.position;
	for (let i = 0; i < pos.count; i++) {
		const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
		const j = .75 + .45 * rng();
		pos.setXYZ(i, x * j, y * elongation * (.8 + .35 * rng()), z * j);
	}
	g.computeVertexNormals();
	return g;
}
function makeBlockMaterial(ctx, { uniforms, vertex, fragment, chunks = [], blending = ctx.T.AdditiveBlending, depthWrite = false, side = ctx.T.DoubleSide }) {
	return ctx.material({
		uniforms,
		chunks: [
			"sat",
			"tau",
			"hash21_a",
			"noise2d",
			"fbm3",
			"styleHelpers",
			...chunks
		],
		look: ctx.style,
		transparent: true,
		depthWrite,
		side,
		forceSinglePass: true,
		blending,
		vertex,
		fragment
	});
}
const blockMeta = (id) => BLOCK_BY_ID[id];
const BILLBOARD_VERT_PREFIX = `
  vec4 billboardMV(vec3 worldPos, vec2 offset){
    vec4 mv = modelViewMatrix * vec4(worldPos, 1.0);
    mv.xy += offset;
    return mv;
  }
  vec4 streakMV(vec3 worldPos, vec3 worldVel, vec2 localXY, float width, float lengthScale){
    vec4 mv = modelViewMatrix * vec4(worldPos, 1.0);
    vec3 vd = (modelViewMatrix * vec4(worldVel, 0.0)).xyz;
    vec2 dir = length(vd.xy) > 1e-4 ? normalize(vd.xy) : vec2(0.0, 1.0);
    vec2 side = vec2(-dir.y, dir.x);
    mv.xy += side * (localXY.x * width) + dir * (localXY.y * lengthScale);
    return mv;
  }
`;
const PALETTE_COLOR_FRAG = `
  vec3 rampPalette(float t, vec3 c0, vec3 c1, vec3 c2){
    float s = sat(t);
    vec3 col = s < 0.5 ? mix(c0, c1, s * 2.0) : mix(c1, c2, (s - 0.5) * 2.0);
    return isToon(uLook) ? floor(col * 4.0 + 0.35) / 4.0 : col;
  }
`;
//#endregion
//#region src/blocks/atelier/loomMotion.js
function bindThreads(T, { threads, needles }, { steps, harmonics, hasSockets, rad }, frame) {
	const { vA, vMid, vSide1, vSide2, vAxis, vUp, dummy } = frame;
	const vP0 = new T.Vector3(), vP1 = new T.Vector3(), vDir = new T.Vector3(), vPerp = new T.Vector3();
	const samples = Float64Array.from({ length: steps + 1 }, (_, i) => i / steps);
	const wave = samples.map((u) => Math.sin(u * Math.PI * harmonics));
	const stitchCount = threads.length;
	return function updateThreads(st, snapPhase, tension, effRad, cageHalf) {
		const ribbonHalfW = (.026 + .022 * tension) * (1 + .9 * Math.sin(snapPhase * Math.PI));
		const bx = vSide2.x * ribbonHalfW, by = vSide2.y * ribbonHalfW, bz = vSide2.z * ribbonHalfW;
		const twistAngle = 2.15;
		for (let i = 0; i < stitchCount; i++) {
			const th = threads[i];
			const baseAng = th.angle + st.t * .28;
			const stitchStart = th.start;
			const drawProg = smoothstep(stitchStart, stitchStart + .18, st.p);
			th.mesh.visible = drawProg > .01 && st.env > .01;
			if (hasSockets && i % 2 === 0) vP0.copy(vA);
			else {
				const a0 = baseAng;
				const r0 = effRad * (hasSockets ? .72 : 1);
				vP0.copy(vMid).addScaledVector(vAxis, -cageHalf).addScaledVector(vSide1, Math.cos(a0) * r0).addScaledVector(vSide2, Math.sin(a0) * r0);
			}
			const a1 = baseAng + twistAngle * (i % 2 === 0 ? 1 : -1);
			vP1.copy(vMid).addScaledVector(vAxis, cageHalf).addScaledVector(vSide1, Math.cos(a1) * effRad).addScaledVector(vSide2, Math.sin(a1) * effRad);
			vDir.subVectors(vP1, vP0);
			const segLen = Math.max(.05, vDir.length());
			vDir.divideScalar(segLen);
			vPerp.crossVectors(vDir, vAxis);
			if (vPerp.lengthSq() < 1e-5) vPerp.copy(vSide1);
			else vPerp.normalize();
			const vibAmp = (.085 * tension + .03 * (1 - drawProg)) * Math.min(1.4, rad);
			const oscillation = Math.cos(st.t * 26 + th.phaseOffset);
			const positions = th.rib.posAttr.array;
			for (let s = 0; s <= steps; s++) {
				const u = samples[s] * drawProg;
				const px = lerp(vP0.x, vP1.x, u);
				const py = lerp(vP0.y, vP1.y, u);
				const pz = lerp(vP0.z, vP1.z, u);
				const displacement = (drawProg === 1 ? wave[s] : Math.sin(u * Math.PI * harmonics)) * oscillation * vibAmp;
				const wx = px + vPerp.x * displacement;
				const wy = py + vPerp.y * displacement;
				const wz = pz + vPerp.z * displacement;
				const fp = th.fromPts[s], offset = 6 * s;
				positions[offset] = fp[0] = wx - bx;
				positions[offset + 1] = fp[1] = wy - by;
				positions[offset + 2] = fp[2] = wz - bz;
				positions[offset + 3] = wx + bx;
				positions[offset + 4] = wy + by;
				positions[offset + 5] = wz + bz;
			}
			th.rib.posAttr.needsUpdate = true;
			const headX = lerp(vP0.x, vP1.x, drawProg);
			const headY = lerp(vP0.y, vP1.y, drawProg);
			const headZ = lerp(vP0.z, vP1.z, drawProg);
			dummy.position.set(headX, headY, headZ);
			dummy.quaternion.setFromUnitVectors(vUp, vDir);
			const nScale = drawProg > .01 ? st.env * (1 - .7 * snapPhase) : 0;
			dummy.scale.set(.036 * nScale, .28 * nScale, .036 * nScale);
			dummy.updateMatrix();
			needles.setMatrixAt(i, dummy.matrix);
		}
		needles.instanceMatrix.needsUpdate = true;
	};
}
function bindDust({ dustSeeds, dustMesh }, { rad }, { vMid, dummy }) {
	const dustCount = dustSeeds.length;
	return function updateDust(st, snapPhase, tension) {
		const size = tension * .85 + Math.sin(snapPhase * Math.PI) * 1.35;
		for (let i = 0; i < dustCount; i++) {
			const d = dustSeeds[i];
			const basePt = d.point;
			let dx = basePt[0], dy = basePt[1], dz = basePt[2];
			if (snapPhase > 0) {
				const burst = snapPhase * d.speed * rad * 1.65;
				dx = vMid.x + d.x * burst;
				dy = vMid.y + (d.u - .45) * burst * 1.2 - .9 * snapPhase * snapPhase;
				dz = vMid.z + d.z * burst;
			} else {
				const jitter = .14 * tension * Math.sin(st.t * 11 + i);
				dx += d.x * jitter;
				dy += .08 * tension * Math.cos(st.t * 9 + i);
				dz += d.z * jitter;
			}
			const sc = d.size * st.env * size;
			dummy.position.set(dx, dy, dz);
			dummy.rotation.set(st.t * 3 + i, d.ang, 0);
			dummy.scale.setScalar(Math.max(1e-4, sc));
			dummy.updateMatrix();
			dustMesh.setMatrixAt(i, dummy.matrix);
		}
		dustMesh.instanceMatrix.needsUpdate = true;
	};
}
function createLoomMotion(T, parts, shape) {
	const { upperRing, lowerRing, rosette } = parts;
	const { hasSockets, rad } = shape;
	const dummy = new T.Object3D();
	const vA = new T.Vector3(), vB = new T.Vector3(), vAxis = new T.Vector3(), vSide1 = new T.Vector3(), vSide2 = new T.Vector3();
	const vUp = new T.Vector3(0, 1, 0), vAlt = new T.Vector3(1, 0, 0);
	const vMid = new T.Vector3(), qAlign = new T.Quaternion();
	const frame = {
		vA,
		vMid,
		vSide1,
		vSide2,
		vAxis,
		vUp,
		dummy
	};
	const updateThreads = bindThreads(T, parts, shape, frame);
	const updateDust = bindDust(parts, shape, frame);
	const previousA = new T.Vector3(), previousB = new T.Vector3();
	let lastTime;
	function updateGeometry(st, snapPhase, tension, effRad) {
		if (st.t === lastTime && vA.equals(previousA) && vB.equals(previousB)) return;
		previousA.copy(vA);
		previousB.copy(vB);
		lastTime = st.t;
		vAxis.subVectors(vB, vA);
		const span = Math.max(.35, vAxis.length());
		vAxis.divideScalar(span);
		const refUp = Math.abs(vAxis.dot(vUp)) > .92 ? vAlt : vUp;
		vSide1.crossVectors(vAxis, refUp).normalize();
		vSide2.crossVectors(vAxis, vSide1).normalize();
		const centerFrac = hasSockets ? .82 : .5;
		vMid.lerpVectors(vA, vB, centerFrac);
		const cageHalf = hasSockets ? Math.min(1.35, span * .28) : span * .48;
		qAlign.setFromUnitVectors(vUp, vAxis);
		upperRing.position.copy(vMid).addScaledVector(vAxis, cageHalf);
		upperRing.quaternion.copy(qAlign);
		upperRing.rotateY(st.t * 1.4);
		upperRing.scale.set(effRad, 1, effRad);
		upperRing.visible = st.env > .01 && snapPhase < .75;
		lowerRing.position.copy(vMid).addScaledVector(vAxis, -cageHalf);
		lowerRing.quaternion.copy(qAlign);
		lowerRing.rotateY(-st.t * 1.4);
		lowerRing.scale.set(effRad * (hasSockets ? .72 : 1), 1, effRad * (hasSockets ? .72 : 1));
		lowerRing.visible = upperRing.visible;
		updateThreads(st, snapPhase, tension, effRad, cageHalf);
		updateDust(st, snapPhase, tension);
		rosette.visible = snapPhase > .01 && st.env > .01;
		rosette.position.copy(vMid);
		rosette.rotation.set(0, st.t * 1.8, snapPhase * 1.2);
		const rs = rad * (.55 + 1.75 * Math.sqrt(snapPhase));
		rosette.scale.set(rs, rs, rs);
	}
	return {
		vA,
		vB,
		vMid,
		updateGeometry
	};
}
//#endregion
//#region src/blocks/atelier/loomShaders.js
const spindleShader = {
	vertex: `
    varying vec2 vUv;
    void main(){
      vUv=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uTime,uEnv,uIntensity,uLook,uTension;
    varying vec2 vUv;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float band=sin(vUv.y*3.14159265);
      float majorTick=smoothstep(0.82,0.97,cos(vUv.x*TAU*12.0));
      float minorTick=smoothstep(0.90,0.99,cos(vUv.x*TAU*48.0))*0.55;
      float seamLine=exp(-pow(abs(vUv.y-0.5)*7.5,2.0));
      float filigree=seamLine*0.75+(majorTick+minorTick)*band;
      float pulse=0.72+0.28*sin(vUv.x*TAU*3.0-uTime*4.5);
      float a=sat(filigree*band*pulse*(0.45+0.55*uTension)*uEnv);
      if(a<0.01)discard;
      vec3 col=rampPalette(sat(0.35+0.65*filigree),uShadow,uMid,uHigh);
      gl_FragColor=vec4(col*uIntensity*(1.0+0.6*majorTick),a);
    }
  `
};
const threadShader = {
	vertex: `
    attribute float aEdge;
    varying vec2 vUv;
    varying float vEdge;
    void main(){
      vUv=uv;
      vEdge=aEdge;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uTime,uPhase,uEnv,uIntensity,uLook,uHarmonics,uTension,uSnap;
    varying vec2 vUv;
    varying float vEdge;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float across=1.0-abs(vEdge*2.0-1.0);
      float core=pow(sat(across),2.4);
      float sheen=pow(sat(across),0.75)*0.45;
      float nodeWave=abs(sin(vUv.x*3.14159265*uHarmonics));
      float antinode=0.55+0.75*nodeWave*uTension;
      float travel=0.75+0.35*sin(vUv.x*22.0-uTime*14.0);
      float endFade=smoothstep(0.0,0.06,vUv.x)*smoothstep(1.0,0.93,vUv.x);
      float lum=(core*1.55+sheen)*antinode*travel*(1.0+uSnap*1.4);
      float alpha=sat(lum*endFade*uEnv);
      if(alpha<0.008)discard;
      vec3 col=rampPalette(sat(0.32+core*0.68+uSnap*0.25),uShadow,uMid,uHigh);
      gl_FragColor=vec4(col*uIntensity*lum,alpha);
    }
  `
};
const needleShader = {
	vertex: `
    varying vec3 vLocal;
    void main(){
      vLocal=position;
      vec4 wp=instanceMatrix*vec4(position,1.0);
      gl_Position=projectionMatrix*modelViewMatrix*wp;
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uEnv,uIntensity,uLook;
    varying vec3 vLocal;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float tip=sat(0.55+0.45*abs(vLocal.y));
      vec3 col=rampPalette(sat(0.55+tip*0.45),uShadow,uMid,uHigh);
      gl_FragColor=vec4(col*uIntensity*1.9,sat(uEnv*0.95));
    }
  `
};
const rosetteShader = {
	vertex: `
    varying vec2 vUv;
    void main(){
      vUv=uv*2.0-1.0;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uSnap,uEnv,uIntensity,uLook;
    varying vec2 vUv;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float r=length(vUv);
      if(r>1.0||uSnap<0.01)discard;
      float ang=atan(vUv.y,vUv.x);
      float rays=pow(abs(cos(ang*3.0)),14.0)*exp(-r*2.4);
      float crossSlash=pow(abs(cos(ang*2.0+0.52)),26.0)*exp(-r*1.6);
      float ring=exp(-pow((r-0.22-uSnap*0.58)*11.0,2.0))*(1.0-uSnap*0.65);
      float core=exp(-r*9.5)*(1.0-uSnap*0.4);
      float val=(rays*1.3+crossSlash*1.6+ring*1.4+core*1.8)*sin(uSnap*3.14159265);
      float a=sat(val*uEnv);
      if(a<0.01)discard;
      vec3 col=rampPalette(sat(0.4+val*0.5),uShadow,uMid,uHigh);
      gl_FragColor=vec4(col*uIntensity*1.8,a);
    }
  `
};
const dustShader = {
	vertex: `
    void main(){
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uEnv,uIntensity,uLook;
    ${PALETTE_COLOR_FRAG}
    void main(){
      vec3 col=rampPalette(0.82,uShadow,uMid,uHigh);
      gl_FragColor=vec4(col*uIntensity*1.6,sat(uEnv*0.88));
    }
  `
};
//#endregion
//#region src/blocks/atelier/aetherLoom.js
const TAU$3 = Math.PI * 2;
function createParts(ctx, tracker, uniforms, { steps, stitchCount }) {
	const T = ctx.T;
	const ringSeg = Math.max(24, Math.round(56 * ctx.lodFactor));
	const spindleMat = makeBlockMaterial(ctx, {
		uniforms,
		...spindleShader
	});
	const spindleGeo = new T.CylinderGeometry(1, 1, .16, ringSeg, 1, true);
	const upperRing = tracker.mesh("loom-spindle-top", spindleGeo, spindleMat, 4);
	const lowerRing = tracker.mesh("loom-spindle-bottom", spindleGeo, spindleMat, 4);
	const threadMat = makeBlockMaterial(ctx, {
		uniforms,
		...threadShader
	});
	const threads = [];
	for (let i = 0; i < stitchCount; i++) {
		const rib = createDynamicRibbon(ctx, steps);
		const mesh = tracker.mesh("loom-thread-" + i, rib.geometry, threadMat, 5);
		const fromPts = Array.from({ length: steps + 1 }, () => [
			0,
			0,
			0
		]);
		threads.push({
			rib,
			mesh,
			fromPts,
			phaseOffset: i * .97,
			angle: i / stitchCount * TAU$3,
			start: i * (.24 / stitchCount)
		});
	}
	const needleGeo = new T.OctahedronGeometry(1, 0);
	const needleMat = makeBlockMaterial(ctx, {
		uniforms,
		...needleShader
	});
	const needles = tracker.instances("loom-needles", needleGeo, needleMat, stitchCount, 6);
	const rosetteGeo = new T.PlaneGeometry(2, 2);
	const rosetteMat = makeBlockMaterial(ctx, {
		uniforms,
		...rosetteShader
	});
	const rosette = tracker.mesh("loom-snap-rosette", rosetteGeo, rosetteMat, 7);
	const dustCount = Math.max(12, Math.round(54 * ctx.lodFactor));
	const rng = ctx.jumpRng(4201);
	const dustSeeds = Array.from({ length: dustCount }, (_, i) => {
		const u = .12 + .76 * rng(), ang = rng() * TAU$3;
		return {
			point: threads[i % stitchCount].fromPts[Math.min(steps, Math.round(u * steps))],
			u,
			ang,
			x: Math.cos(ang),
			z: Math.sin(ang),
			speed: .7 + 1.3 * rng(),
			size: .024 + .032 * rng()
		};
	});
	const dustGeo = new T.OctahedronGeometry(1, 0);
	const dustMat = makeBlockMaterial(ctx, {
		uniforms,
		...dustShader
	});
	return {
		upperRing,
		lowerRing,
		threads,
		needles,
		rosette,
		dustMesh: tracker.instances("loom-pollen", dustGeo, dustMat, dustCount, 6),
		dustSeeds
	};
}
defineBlock({
	...blockMeta("blk-aether-loom"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const stitchCount = Math.max(3, Math.min(12, Math.round((params.stitchCount ?? 6) * (ctx.lod >= 3 ? .5 : 1))));
		const steps = Math.max(12, Math.round(28 * ctx.lodFactor));
		const rad = params.radius ?? 1.55;
		const harmonics = params.harmonics ?? 3;
		const snapAt = clamp(params.snapAt ?? .74, .45, .92);
		const intensity = params.intensity ?? 1.85;
		const uniforms = {
			...paletteUniforms(ctx),
			uHarmonics: { value: harmonics },
			uTension: { value: 0 },
			uSnap: { value: 0 }
		};
		uniforms.uIntensity.value = intensity;
		const hasSockets = Boolean(params.from || params.to);
		const defaultFrom = [
			0,
			1.4,
			-2.4
		], defaultTo = [
			0,
			1.3,
			2
		];
		const shape = {
			steps,
			stitchCount,
			rad,
			harmonics,
			hasSockets
		};
		const { vA, vB, vMid, updateGeometry } = createLoomMotion(T, createParts(ctx, tracker, uniforms, shape), shape);
		const space = createRibbonSpace(ctx);
		const vWorldA = new T.Vector3(), vWorldB = new T.Vector3();
		const localA = [
			0,
			0,
			0
		], localB = [
			0,
			0,
			0
		];
		const emitLight = createLocalLight(ctx, "#" + new T.Color(ctx.palette[2]).getHexString(), Math.max(9, rad * 5.5));
		return {
			update(t, extra = {}) {
				const st = timeState(t, ctx, params, "once");
				const p = st.p;
				const snapPhase = p < snapAt ? 0 : clamp((p - snapAt) / Math.max(.06, 1 - snapAt), 0, 1);
				const tension = smoothstep(.18, .42, p) * (1 - smoothstep(snapAt, snapAt + .12, p));
				const cinch = p < snapAt ? 1 - .12 * smoothstep(.36, snapAt, p) : lerp(.88, .06, smoothstep(0, .45, snapPhase));
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = p;
				uniforms.uEnv.value = st.env;
				uniforms.uTension.value = tension;
				uniforms.uSnap.value = snapPhase;
				uniforms.uIntensity.value = intensity;
				const tSample = extra.tScene ?? st.t;
				let wFrom = null, wTo = null;
				if (hasSockets) {
					space.refresh();
					wFrom = resolvePoint(ctx, params.from, tSample, defaultFrom);
					wTo = resolvePoint(ctx, params.to, tSample, defaultTo);
					space.write(localA, wFrom);
					space.write(localB, wTo);
					vA.fromArray(localA);
					vB.fromArray(localB);
				} else {
					vA.set(0, .24, 0);
					vB.set(0, 2.42, 0);
				}
				const effRad = rad * cinch;
				updateGeometry(st, snapPhase, tension, effRad);
				const snapSpike = gaussianPulse(p - snapAt, .045);
				if (extra.mist) if (hasSockets && wFrom && wTo) {
					vWorldA.fromArray(wFrom);
					vWorldB.fromArray(wTo);
					extra.mist.trail(vWorldA, vWorldB, .48 + effRad * .35, (.55 + .45 * snapSpike) * st.env, 0, Math.min(1, p * 3.2));
				} else extra.mist.wave(ctx.group, effRad * 1.25, (.45 + .55 * snapSpike) * st.env);
				if (st.env > .02) emitLight(vMid, (2.4 + 3.2 * tension + 8.5 * snapSpike) * st.env);
				if (snapSpike > .08 && ctx.emitPost) ctx.emitPost({
					whiteout: snapSpike * .14,
					bloomSpike: snapSpike * 1.25,
					exposureBoost: 1 + snapSpike * .22
				});
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/atelier/chronoAstrolabe.js
const TAU$2 = Math.PI * 2;
const armillaryShader = {
	vertex: `
    varying vec2 vUv;
    varying vec3 vNormV;
    void main(){
      vUv=uv;
      vNormV=normalize(normalMatrix*normal);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uTime,uEnv,uIntensity,uLook,uStasis;
    varying vec2 vUv;
    varying vec3 vNormV;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float edgeRail=smoothstep(0.34,0.46,abs(vUv.y-0.5));
      float ticks60=smoothstep(0.84,0.98,cos(vUv.x*TAU*60.0))*smoothstep(0.38,0.12,abs(vUv.y-0.5));
      float ticks12=smoothstep(0.92,0.995,cos(vUv.x*TAU*12.0));
      float centerSlot=1.0-smoothstep(0.08,0.18,abs(vUv.y-0.5));
      float cutout=edgeRail*0.9+ticks60*0.75+ticks12*1.15+centerSlot*0.28;
      if(cutout<0.12)discard;
      float fres=pow(1.0-abs(vNormV.z),1.8);
      float lockGlow=1.0+0.55*uStasis*ticks12;
      vec3 baseCol=rampPalette(sat(0.28+cutout*0.55+fres*0.25),uShadow,uMid,uHigh);
      vec3 brassTint=vec3(1.0,0.80,0.42);
      vec3 col=mix(baseCol,brassTint*(0.75+0.45*fres),edgeRail*0.62);
      gl_FragColor=vec4(col*uIntensity*lockGlow*(0.88+0.42*fres),sat(cutout*uEnv*0.94));
    }
  `
};
const dialShader = {
	vertex: `
    varying vec2 vUv;
    void main(){
      vUv=uv*2.0-1.0;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uEnv,uIntensity,uLook,uHandAngle,uStasis;
    varying vec2 vUv;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float r=length(vUv);
      if(r>1.0)discard;
      float a=atan(vUv.y,vUv.x);
      float chapterRing=exp(-pow((r-0.84)*26.0,2.0))+0.65*exp(-pow((r-0.68)*32.0,2.0));
      float numerals=smoothstep(0.88,0.99,cos(a*12.0))*smoothstep(0.66,0.74,r)*smoothstep(0.88,0.80,r);
      // Minute & hour hands rotating by uHandAngle
      vec2 dMin=vec2(cos(uHandAngle),sin(uHandAngle));
      float projM=clamp(dot(vUv,dMin),0.0,0.80);
      float minHand=smoothstep(0.026,0.006,length(vUv-dMin*projM));
      vec2 dHr=vec2(cos(uHandAngle*0.25+0.8),sin(uHandAngle*0.25+0.8));
      float projH=clamp(dot(vUv,dHr),0.0,0.52);
      float hrHand=smoothstep(0.034,0.008,length(vUv-dHr*projH));
      float hub=exp(-r*16.0);
      float ink=chapterRing*0.75+numerals*1.1+(minHand+hrHand)*1.45+hub*1.6;
      float alpha=sat(ink*uEnv*(0.65+0.35*uStasis));
      if(alpha<0.012)discard;
      vec3 col=rampPalette(sat(0.35+ink*0.5),uShadow,uMid,uHigh);
      gl_FragColor=vec4(col*uIntensity*1.35,alpha);
    }
  `
};
const domeShader$1 = {
	vertex: `
    varying vec3 vN;
    varying vec3 vV;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.0);
      vN=normalize(normalMatrix*normal);
      vV=normalize(-mv.xyz);
      gl_Position=projectionMatrix*mv;
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uTime,uEnv,uIntensity,uLook,uDispersion,uStasis,uRewind;
    varying vec3 vN;
    varying vec3 vV;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float ndv=sat(abs(dot(vN,vV)));
      float fres=pow(1.0-ndv,3.2);
      float ripple=0.5+0.5*sin((1.0-ndv)*18.0-uTime*3.0);
      vec3 spectrum=0.5+0.5*cos(TAU*(fres*1.35+uTime*0.08+vec3(0.0,0.33,0.67)));
      vec3 base=rampPalette(sat(fres*0.9+0.2),uShadow,uMid,uHigh);
      vec3 col=mix(base,spectrum*uHigh*1.35,sat(uDispersion*0.55));
      float shellAlpha=sat(fres*(0.11+0.34*uStasis+0.18*uRewind)*(0.75+0.25*ripple)*uEnv);
      if(shellAlpha<0.006)discard;
      gl_FragColor=vec4(col*uIntensity*(0.62+0.45*uStasis),shellAlpha);
    }
  `
};
const shardShader$1 = {
	vertex: `
    varying vec3 vN;
    varying vec3 vV;
    varying float vSeed;
    void main(){
      vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.0);
      vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);
      vV=normalize(-mv.xyz);
      vSeed=instanceMatrix[3][0]*0.37+instanceMatrix[3][1]*0.71;
      gl_Position=projectionMatrix*mv;
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uEnv,uIntensity,uLook,uDispersion,uStasis;
    varying vec3 vN;
    varying vec3 vV;
    varying float vSeed;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float ndv=sat(abs(dot(normalize(vN),normalize(vV))));
      float rim=pow(1.0-ndv,2.1);
      float facet=smoothstep(0.55,0.95,ndv);
      vec3 prism=0.5+0.5*cos(TAU*(ndv*1.4+vSeed+vec3(0.0,0.33,0.67)));
      vec3 glass=rampPalette(sat(0.3+rim*0.65+facet*0.35),uShadow,uMid,uHigh);
      vec3 col=mix(glass,prism*1.25,sat(uDispersion*0.48*rim))*(0.7+1.15*rim+0.75*facet);
      float alpha=sat((0.38+0.58*rim+0.25*uStasis)*uEnv);
      gl_FragColor=vec4(col*uIntensity,alpha);
    }
  `
};
const coreShader$1 = {
	vertex: `
    varying vec3 vN;
    void main(){
      vN=normalize(normalMatrix*normal);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uEnv,uIntensity,uLook;
    varying vec3 vN;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float glow=0.55+0.45*abs(vN.z);
      vec3 col=rampPalette(0.88,uShadow,uMid,uHigh);
      gl_FragColor=vec4(col*uIntensity*2.2*glow,sat(uEnv));
    }
  `
};
defineBlock({
	...blockMeta("blk-chrono-astrolabe"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const rad = params.radius ?? 1.95;
		const freezeAt = clamp(params.freezeAt ?? .26, .12, .45);
		const rewindAt = clamp(params.rewindAt ?? .7, Math.max(freezeAt + .12, .5), .88);
		const dispersion = params.dispersion ?? 1.15;
		const intensity = params.intensity ?? 1.8;
		const shardCount = Math.max(12, Math.round((params.shardCount ?? 56) * ctx.lodFactor));
		const uniforms = {
			...paletteUniforms(ctx),
			uDispersion: { value: dispersion },
			uStasis: { value: 0 },
			uRewind: { value: 0 },
			uHandAngle: { value: 0 }
		};
		uniforms.uIntensity.value = intensity;
		const center = new T.Group();
		center.name = "astrolabe-gimbal-root";
		center.position.y = 1.42;
		tracker.add(center);
		const ringSeg = Math.max(28, Math.round(64 * ctx.lodFactor));
		const armillaryMat = makeBlockMaterial(ctx, {
			uniforms,
			...armillaryShader
		});
		const gimbals = [];
		const radii = [
			rad,
			rad * .78,
			rad * .58
		];
		const widths = [
			.2,
			.16,
			.13
		];
		for (let i = 0; i < 3; i++) {
			const geo = new T.CylinderGeometry(radii[i], radii[i], widths[i], ringSeg, 1, true);
			const ring = tracker.mesh("astrolabe-ring-" + i, geo, armillaryMat, 4, center);
			gimbals.push(ring);
		}
		const dialGeo = new T.PlaneGeometry(rad * 1.5, rad * 1.5);
		const dialMat = makeBlockMaterial(ctx, {
			uniforms,
			...dialShader
		});
		const dial = tracker.mesh("astrolabe-clock-face", dialGeo, dialMat, 5, center);
		const domeSeg = Math.max(18, Math.round(36 * ctx.lodFactor));
		const domeGeo = new T.SphereGeometry(rad * 1.04, domeSeg, Math.round(domeSeg * .65));
		const domeMat = makeBlockMaterial(ctx, {
			uniforms,
			side: T.FrontSide,
			...domeShader$1
		});
		const dome = tracker.mesh("astrolabe-stasis-dome", domeGeo, domeMat, 3, center);
		const shardGeo = createShardBase(ctx, 2.35, 4301);
		const shardMat = makeBlockMaterial(ctx, {
			uniforms,
			blending: T.NormalBlending,
			...shardShader$1
		});
		const shards = tracker.instances("astrolabe-chrono-shards", shardGeo, shardMat, shardCount, 6, center);
		const rng = ctx.jumpRng(4302);
		const shardData = Array.from({ length: shardCount }, () => {
			const theta = rng() * TAU$2, phi = Math.acos(2 * rng() - 1);
			return {
				dir: [
					Math.sin(phi) * Math.cos(theta),
					Math.cos(phi) * .78,
					Math.sin(phi) * Math.sin(theta)
				],
				dist: rad * (.46 + .68 * rng()),
				spin: [
					rng() * 5 - 2.5,
					rng() * 5 - 2.5,
					rng() * 5 - 2.5
				],
				baseRot: [
					rng() * TAU$2,
					rng() * TAU$2,
					rng() * TAU$2
				],
				scale: .056 + .088 * rng(),
				driftPhase: rng() * TAU$2
			};
		});
		const coreGeo = new T.OctahedronGeometry(.22, 1);
		const coreMat = makeBlockMaterial(ctx, {
			uniforms,
			...coreShader$1
		});
		const coreMesh = tracker.mesh("astrolabe-core", coreGeo, coreMat, 7, center);
		const dummy = new T.Object3D();
		const vLight = new T.Vector3();
		const emitLight = createLocalLight(ctx, "#" + new T.Color(ctx.palette[2]).getHexString(), Math.max(10, rad * 5));
		let lastTime;
		function updateShards(st, tau, stasis) {
			if (lastTime === st.t) return;
			lastTime = st.t;
			const grow = smoothstep(.02, .16, tau);
			for (let i = 0; i < shardCount; i++) {
				const s = shardData[i];
				const microFloat = stasis * .022 * Math.sin(st.t * 2.4 + s.driftPhase);
				const reach = s.dist * tau + microFloat;
				dummy.position.set(s.dir[0] * reach, s.dir[1] * reach + microFloat * .6, s.dir[2] * reach);
				dummy.rotation.set(s.baseRot[0] + s.spin[0] * tau, s.baseRot[1] + s.spin[1] * tau, s.baseRot[2] + s.spin[2] * tau);
				const sc = s.scale * grow * st.env;
				dummy.scale.set(sc * .8, sc * 1.65, sc * .32);
				dummy.updateMatrix();
				shards.setMatrixAt(i, dummy.matrix);
			}
			shards.instanceMatrix.needsUpdate = true;
		}
		return {
			update(t, extra = {}) {
				const st = timeState(t, ctx, params, "once");
				const p = st.p;
				let tau = 0, stasis = 0, rewind = 0, handAngle = 0;
				if (p < freezeAt) {
					const q = p / Math.max(1e-4, freezeAt);
					tau = 1 - Math.pow(1 - q, 2.8);
					handAngle = Math.floor(q * 12) * TAU$2 / 12;
				} else if (p < rewindAt) {
					const hold = (p - freezeAt) / Math.max(1e-4, rewindAt - freezeAt);
					const shudder = Math.exp(-hold * 11) * Math.sin(hold * 38) * .035;
					tau = 1 + shudder;
					stasis = 1 - .15 * hold;
					handAngle = TAU$2 + shudder * 2.4;
				} else {
					const rw = (p - rewindAt) / Math.max(1e-4, 1 - rewindAt);
					rewind = smoothstep(0, .3, rw);
					tau = Math.max(0, 1 - Math.pow(rw, 2.1));
					handAngle = TAU$2 * (1 - rw * 2.5);
				}
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = p;
				uniforms.uEnv.value = st.env;
				uniforms.uStasis.value = stasis;
				uniforms.uRewind.value = rewind;
				uniforms.uHandAngle.value = handAngle;
				uniforms.uDispersion.value = dispersion;
				uniforms.uIntensity.value = intensity;
				gimbals[0].rotation.set(.38 + tau * 1.15, tau * 1.9, .15);
				gimbals[1].rotation.set(-.62, tau * -2.4, .52 + tau * 1.3);
				gimbals[2].rotation.set(.95 - tau * 1.7, .35, -tau * 2.8);
				dial.rotation.set(-.28, 0, 0);
				dome.scale.setScalar(.24 + .42 * Math.min(1.08, tau));
				const freezeFlash = gaussianPulse(p - freezeAt, .04);
				const implosionFlash = gaussianPulse(p - .94, .045);
				const corePulse = 1 + .65 * freezeFlash + 1.1 * implosionFlash + .15 * Math.sin(st.t * 7);
				coreMesh.scale.setScalar(corePulse);
				coreMesh.rotation.set(st.t * 1.5, handAngle, 0);
				updateShards(st, tau, stasis);
				if (extra.mist) extra.mist.wave(ctx.group, rad * (.4 + .75 * tau), (.4 + .6 * Math.max(freezeFlash, implosionFlash)) * st.env);
				if (st.env > .02) emitLight(vLight.set(0, 1.42, 0), (2.5 + 2 * stasis + 7.5 * Math.max(freezeFlash, implosionFlash)) * st.env);
				const postPeak = Math.max(freezeFlash * .65, implosionFlash);
				if (postPeak > .08 && ctx.emitPost) ctx.emitPost({
					whiteout: postPeak * .12,
					bloomSpike: postPeak * 1.15,
					exposureBoost: 1 + postPeak * .18
				});
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/atelier/myceliumBloom.js
const TAU$1 = Math.PI * 2;
const webShader = {
	vertex: `
    varying vec2 vXZ;
    void main(){
      vXZ=position.xz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uTime,uEnv,uIntensity,uLook,uRadius,uClear,uPulseRate,uGrowth,uSeed;
    varying vec2 vXZ;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float r=length(vXZ);
      float maxR=uRadius*uGrowth;
      if(r>maxR||r<uClear*0.75)discard;
      float clearMask=uClear>0.001?smoothstep(uClear*0.75,uClear*1.15,r):1.0;
      float outerMask=smoothstep(maxR,maxR*0.68,r);
      float a=atan(vXZ.y,vXZ.x);
      float warp=fbm(vXZ*1.85+uSeed);
      // Multi-order branching dendritic hyphae filaments with deep forest contrast
      float branch1=pow(abs(cos(a*4.0+r*1.9+(warp-0.5)*3.4)),14.0);
      float branch2=pow(abs(cos(a*9.0-r*2.8+(warp-0.5)*5.0)),18.0)*smoothstep(0.12,0.55,r/max(0.2,uRadius));
      float fine=pow(abs(cos(a*18.0+warp*7.0)),22.0)*0.45;
      float hyphae=sat(branch1+branch2*0.85+fine);
      // Heartbeat bioluminescent nutrient pulse traveling outward along roots
      float beat=0.52+0.48*sin(r*4.2-uTime*uPulseRate*3.6);
      float softGlow=exp(-r*1.55)*0.10*(uClear>0.01?clearMask:1.0);
      float lum=(hyphae*(0.42+0.62*beat)+softGlow)*clearMask*outerMask;
      float alpha=sat(lum*uEnv*0.88);
      if(alpha<0.01)discard;
      vec3 col=rampPalette(sat(0.18+hyphae*0.48+beat*0.28),uShadow,uMid,uHigh);
      gl_FragColor=vec4(col*uIntensity*0.64,alpha);
    }
  `
};
const rootShader = {
	vertex: `
    varying vec2 vUv;
    void main(){
      vUv=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uTime,uEnv,uIntensity,uLook,uPulseRate,uGrowth;
    varying vec2 vUv;
    ${PALETTE_COLOR_FRAG}
    void main(){
      if(vUv.x>uGrowth)discard;
      float tipFade=smoothstep(uGrowth,max(0.0,uGrowth-0.18),vUv.x);
      float pulse=0.5+0.5*sin(vUv.x*9.0-uTime*uPulseRate*3.8);
      vec3 col=rampPalette(sat(0.3+0.65*pulse),uShadow,uMid,uHigh);
      gl_FragColor=vec4(col*uIntensity*(0.8+0.9*pulse),sat(tipFade*uEnv*0.88));
    }
  `
};
const chaliceShader = {
	vertex: `
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vLocal;
    void main(){
      vLocal=position;
      vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.0);
      vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);
      vV=normalize(-mv.xyz);
      gl_Position=projectionMatrix*mv;
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uTime,uEnv,uIntensity,uLook,uPulseRate;
    varying vec3 vN;
    varying vec3 vV;
    varying vec3 vLocal;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float ndv=sat(abs(dot(normalize(vN),normalize(vV))));
      float fres=pow(1.0-ndv,1.85);
      float capZone=smoothstep(0.32,0.54,vLocal.y);
      float a=atan(vLocal.z,vLocal.x);
      float gills=abs(cos(a*14.0))*capZone;
      float breath=0.74+0.26*sin(uTime*uPulseRate*3.2-vLocal.y*4.0);
      vec3 capCol=rampPalette(sat(0.24+capZone*0.38+fres*0.35),uShadow,uMid,uHigh);
      vec3 gillWarm=mix(uMid,vec3(1.0,0.78,0.36),0.65);
      vec3 col=mix(capCol,gillWarm,gills*0.58);
      float lum=(0.42+0.78*fres+0.42*gills)*breath;
      float alpha=sat((0.54+0.42*fres)*uEnv);
      gl_FragColor=vec4(col*uIntensity*lum,alpha);
    }
  `
};
const sporeShader = {
	vertex: `
    varying float vBell;
    varying vec3 vN;
    varying vec3 vV;
    uniform float uTime,uPulseRate;
    void main(){
      vBell=smoothstep(-0.08,0.05,position.y);
      vec3 p=position;
      float swim=sin(uTime*uPulseRate*4.5+instanceMatrix[3][1]*5.0);
      p.xz*=1.0+0.22*(1.0-vBell)*swim;
      p.y+=0.015*vBell*swim;
      vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.0);
      vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);
      vV=normalize(-mv.xyz);
      gl_Position=projectionMatrix*mv;
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uEnv,uIntensity,uLook;
    varying float vBell;
    varying vec3 vN;
    varying vec3 vV;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float fres=pow(1.0-sat(abs(dot(normalize(vN),normalize(vV)))),1.6);
      vec3 col=rampPalette(sat(0.45+0.45*vBell+0.25*fres),uShadow,uMid,uHigh);
      float alpha=sat((0.35+0.62*fres)*uEnv);
      gl_FragColor=vec4(col*uIntensity*(1.1+0.9*fres),alpha);
    }
  `
};
function buildChaliceGeometry(T, lod) {
	const prof = [];
	const segs = lod >= 2 ? 14 : 26;
	for (const [r, y] of [
		[.022, 0],
		[.02, .14],
		[.018, .28],
		[.024, .38],
		[.065, .44],
		[.135, .49],
		[.205, .53],
		[.245, .545],
		[.215, .555],
		[.11, .525],
		[.03, .48],
		[0, .465]
	]) prof.push(new T.Vector2(r, y));
	const geo = new T.LatheGeometry(prof, segs);
	const pos = geo.attributes.position;
	for (let i = 0; i < pos.count; i++) {
		const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
		const a = Math.atan2(z, x);
		const cupMask = smoothstep(.36, .54, y);
		const bend = .035 * Math.sin(y * 4.5);
		const scallop = 1 + .08 * cupMask * Math.cos(a * 7);
		pos.setXYZ(i, x * scallop + bend, y + .012 * cupMask * Math.sin(a * 7), z * scallop);
	}
	geo.computeVertexNormals();
	return geo;
}
defineBlock({
	...blockMeta("blk-mycelium-bloom"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const rad = params.radius ?? 2.1;
		const capCount = Math.max(3, Math.min(20, Math.round((params.capCount ?? 9) * (ctx.lod >= 2 ? .6 : 1))));
		const sporeCount = Math.max(8, Math.round((params.sporeCount ?? 36) * ctx.lodFactor));
		const pulseRate = params.pulseRate ?? 1.25;
		const clearCenter = clamp(params.clearCenter ?? 0, 0, Math.max(0, rad * .7));
		const intensity = params.intensity ?? 1.65;
		const playback = ctx.loop === false ? "once" : "loop";
		const uniforms = {
			...paletteUniforms(ctx),
			uRadius: { value: rad },
			uClear: { value: clearCenter },
			uPulseRate: { value: pulseRate },
			uGrowth: { value: 1 }
		};
		uniforms.uIntensity.value = intensity;
		const webGeo = new T.PlaneGeometry(rad * 2.2, rad * 2.2, 1, 1).rotateX(-Math.PI * .5);
		webGeo.translate(0, .018, 0);
		const webMat = makeBlockMaterial(ctx, {
			uniforms,
			...webShader
		});
		tracker.mesh("mycelium-hyphae-web", webGeo, webMat, 2);
		const rootCount = ctx.lod >= 2 ? 4 : 7;
		const rng = ctx.jumpRng(4401);
		const rootMat = makeBlockMaterial(ctx, {
			uniforms,
			...rootShader
		});
		const startR = Math.max(.06, clearCenter * .95);
		for (let i = 0; i < rootCount; i++) {
			const baseA = i / rootCount * TAU$1 + rng() * .35;
			const pts = [];
			const segs = ctx.lod >= 2 ? 8 : 14;
			for (let s = 0; s <= segs; s++) {
				const q = s / segs;
				const rr = lerp(startR, rad * (.78 + .2 * rng()), q);
				const wig = baseA + .28 * Math.sin(q * 5.2 + i * 1.7);
				const archY = .014 + .032 * Math.sin(q * Math.PI * 2) * Math.max(0, 1 - q * .6);
				pts.push(new T.Vector3(Math.cos(wig) * rr, archY, Math.sin(wig) * rr));
			}
			const tube = new T.TubeGeometry(new T.CatmullRomCurve3(pts), segs * 2, .018, ctx.lod >= 2 ? 4 : 6, false);
			tracker.mesh("mycelium-root-" + i, tube, rootMat, 3);
		}
		const chaliceGeo = buildChaliceGeometry(T, ctx.lod);
		const chaliceMat = makeBlockMaterial(ctx, {
			uniforms,
			blending: T.NormalBlending,
			...chaliceShader
		});
		const chalices = tracker.instances("mycelium-chalices", chaliceGeo, chaliceMat, capCount, 5);
		const minCapR = clearCenter > .01 ? Math.max(clearCenter + .12, rad * .32) : 0;
		const capSpecs = Array.from({ length: capCount }, (_, i) => {
			const hero = i === 0 && clearCenter <= .01;
			const ang = i / Math.max(1, capCount - (clearCenter <= .01 ? 1 : 0)) * TAU$1 + rng() * .42;
			const dist = hero ? .04 : lerp(minCapR, rad * .82, .18 + .82 * (i * .618034 % 1));
			return {
				x: Math.cos(ang) * dist,
				z: Math.sin(ang) * dist,
				yaw: rng() * TAU$1,
				tilt: (rng() - .5) * .22,
				scale: (hero ? 1.32 : .58 + .62 * rng()) * Math.min(1.35, .55 + rad * .32),
				delay: hero ? .02 : .06 + .28 * (dist / Math.max(.2, rad)),
				phase: rng() * TAU$1
			};
		});
		const sporeGeo = new T.SphereGeometry(.055, ctx.lod >= 2 ? 7 : 12, ctx.lod >= 2 ? 6 : 10);
		const sPos = sporeGeo.attributes.position;
		for (let i = 0; i < sPos.count; i++) {
			const x = sPos.getX(i), y = sPos.getY(i), z = sPos.getZ(i);
			sPos.setXYZ(i, x * (y < 0 ? 1.25 : 1), y < 0 ? y * 1.65 : y * .95, z * (y < 0 ? 1.25 : 1));
		}
		sporeGeo.computeVertexNormals();
		const sporeMat = makeBlockMaterial(ctx, {
			uniforms,
			...sporeShader
		});
		const spores = tracker.instances("mycelium-medusa-spores", sporeGeo, sporeMat, sporeCount, 6);
		const sporeSpecs = Array.from({ length: sporeCount }, (_, i) => {
			const host = capSpecs[i % capSpecs.length];
			return {
				ox: host.x + (rng() - .5) * .24,
				oz: host.z + (rng() - .5) * .24,
				baseY: .28 * host.scale,
				rise: .85 + 1.45 * rng(),
				phase: rng(),
				swirlR: .08 + .24 * rng(),
				swirlHz: .8 + 1.4 * rng(),
				size: .65 + .75 * rng()
			};
		});
		const dummy = new T.Object3D();
		const vLight = new T.Vector3();
		const emitLight = createLocalLight(ctx, "#" + new T.Color(ctx.palette[1]).lerp(new T.Color(ctx.palette[2]), .5).getHexString(), Math.max(6, rad * 3.8));
		let lastCaps, lastSpores, lastX, lastZ;
		const sample = fieldProbe(ctx, .6);
		function updateCaps(st) {
			if (st.t === lastCaps) return;
			lastCaps = st.t;
			for (let i = 0; i < capCount; i++) {
				const c = capSpecs[i];
				const sprout = playback === "loop" ? 1 : smoothstep(c.delay, c.delay + .24, st.p);
				const localBreath = 1 + .07 * Math.sin(st.t * pulseRate * 3.2 + c.phase);
				const sc = c.scale * sprout * st.env;
				dummy.position.set(c.x, 0, c.z);
				dummy.rotation.set(c.tilt, c.yaw, .05 * Math.sin(st.t * 1.4 + c.phase));
				dummy.scale.set(sc * localBreath, Math.max(1e-4, sc * (2 - localBreath)), sc * localBreath);
				dummy.updateMatrix();
				chalices.setMatrixAt(i, dummy.matrix);
			}
			chalices.instanceMatrix.needsUpdate = true;
		}
		function updateSpores(st, growth, wx, wz) {
			if (st.t === lastSpores && wx === lastX && wz === lastZ) return;
			lastSpores = st.t;
			lastX = wx;
			lastZ = wz;
			for (let i = 0; i < sporeCount; i++) {
				const sp = sporeSpecs[i];
				const cycle = (st.t * .22 * pulseRate + sp.phase) % 1;
				const lifeEnv = Math.sin(cycle * Math.PI) * growth * st.env;
				const ang = cycle * TAU$1 * sp.swirlHz + sp.phase * TAU$1;
				const x = sp.ox + Math.cos(ang) * sp.swirlR + wx * cycle * sp.rise;
				const y = sp.baseY + cycle * sp.rise;
				const z = sp.oz + Math.sin(ang) * sp.swirlR + wz * cycle * sp.rise;
				dummy.position.set(x, y, z);
				dummy.rotation.set(.15 * Math.sin(ang), ang, .15 * Math.cos(ang));
				const sc = Math.max(1e-4, sp.size * lifeEnv * Math.min(.76, .34 + rad * .16));
				dummy.scale.setScalar(sc);
				dummy.updateMatrix();
				spores.setMatrixAt(i, dummy.matrix);
			}
			spores.instanceMatrix.needsUpdate = true;
		}
		return {
			update(t, extra = {}) {
				const st = timeState(t, ctx, params, playback);
				const growth = playback === "loop" ? 1 : smoothstep(0, .28, st.p);
				const breath = .5 + .5 * Math.sin(st.t * pulseRate * 3.2);
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
				uniforms.uRadius.value = rad;
				uniforms.uClear.value = clearCenter;
				uniforms.uPulseRate.value = pulseRate;
				uniforms.uGrowth.value = growth;
				uniforms.uIntensity.value = intensity;
				updateCaps(st);
				const field = sample();
				updateSpores(st, growth, (extra.wx ?? field?.wind?.[0] ?? 0) * .16, (extra.wz ?? field?.wind?.[1] ?? 0) * .16);
				if (extra.mist) extra.mist.wave(ctx.group, rad * growth * .95, (.32 + .26 * breath) * st.env);
				if (st.env > .02) emitLight(vLight.set(0, .45, 0), (1.4 + 1.3 * breath) * growth * st.env);
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/atelier/ferroCrucible.js
const TAU = Math.PI * 2;
const coreShader = {
	vertex: `
    uniform float uTime,uCoreR,uSpikeGain,uSpikeFreq,uCharge,uErupt;
    varying float vSpike;
    varying vec3 vNormV;
    varying vec3 vViewDir;
    varying vec3 vDir;

    float ferroField(vec3 d,float t,float f,vec2 rotation){
      float c=rotation.x,s=rotation.y;
      vec3 r=vec3(d.x*c-d.z*s,d.y,d.x*s+d.z*c);
      float g1=abs(cos(r.x*f)*cos(r.y*f)*cos(r.z*f));
      vec3 q=vec3(r.x*0.72+r.y*0.69,r.z*0.76-r.x*0.65,r.y*0.71-r.z*0.70);
      float g2=abs(cos(q.x*f+t*1.4)*cos(q.y*f-t*1.1)*cos(q.z*f+0.7));
      float raw=max(g1,g2*0.92);
      return pow(sat((raw-0.12)/0.88),2.15);
    }

    void main(){
      vec3 n=normalize(position);
      vDir=n;
      float f=uSpikeFreq*0.92;
      float angle=uTime*1.15;
      vec2 rotation=vec2(cos(angle),sin(angle));
      float spike=ferroField(n,uTime,f,rotation);
      float amp=uSpikeGain*1.32*uCharge*(1.0-0.58*uErupt);
      // A flat field has no normal perturbation. Preserve the authored
      // finite differences at every nonzero displacement.
      vec3 displacedN=n;
      if(amp!=0.0){
        vec3 t1=normalize(abs(n.y)<0.9?cross(n,vec3(0.0,1.0,0.0)):cross(n,vec3(1.0,0.0,0.0)));
        vec3 t2=cross(n,t1);
        float eps=0.028;
        float s1=ferroField(normalize(n+t1*eps),uTime,f,rotation);
        float s2=ferroField(normalize(n+t2*eps),uTime,f,rotation);
        displacedN-=((s1-spike)*t1+(s2-spike)*t2)*(amp*4.8);
      }
      displacedN=normalize(displacedN);

      vSpike=spike;
      float radius=uCoreR*(1.0-0.22*uErupt)+amp*spike;
      vec3 p=n*radius;
      vec4 mv=modelViewMatrix*vec4(p,1.0);
      vNormV=normalize(normalMatrix*displacedN);
      vViewDir=normalize(-mv.xyz);
      gl_Position=projectionMatrix*mv;
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uTime,uEnv,uIntensity,uLook,uCharge,uErupt;
    varying float vSpike;
    varying vec3 vNormV;
    varying vec3 vViewDir;
    varying vec3 vDir;
    ${PALETTE_COLOR_FRAG}
    void main(){
      vec3 N=normalize(vNormV);
      vec3 V=normalize(vViewDir);
      float ndv=sat(dot(N,V));
      float fres=pow(1.0-ndv,3.4);
      // Studio metallic reflection bands on glossy jet-black ferrofluid thorns
      vec3 R=reflect(-V,N);
      float specKey=pow(sat(dot(R,normalize(vec3(0.45,0.78,0.42)))),18.0)*0.85;
      float skyBand=pow(sat(0.5+0.5*R.y),4.0)*0.22;
      vec3 obsidian=vec3(0.012,0.014,0.022)+vec3(0.24,0.27,0.34)*(skyBand+specKey)+uMid*fres*0.28;

      // Incandescent molten iron strictly inside the narrow deep crevices between thorns
      float crevice=pow(smoothstep(0.14,0.0,vSpike),1.85);
      float vein=pow(sat(1.0-abs(fbm(vDir.xy*5.2+vec2(uTime*0.7,-uTime*0.5))*2.0-1.0)),7.0)*smoothstep(0.35,0.04,vSpike);
      float magmaHeat=sat((crevice*0.95+vein*0.7)*(0.55+0.75*uCharge+0.65*uErupt));
      vec3 magma=rampPalette(sat(0.38+magmaHeat*0.62),uShadow,uMid,uHigh)*uIntensity*(1.15+1.1*magmaHeat);

      vec3 col=mix(obsidian,magma,smoothstep(0.06,0.58,magmaHeat));
      if(isToon(uLook))col=floor(col*4.0+0.25)/4.0;
      gl_FragColor=vec4(col,sat(uEnv));
    }
  `
};
const fluxShader = {
	vertex: `
    varying vec2 vUv;
    void main(){
      vUv=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uTime,uEnv,uIntensity,uLook,uCharge,uErupt;
    varying vec2 vUv;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float pulse=smoothstep(0.35,0.98,0.5+0.5*sin(vUv.x*TAU*3.0-uTime*9.0));
      float fade=(1.0-uErupt*0.85)*uCharge;
      float a=sat(pulse*fade*uEnv*0.72);
      if(a<0.01)discard;
      vec3 col=rampPalette(sat(0.45+0.5*pulse),uShadow,uMid,uHigh);
      gl_FragColor=vec4(col*uIntensity*1.4,a);
    }
  `
};
const anvilShader = {
	vertex: `
    varying vec2 vXZ;
    void main(){
      vXZ=position.xz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uEnv,uIntensity,uLook,uErupt,uSeed;
    varying vec2 vXZ;
    ${PALETTE_COLOR_FRAG}
    void main(){
      if(uErupt<0.01)discard;
      float r=length(vXZ);
      float front=0.25+0.72*sqrt(uErupt);
      float ring=exp(-pow((r-front)*9.5,2.0));
      float slag=fbm(vXZ*5.5+uSeed)*smoothstep(front+0.08,0.18,r)*(1.0-uErupt*0.55);
      float lum=ring*1.45+slag*0.85;
      float a=sat(lum*(1.0-0.6*uErupt)*uEnv);
      if(a<0.01)discard;
      vec3 col=rampPalette(sat(0.3+ring*0.65),uShadow,uMid,uHigh);
      gl_FragColor=vec4(col*uIntensity*1.6,a);
    }
  `
};
const wedgeShader = {
	vertex: `
    varying float vTip;
    void main(){
      vTip=sat(0.5+0.5*position.y);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uEnv,uIntensity,uLook,uErupt;
    varying float vTip;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float cooling=sat(1.15-uErupt*0.75);
      vec3 hot=rampPalette(sat(0.35+vTip*0.65),uShadow,uMid,uHigh)*uIntensity*1.6;
      vec3 darkIron=uShadow*0.22;
      vec3 col=mix(darkIron,hot,sat(vTip*cooling));
      gl_FragColor=vec4(col,sat(uEnv));
    }
  `
};
const sparkShader$1 = {
	vertex: `
    void main(){
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow,uMid,uHigh;
    uniform float uEnv,uIntensity,uLook;
    ${PALETTE_COLOR_FRAG}
    void main(){
      vec3 col=rampPalette(0.86,uShadow,uMid,uHigh);
      gl_FragColor=vec4(col*uIntensity*2.1,sat(uEnv));
    }
  `
};
defineBlock({
	...blockMeta("blk-ferro-crucible"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const coreRadius = params.coreRadius ?? .82;
		const spikeGain = params.spikeGain ?? .72;
		const spikeFreq = params.spikeFreq ?? 6;
		const eruptAt = clamp(params.eruptAt ?? .56, .25, .82);
		const sparkCount = Math.max(16, Math.round((params.sparkCount ?? 72) * ctx.lodFactor));
		const intensity = params.intensity ?? 2;
		const coreY = 1.42;
		const uniforms = {
			...paletteUniforms(ctx),
			uCoreR: { value: coreRadius },
			uSpikeGain: { value: spikeGain },
			uSpikeFreq: { value: spikeFreq },
			uCharge: { value: 0 },
			uErupt: { value: 0 }
		};
		uniforms.uIntensity.value = intensity;
		const detail = ctx.lod === 0 ? 4 : ctx.lod === 1 ? 3 : 2;
		const coreGeo = new T.IcosahedronGeometry(1, detail);
		const coreMat = makeBlockMaterial(ctx, {
			uniforms,
			side: T.FrontSide,
			blending: T.NormalBlending,
			depthWrite: true,
			...coreShader
		});
		const coreMesh = tracker.mesh("ferro-core", coreGeo, coreMat, 5);
		coreMesh.position.y = coreY;
		const fluxGroup = new T.Group();
		fluxGroup.name = "ferro-flux-cage";
		fluxGroup.position.y = coreY;
		tracker.add(fluxGroup);
		const fluxMat = makeBlockMaterial(ctx, {
			uniforms,
			...fluxShader
		});
		const fluxCount = ctx.lod >= 2 ? 2 : 4;
		const torus = new T.TorusGeometry(coreRadius * 1.48, .016, 6, ctx.lod >= 2 ? 28 : 48);
		for (let i = 0; i < fluxCount; i++) {
			const m = tracker.mesh("ferro-flux-" + i, torus, fluxMat, 4, fluxGroup);
			m.rotation.y = i / fluxCount * Math.PI;
			m.rotation.x = .35 * (i % 2 === 0 ? 1 : -1);
		}
		const anvilGeo = new T.RingGeometry(.18, 1, Math.max(20, Math.round(48 * ctx.lodFactor)), 4).rotateX(-Math.PI * .5);
		anvilGeo.translate(0, .025, 0);
		const anvilMat = makeBlockMaterial(ctx, {
			uniforms,
			...anvilShader
		});
		const anvilRing = tracker.mesh("ferro-anvil-scorch", anvilGeo, anvilMat, 3);
		const wedgeCount = Math.max(8, Math.round(22 * ctx.lodFactor));
		const wedgeGeo = createShardBase(ctx, 2.5, 4501);
		const wedgeMat = makeBlockMaterial(ctx, {
			uniforms,
			blending: T.NormalBlending,
			depthWrite: true,
			...wedgeShader
		});
		const wedges = tracker.instances("ferro-slag-wedges", wedgeGeo, wedgeMat, wedgeCount, 5);
		const sparkGeo = new T.OctahedronGeometry(1, 0);
		const sparkMat = makeBlockMaterial(ctx, {
			uniforms,
			...sparkShader$1
		});
		const sparks = tracker.instances("ferro-forge-sparks", sparkGeo, sparkMat, sparkCount, 6);
		const rng = ctx.jumpRng(4502);
		const dummy = new T.Object3D();
		const vDir = new T.Vector3(), vUp = new T.Vector3(0, 1, 0), vLight = new T.Vector3();
		const wedgeData = Array.from({ length: wedgeCount }, (_, i) => {
			const ang = i / wedgeCount * TAU + (rng() - .5) * .22;
			const x = Math.cos(ang), z = Math.sin(ang);
			const rotation = new T.Quaternion().setFromUnitVectors(vUp, vDir.set(x * .65, -.75, z * .65).normalize());
			const landR = coreRadius * (1.35 + 1.85 * rng());
			rng();
			return {
				x,
				z,
				rotation,
				landR,
				size: .065 + .055 * rng()
			};
		});
		const g = 15.5;
		const sparkData = Array.from({ length: sparkCount }, () => {
			const ang = rng() * TAU, x = Math.cos(ang), z = Math.sin(ang);
			const speedR = 2.2 + 4.8 * rng();
			const vy0 = -1.8 - 3.2 * rng();
			const disc = vy0 * vy0 + 2 * g * (coreY - .03);
			const tHit = (vy0 + Math.sqrt(Math.max(0, disc))) / g;
			const bounce = .36 + .26 * rng();
			return {
				vx: x * speedR,
				vz: z * speedR,
				vy0,
				startX: x * coreRadius * .75,
				startZ: z * coreRadius * .75,
				tHit,
				vImpact: Math.abs(vy0 - g * tHit) * bounce,
				size: .018 + .024 * rng(),
				delay: rng() * .09
			};
		});
		let lastErupt, lastEnv;
		const emitLight = createLocalLight(ctx, "#" + new T.Color(ctx.palette[1]).lerp(new T.Color(ctx.palette[2]), .55).getHexString(), Math.max(10, coreRadius * 11));
		function updateDebris(st, erupt) {
			if (lastErupt === erupt && lastEnv === st.env) return;
			lastErupt = erupt;
			lastEnv = st.env;
			wedges.visible = erupt > .005 && st.env > .01;
			const flight = clamp(erupt * 3.4, 0, 1);
			const startR = coreRadius + spikeGain * .85;
			const y = lerp(1.5699999999999998, .09, flight * flight);
			const fadeWedge = 1 - .45 * smoothstep(.65, 1, erupt);
			for (let i = 0; i < wedgeCount; i++) {
				const w = wedgeData[i];
				const r = lerp(startR * .7, w.landR, flight);
				dummy.position.set(w.x * r, y, w.z * r);
				dummy.quaternion.copy(w.rotation);
				const sc = w.size * st.env * fadeWedge;
				dummy.scale.set(sc * .65, sc * 2.1, sc * .65);
				dummy.updateMatrix();
				wedges.setMatrixAt(i, dummy.matrix);
			}
			wedges.instanceMatrix.needsUpdate = true;
			sparks.visible = erupt > .005 && st.env > .01;
			const postDur = Math.max(.2, (1 - eruptAt) * st.dur);
			for (let i = 0; i < sparkCount; i++) {
				const s = sparkData[i];
				const localE = Math.max(0, erupt - s.delay);
				const ts = localE * postDur;
				const { tHit, vImpact } = s;
				let x, y, z, vx = s.vx, vy, vz = s.vz;
				if (ts <= tHit) {
					x = s.startX + vx * ts;
					z = s.startZ + vz * ts;
					y = coreY + s.vy0 * ts - .5 * g * ts * ts;
					vy = s.vy0 - g * ts;
				} else {
					const tb = ts - tHit;
					vx *= .72;
					vz *= .72;
					x = s.startX + s.vx * tHit + vx * tb;
					z = s.startZ + s.vz * tHit + vz * tb;
					const rawY = .03 + vImpact * tb - .5 * g * tb * tb;
					if (rawY >= .03) {
						y = rawY;
						vy = vImpact - g * tb;
					} else {
						y = .03;
						vy = 0;
					}
				}
				vDir.set(vx, vy, vz);
				const spd = vDir.length();
				if (spd > .001) vDir.divideScalar(spd);
				else vDir.set(0, 1, 0);
				dummy.position.set(x, Math.max(.02, y), z);
				dummy.quaternion.setFromUnitVectors(vUp, vDir);
				const fade = (localE > 0 ? 1 : 0) * (1 - smoothstep(.55, 1, localE)) * st.env;
				const sc = Math.max(1e-4, s.size * fade);
				dummy.scale.set(sc * .55, sc * (1.5 + Math.min(5.5, spd * .55)), sc * .55);
				dummy.updateMatrix();
				sparks.setMatrixAt(i, dummy.matrix);
			}
			sparks.instanceMatrix.needsUpdate = true;
		}
		return {
			update(t, extra = {}) {
				const st = timeState(t, ctx, params, "once");
				const p = st.p;
				const charge = smoothstep(.02, eruptAt, p);
				const erupt = p < eruptAt ? 0 : clamp((p - eruptAt) / Math.max(.08, 1 - eruptAt), 0, 1);
				const blastFlash = gaussianPulse(p - eruptAt, .045);
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = p;
				uniforms.uEnv.value = st.env;
				uniforms.uCoreR.value = coreRadius;
				uniforms.uSpikeGain.value = spikeGain;
				uniforms.uSpikeFreq.value = spikeFreq;
				uniforms.uCharge.value = charge;
				uniforms.uErupt.value = erupt;
				uniforms.uIntensity.value = intensity;
				const vibration = charge * (1 - erupt) * .028;
				coreMesh.position.set(Math.sin(st.t * 37) * vibration, coreY + .08 * Math.sin(st.t * 2.6), Math.cos(st.t * 41) * vibration);
				coreMesh.rotation.y = st.t * .55;
				fluxGroup.position.copy(coreMesh.position);
				fluxGroup.rotation.y = -st.t * 1.9;
				const ringScale = coreRadius * 3.6;
				anvilRing.visible = erupt > .01 && st.env > .01;
				anvilRing.scale.set(ringScale, 1, ringScale);
				updateDebris(st, erupt);
				if (extra.mist) {
					const waveR = erupt > 0 ? coreRadius * (1.2 + 2.6 * Math.sqrt(erupt)) : coreRadius * 1.25;
					extra.mist.wave(ctx.group, waveR, (.35 + .65 * Math.max(charge * .5, blastFlash)) * st.env);
				}
				if (st.env > .02) emitLight(vLight.set(0, erupt > .2 ? .65 : coreY, 0), (2.2 + 2.8 * charge + 9.5 * blastFlash) * st.env);
				if (blastFlash > .08 && ctx.emitPost) ctx.emitPost({
					whiteout: blastFlash * .15,
					bloomSpike: blastFlash * 1.35,
					exposureBoost: 1 + blastFlash * .24
				});
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/contactPlane.js
function planeRotation(T, yaw, pitch) {
	return new T.Quaternion().setFromEuler(new T.Euler(-pitch * DEG, yaw * DEG, 0, "YXZ"));
}
function contactPattern({ count, spread, impactAt, lastImpactAt }) {
	const n = clamp(Math.round(count), 1, 16);
	return Array.from({ length: n }, (_, i) => {
		const angle = (i - 1) * Math.PI * 2 / 6 + (i > 6 ? Math.PI / 6 : 0);
		const distance = i === 0 ? 0 : spread * (i > 6 ? 1 : .76);
		const at = impactAt + Math.max(0, lastImpactAt - impactAt) * i / Math.max(1, n - 1);
		return {
			x: Math.cos(angle) * distance,
			y: Math.sin(angle) * distance,
			at
		};
	});
}
//#endregion
//#region src/blocks/barriers/hexBarrier.js
const HEX_GLSL = `
  float hexDist(vec2 p){
    p = abs(p);
    return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
  }
  vec3 hexCell(vec2 uv){
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = r * 0.5;
    vec2 a = mod(uv, r) - h;
    vec2 b = mod(uv - h, r) - h;
    vec2 gv = dot(a, a) < dot(b, b) ? a : b;
    float d = 0.5 - hexDist(gv);
    vec2 id = uv - gv;
    return vec3(d, id);
  }
`;
function makePanels(ctx, params) {
	const T = ctx.T;
	const count = params.shape === "single" ? 1 : 13;
	const cell = params.radius * (count === 1 ? 1 : .25);
	const path = new T.Shape();
	for (let i = 0; i < 6; i++) {
		const ang = Math.PI / 6 + i * Math.PI / 3;
		const x = .953 * Math.cos(ang), y = .953 * Math.sin(ang);
		if (i === 0) path.moveTo(x, y);
		else path.lineTo(x, y);
	}
	path.closePath();
	const tile = new T.ExtrudeGeometry(path, {
		depth: .02,
		bevelThickness: .015,
		bevelSize: .025,
		bevelSegments: 1
	});
	tile.translate(0, 0, -.01);
	const centres = new Float32Array(count * 2);
	for (let i = 1; i < count; i++) {
		const angle = (i - 1) * Math.PI / 3 + (i > 6 ? Math.PI / 6 : 0);
		const radius = cell * (i > 6 ? 3 : Math.sqrt(3));
		centres[i * 2] = Math.cos(angle) * radius;
		centres[i * 2 + 1] = Math.sin(angle) * radius;
	}
	const geo = ctx.geo.instancedFromOwned(tile, count, {
		aCentre: [centres, 2],
		aContact: [
			new Float32Array(count * 3),
			3,
			true
		]
	});
	const hits = contactPattern(params);
	const paths = Array.from({ length: count }, (_, i) => hits.map((hit) => {
		const x = (hit.x - centres[i * 2]) / cell, y = (hit.y - centres[i * 2 + 1]) / cell;
		const distance = Math.hypot(x, y);
		return {
			x,
			y,
			at: hit.at,
			delay: Math.max(0, distance - .98) * .018,
			loss: 1.6 * Math.max(0, distance - .7)
		};
	}));
	const contact = geo.attributes.aContact;
	let lastPhase;
	function update(p) {
		if (p === lastPhase) return;
		lastPhase = p;
		let dirty = false;
		for (let i = 0; i < count; i++) {
			let pulse = 0, x = 0, y = 0;
			for (const path of paths[i]) {
				const age = p - path.at - path.delay;
				if (age < 0) continue;
				const weight = Math.exp(-18 * age - path.loss);
				if (weight > pulse) {
					pulse = weight;
					x = path.x;
					y = path.y;
				}
			}
			const j = i * 3, buffer = contact.array;
			if (buffer[j] === Math.fround(x) && buffer[j + 1] === Math.fround(y) && buffer[j + 2] === Math.fround(pulse)) continue;
			contact.setXYZ(i, x, y, pulse);
			dirty = true;
		}
		if (dirty) contact.needsUpdate = true;
	}
	return {
		geo,
		cell,
		update
	};
}
const PANEL_LIGHT = `
    vec2 p = vLocal.xy;
    float r = length(p-vContact.xy);
    float hexR = hexDist(p);
    float rimLine = smoothstep(0.793, 0.84, hexR);
    float innerRim = smoothstep(0.73, 0.76, hexR) * (1.0 - smoothstep(0.76, 0.79, hexR)) * 0.45;
    float crackGrow = smoothstep(uImpactAt, max(uImpactAt + 0.02, uBreachAt), uPhase);
    float ang = atan(p.y, p.x);
    float ray1 = exp(-abs(sin(ang * 5.0 + 0.25 * sin(r * 16.0))) * (18.0 + 26.0 * r));
    float ray2 = exp(-abs(sin(ang * 8.0 + 1.1 - 0.3 * cos(r * 22.0))) * (24.0 + 30.0 * r));
    float webRing1 = exp(-pow((hexR - 0.26) * 42.0, 2.0)) * step(0.35, crackGrow);
    float webRing2 = exp(-pow((hexR - 0.52) * 38.0, 2.0)) * step(0.6, crackGrow);
    float cracks = (ray1 + 0.75 * ray2 + 0.65 * (webRing1 + webRing2)) * (1.0-smoothstep(0.,max(0.001,crackGrow),r)) * uStress * uSingle;
    float centerHit = (exp(-r*r*14.) + 0.15) * vContact.z;
    float breachFade = uBreach > 0.5 ? 1.0 - smoothstep(uBreachAt - 0.02, uBreachAt + 0.08, uPhase) : 1.0;
    vec3 baseCol = rampPalette(sat(0.45 + rimLine * 0.4 + cracks * 0.4), uShadow, uMid, uHigh);
    vec3 col = baseCol * clamp(uIntensity, 0.5, 1.45) + vec3(1.0, 0.96, 0.86) * (centerHit * 1.4 + cracks * 0.85 + rimLine * 0.55);
    float sheen = pow(1.0-sat(abs(dot(vNorm,vView))),2.0);
    float alpha = sat((0.068 + 0.12*sheen + rimLine * 0.63 + innerRim*0.48 + cracks * 0.85 + centerHit * 0.95 + vContact.z*0.24) * breachFade * uEnv);
    if(alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
`;
const SHELL_LIGHT = `
    float fres = pow(1.0 - abs(dot(normalize(vNorm), normalize(vView))), 2.1);
    vec3 hc = hexCell(vUv * vec2(uHex * 2.0, uHex));
    float hexLine = 1.0 - smoothstep(0.010, 0.042, hc.x);
    float innerBevel = exp(-pow((hc.x - 0.06) * 30.0, 2.0)) * 0.35;
    float facetSeed = hash(hc.yz + uSeed);
    float shimmer = pow(0.5 + 0.5 * sin(uTime * 3.8 + facetSeed * 18.0 + fres * 4.0), 3.0) * 0.24;
    float impactDist = length(vLocal - vec3(0.0, 0.55, 0.78));
    float wave = exp(-pow((impactDist - fract(uTime * 1.4) * 1.8) * 7.5, 2.0)) * uStress;
    float crackNoise = fbm(vUv * 14.0 + uSeed);
    float crackEdge = smoothstep(0.66 - 0.28 * uStress, 0.72 - 0.28 * uStress, crackNoise) * uStress;
    float crackCore = smoothstep(0.72 - 0.28 * uStress, 0.76 - 0.28 * uStress, crackNoise) * uStress;
    float breachFade = uBreach > 0.5 ? 1.0 - smoothstep(uBreachAt, uBreachAt + 0.24, uPhase) : 1.0;
    float lattice = hexLine * 0.88 + innerBevel * 0.28;
    // Crisp translucent anime hex panels so the caster behind remains clearly legible!
    float shell = 0.03 + 0.22 * fres + lattice * 0.78 + shimmer * 0.12 + 0.28 * wave + 0.45 * crackEdge;
    vec3 col = rampPalette(sat(fres * 0.38 + lattice * 0.52 + wave * 0.35 + crackEdge * 0.38), uShadow, uMid, uHigh);
    col += vec3(1.0, 0.97, 0.90) * (hexLine * 0.24 + crackCore * 0.32);
    gl_FragColor = vec4(col * clamp(uIntensity, 0.4, 1.45), sat(shell * breachFade * uEnv));
`;
const surfaceShader = (panels) => ({
	vertex: `
    uniform float uTime, uPhase, uRadius, uStress, uBreach, uBreachAt, uCell;
    ${panels ? "attribute vec2 aCentre; attribute vec3 aContact;" : ""}
    varying vec2 vUv;
    varying vec3 vNorm, vView, vLocal;
    ${panels ? "varying vec3 vContact;" : ""}
    void main(){
      vUv = uv;
      vLocal = position;
      float raise = smoothstep(0.0, 0.10, uPhase);
      vec3 p;
      ${panels ? `
        vContact = aContact;
        p = position * uCell * (0.6 + 0.4*raise);
        p.xy += aCentre;
        p.z -= uCell * 0.065 * uStress * aContact.z;
      ` : `
        float postBreach = uBreach > 0.5 ? smoothstep(uBreachAt, uBreachAt + 0.22, uPhase) : 0.0;
        float ripple = sin(length(position - vec3(0.0, 0.6, 0.7)) * 12.0 - uTime * 16.0) * 0.04 * uStress;
        p = position * uRadius * (0.85 + 0.15 * raise + ripple);
        p += normal * (postBreach * 0.9 * (0.4 + hash(uv * 17.0)));
        p.y *= raise;
      `}
      vNorm = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vView = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `,
	fragment: `
    uniform vec3 uShadow, uMid, uHigh;
    uniform float uTime, uPhase, uEnv, uIntensity, uLook, uStress, uBreach, uBreachAt, uHex, uSeed, uSingle, uImpactAt;
    varying vec2 vUv;
    varying vec3 vNorm, vView, vLocal;
    ${panels ? "varying vec3 vContact;" : ""}
    ${HEX_GLSL}
    ${PALETTE_COLOR_FRAG}
    void main(){
      ${panels ? PANEL_LIGHT : SHELL_LIGHT}
    }
  `
});
const shardShader = {
	vertex: `
    uniform float uTime, uPhase, uRadius, uBreachAt, uSingle, uCell;
    attribute vec4 aSeed;
    varying vec2 vUv;
    varying float vAlpha;
    ${BILLBOARD_VERT_PREFIX}
    void main(){
      vUv = uv;
      float dt = max(0.0, uPhase - uBreachAt);
      vAlpha = step(uBreachAt, uPhase) * (1.0 - smoothstep(0.0, uSingle > 0.5 ? 0.52 : 0.45, dt));
      float ang = aSeed.x * 6.283185;
      float rad0 = (0.12 + 0.72 * sqrt(aSeed.y)) * uRadius;
      vec3 pos;
      if(uCell > 0.0){
        vec2 dir = vec2(cos(ang), sin(ang));
        pos = vec3(dir * (rad0 + dt * (2.6 + 3.8 * aSeed.z)), dt * (3.2 + 4.8 * aSeed.w) - 0.8 * dt * dt);
      }else{
        pos = vec3(cos(ang) * (rad0 + dt * 2.2), (0.3 + 1.1 * aSeed.z) * uRadius - dt * dt * 3.4, sin(ang) * (rad0 + dt * 2.2));
      }
      float spin = aSeed.w * 6.28 + dt * (12.0 + 14.0 * aSeed.x);
      float cs = cos(spin), sn = sin(spin);
      vec2 shape = position.xy * vec2(0.18 + 0.57 * aSeed.x, 0.6 + aSeed.w);
      vec2 rotP = vec2(shape.x * cs - shape.y * sn, shape.x * sn + shape.y * cs);
      float sz = 0.085 * (0.55 + 0.85 * aSeed.z) * max(0.5, uRadius * 0.65);
      gl_Position = projectionMatrix * billboardMV(pos, rotP * sz);
    }
  `,
	fragment: `
    uniform vec3 uMid, uHigh;
    uniform float uEnv, uIntensity;
    varying vec2 vUv;
    varying float vAlpha;
    void main(){
      if(vAlpha < 0.01) discard;
      vec2 p = (vUv - 0.5) * 2.0;
      float tri = max(abs(p.x) * 0.866 + p.y * 0.5, -p.y);
      if(tri > 0.58) discard;
      float edge = smoothstep(0.36, 0.56, tri);
      vec3 col = mix(uMid, uHigh, 0.55 + 0.45 * edge) * clamp(uIntensity, 0.6, 1.55) + vec3(0.35) * edge;
      gl_FragColor = vec4(col, sat((0.32 + 0.51 * edge) * vAlpha * uEnv));
    }
  `
};
const ringShader = {
	vertex: `
    uniform float uPhase, uRadius;
    varying vec2 vUv;
    void main(){
      vUv = uv;
      float r = uRadius * 1.12 * smoothstep(0.0, 0.15, uPhase);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * r, 0.04, position.z * r, 1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow, uMid, uHigh;
    uniform float uPhase, uEnv, uIntensity, uLook, uBreach, uBreachAt;
    varying vec2 vUv;
    ${PALETTE_COLOR_FRAG}
    void main(){
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      float ring = exp(-pow((r - 0.88) * 16.0, 2.0));
      float breachFade = uBreach > 0.5 ? 1.0 - smoothstep(uBreachAt, uBreachAt + 0.22, uPhase) : 1.0;
      vec3 col = rampPalette(ring, uShadow, uMid, uHigh);
      gl_FragColor = vec4(col * uIntensity, sat(ring * breachFade * uEnv));
    }
  `
};
defineBlock({
	...blockMeta("blk-hex-barrier"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const segX = Math.max(12, Math.round(32 * ctx.lodFactor));
		const segY = Math.max(6, Math.round(16 * ctx.lodFactor));
		const shape = params.shape || "dome";
		const isSingle = shape === "single";
		const panels = isSingle || shape === "wall" ? makePanels(ctx, params) : null;
		let geo;
		if (panels) geo = panels.geo;
		else if (shape === "prism") geo = new T.CylinderGeometry(1, 1, 1.55, 6, 4, false).translate(0, .775, 0);
		else geo = new T.SphereGeometry(1, segX, segY, 0, Math.PI * 2, 0, Math.PI * .58);
		const uniforms = {
			...paletteUniforms(ctx),
			uRadius: { value: params.radius },
			uStress: { value: params.stress },
			uBreach: { value: params.breach ? 1 : 0 },
			uBreachAt: { value: params.breachAt },
			uHex: { value: params.hexScale },
			uCell: { value: panels?.cell ?? 0 },
			uImpactAt: { value: params.impactAt },
			uSingle: { value: isSingle ? 1 : 0 }
		};
		uniforms.uIntensity.value = params.intensity;
		const holder = new T.Group();
		holder.quaternion.copy(planeRotation(T, params.yaw, params.pitch));
		tracker.add(holder);
		const mat = makeBlockMaterial(ctx, {
			uniforms,
			...surfaceShader(panels)
		});
		const barrierMesh = tracker.mesh("hex-barrier", geo, mat, 4, holder);
		if (shape === "prism") barrierMesh.rotation.z = .06;
		if (params.breach) {
			const shardCount = Math.max(16, Math.round((isSingle ? 42 : 64) * ctx.lodFactor));
			const sSeeds = ctx.geo.seededArray(shardCount, 4, ctx.jumpRng(307));
			const shardGeo = ctx.geo.instancedPlane({
				count: shardCount,
				attributes: { aSeed: [sSeeds, 4] }
			});
			const shardMat = makeBlockMaterial(ctx, {
				uniforms,
				...shardShader
			});
			tracker.mesh("hex-breach-shards", shardGeo, shardMat, 6, holder);
		}
		if (!panels) {
			const ringGeo = new T.PlaneGeometry(2, 2).rotateX(-Math.PI * .5);
			const ringMat = makeBlockMaterial(ctx, {
				uniforms,
				...ringShader
			});
			tracker.mesh("hex-barrier-ring", ringGeo, ringMat, 3, holder);
		}
		return {
			update(t, extra = {}) {
				const st = timeState(t, ctx, params, "once");
				panels?.update(st.p);
				if (extra.mist) {
					const raise = smoothstep(0, .1, st.p) * (1 - smoothstep(.86, 1, st.p));
					const breach = params.breach ? smoothstep(params.breachAt, params.breachAt + .08, st.p) : 0;
					extra.mist.shield(holder, params.radius, !!panels, raise * (1 - breach));
				}
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/barriers/runicRing.js
const sigilShader = {
	vertex: `
    uniform float uTime, uRadius, uSpin;
    uniform vec4 uRing;
    varying vec2 vUv;
    void main(){
      vUv = uv;
      float a = uTime * uSpin * uRing.x;
      float c = cos(a), s = sin(a);
      float r = uRadius * uRing.y;
      vec2 xz = vec2(position.x * c - position.z * s, position.x * s + position.z * c) * r;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(xz.x, uRing.z, xz.y, 1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow, uMid, uHigh;
    uniform float uTime, uEnv, uIntensity, uLook, uGlyphs;
    uniform vec4 uRing;
    varying vec2 vUv;
    ${PALETTE_COLOR_FRAG}
    void main(){
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if(r > 1.0) discard;
      float a = atan(p.y, p.x);
      float outerBorder = exp(-pow((r - 0.95) * 32.0, 2.0)) + exp(-pow((r - 0.90) * 34.0, 2.0)) * 0.9;
      float outerRing = outerBorder + exp(-pow((r - 0.79) * 26.0, 2.0)) * 0.85;
      float innerRing = exp(-pow((r - 0.58) * 26.0, 2.0)) + exp(-pow((r - 0.44) * 28.0, 2.0)) * 0.75 + exp(-pow((r - 0.30) * 28.0, 2.0)) * 0.65;
      float fineTicks = smoothstep(0.55, 0.95, cos(a * uGlyphs * 4.0)) * smoothstep(0.89, 0.91, r) * (1.0 - smoothstep(0.94, 0.96, r));
      float ticks = smoothstep(0.45, 0.92, cos(a * uGlyphs * 2.0)) * smoothstep(0.79, 0.83, r) * (1.0 - smoothstep(0.87, 0.90, r));
      float glyphBand = smoothstep(0.15, 0.85, sin(a * uGlyphs) * cos(r * 46.0)) * smoothstep(0.60, 0.65, r) * (1.0 - smoothstep(0.75, 0.79, r));
      float calligraphy = smoothstep(0.35, 0.9, sin(a * uGlyphs * 1.5 + sin(r * 30.0))) * smoothstep(0.45, 0.49, r) * (1.0 - smoothstep(0.55, 0.58, r));
      float polyR = 0.56 / max(0.35, cos(mod(a, 6.2831853 / uRing.w) - 3.14159265 / uRing.w));
      float poly = exp(-abs(r - polyR * 0.82) * 34.0) * step(r, 0.60);
      float glow = exp(-pow((r - 0.86) * 8.0, 2.0)) * 0.07;
      float alpha = sat((outerRing * 0.82 + innerRing * 0.72 + fineTicks * 0.82 + ticks * 0.78 + glyphBand * 0.68 + calligraphy * 0.68 + poly * 0.82 + glow) * uEnv);
      vec3 col = rampPalette(sat(outerRing * 0.62 + glyphBand * 0.4 + calligraphy * 0.48 + poly * 0.5), uShadow, uMid, uHigh);
      gl_FragColor = vec4(col * uIntensity, alpha);
    }
  `
};
function bindRingDraw(material, dimensions) {
	bindDrawUniforms(material, { uRing: { value: dimensions } });
}
defineBlock({
	...blockMeta("blk-runic-ring"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const count = Math.max(1, Math.min(6, params.stackCount | 0));
		const uniforms = {
			...paletteUniforms(ctx),
			uRadius: { value: params.radius },
			uGlyphs: { value: params.glyphDensity },
			uSpin: { value: params.spinSpeed }
		};
		uniforms.uIntensity.value = params.intensity;
		const holder = new T.Group();
		holder.rotation.set((params.tiltX ?? 0) * DEG, (params.tiltY ?? 0) * DEG, (params.tiltZ ?? 0) * DEG, "YXZ");
		tracker.add(holder);
		const quadGeo = new T.PlaneGeometry(2, 2).rotateX(-Math.PI * .5);
		for (let i = 0; i < count; i++) {
			const speedMult = (i % 2 === 0 ? 1 : -1) * (1 + .28 * i);
			const radScale = 1 - i * .14;
			const yOff = .05 + i * params.stackSpacing;
			const starN = Math.max(4, Math.min(8, 4 + i));
			const mat = makeBlockMaterial(ctx, {
				uniforms,
				...sigilShader
			});
			bindRingDraw(mat, new T.Vector4(+speedMult.toFixed(3), +radScale.toFixed(3), +yOff.toFixed(3), starN));
			tracker.mesh("runic-ring-" + i, quadGeo, mat, 3 + i, holder);
		}
		return {
			update(t) {
				const st = timeState(t, ctx, params, "loop");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/barriers/waterBarrier.js
const domeShader = {
	vertex: `
    uniform float uTime, uRadius, uFlow;
    varying vec2 vUv;
    varying vec3 vNorm, vView;
    void main(){
      vUv = uv;
      float wave = sin(uv.x * 18.0 + uTime * uFlow * 2.5) * cos(uv.y * 12.0 - uTime * uFlow * 2.0) * 0.04;
      vec3 p = position * uRadius * (1.0 + wave);
      vNorm = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vView = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `,
	fragment: `
    uniform vec3 uShadow, uMid, uHigh;
    uniform float uTime, uEnv, uIntensity, uLook, uFlow, uCaustic, uSeed;
    varying vec2 vUv;
    varying vec3 vNorm, vView;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float fres = pow(1.0 - abs(dot(normalize(vNorm), normalize(vView))), 2.2);
      float c1 = fbm(vUv * vec2(uCaustic * 2.0, uCaustic) + vec2(uTime * uFlow * 0.45, -uTime * uFlow * 0.3));
      float c2 = fbm(vUv * vec2(uCaustic * 2.2, uCaustic * 1.1) - vec2(uTime * uFlow * 0.35, uTime * uFlow * 0.5) + uSeed);
      float caustic = pow(sat(1.0 - abs(c1 - c2) * 3.8), 2.5);
      float runeBand = exp(-pow((vUv.y - 0.35) * 18.0, 2.0)) * (0.4 + 0.6 * sin(vUv.x * 48.0 - uTime * 3.5));
      float alpha = sat((0.18 + 0.72 * fres + 0.65 * caustic + 0.5 * runeBand) * uEnv);
      vec3 col = rampPalette(sat(fres * 0.5 + caustic * 0.7), uShadow, uMid, uHigh);
      gl_FragColor = vec4(col * uIntensity, alpha);
    }
  `
};
const dropShader = {
	vertex: `
    uniform float uTime, uRadius, uFlow;
    attribute vec4 aSeed;
    varying vec2 vUv;
    varying float vSheen;
    ${BILLBOARD_VERT_PREFIX}
    void main(){
      vUv = uv;
      float a = aSeed.x * 6.2831853 + uTime * uFlow * (0.6 + 0.6 * aSeed.y);
      float el = 0.15 + 0.95 * aSeed.z;
      float r = uRadius * (1.03 + 0.12 * sin(uTime * 3.0 + aSeed.w * 6.28));
      vec3 p = vec3(cos(a) * cos(el) * r, sin(el) * r, sin(a) * cos(el) * r);
      vSheen = 0.5 + 0.5 * sin(uTime * 5.0 + aSeed.w * 12.0);
      float sz = 0.05 + 0.06 * aSeed.w;
      gl_Position = projectionMatrix * billboardMV(p, position.xy * sz);
    }
  `,
	fragment: `
    uniform vec3 uShadow, uMid, uHigh;
    uniform float uEnv, uIntensity, uLook;
    varying vec2 vUv;
    varying float vSheen;
    ${PALETTE_COLOR_FRAG}
    void main(){
      vec2 d = (vUv - 0.5) * 2.0;
      float m = exp(-dot(d, d) * 4.0);
      vec3 col = rampPalette(0.55 + 0.45 * vSheen, uShadow, uMid, uHigh);
      gl_FragColor = vec4(col * uIntensity, sat(m * (0.5 + 0.5 * vSheen) * uEnv));
    }
  `
};
defineBlock({
	...blockMeta("blk-water-barrier"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const segX = Math.max(14, Math.round(32 * ctx.lodFactor));
		const segY = Math.max(8, Math.round(18 * ctx.lodFactor));
		const domeGeo = new T.SphereGeometry(1, segX, segY, 0, Math.PI * 2, 0, Math.PI * .58);
		const uniforms = {
			...paletteUniforms(ctx),
			uRadius: { value: params.radius },
			uFlow: { value: params.flowSpeed },
			uCaustic: { value: params.causticScale }
		};
		uniforms.uIntensity.value = params.intensity;
		const domeMat = makeBlockMaterial(ctx, {
			uniforms,
			...domeShader
		});
		tracker.mesh("water-barrier-dome", domeGeo, domeMat, 4);
		const dropCount = Math.max(4, Math.round(params.dropletCount * ctx.lodFactor));
		const seeds = ctx.geo.seededArray(dropCount, 4, ctx.jumpRng(121));
		const dropGeo = ctx.geo.instancedPlane({
			count: dropCount,
			attributes: { aSeed: [seeds, 4] }
		});
		const dropMat = makeBlockMaterial(ctx, {
			uniforms,
			...dropShader
		});
		tracker.mesh("water-barrier-droplets", dropGeo, dropMat, 5);
		return {
			update(t) {
				const st = timeState(t, ctx, params, "loop");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/barriers/portalGate.js
const discShader = {
	vertex: `
    uniform float uRadius, uAperture;
    varying vec2 vUv;
    void main(){
      vUv = uv;
      float r = uRadius * uAperture;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * r, 1.6 + position.y * r, 0.0, 1.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow, uMid, uHigh;
    uniform float uTime, uEnv, uIntensity, uLook, uSwirl, uSeed;
    varying vec2 vUv;
    ${PALETTE_COLOR_FRAG}
    void main(){
      vec2 p = (vUv - 0.5) * 2.0;
      float r = length(p);
      if(r > 1.0) discard;
      float a = atan(p.y, p.x);
      float swirlA = a + 3.8 / max(0.18, r + 0.12) - uTime * uSwirl * 2.4;
      float n = fbm(vec2(cos(swirlA) * r * 2.5, sin(swirlA) * r * 2.5) + uSeed);
      float rim = exp(-pow((r - 0.84) * 7.0, 2.0));
      float spiral = smoothstep(0.2, 0.9, sin(swirlA * 3.0) * 0.5 + 0.5) * smoothstep(0.18, 0.85, r);
      float voidCore = smoothstep(0.12, 0.52, r);
      vec3 col = mix(vec3(0.01, 0.005, 0.025), rampPalette(sat(rim + spiral * 0.55 + n * 0.2), uShadow, uMid, uHigh) * uIntensity, sat(voidCore * (0.45 + 0.75 * spiral) + rim));
      float alpha = sat((1.0 - smoothstep(0.88, 1.0, r)) * (0.85 * (1.0 - voidCore * 0.25) + rim)) * uEnv;
      gl_FragColor = vec4(col, alpha);
    }
  `
};
const torusShader = {
	vertex: `
    varying vec2 vUv;
    varying vec3 vNorm, vView;
    void main(){
      vUv = uv;
      vNorm = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vView = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `,
	fragment: `
    uniform vec3 uShadow, uMid, uHigh;
    uniform float uTime, uEnv, uIntensity, uLook, uSwirl;
    varying vec2 vUv;
    varying vec3 vNorm, vView;
    ${PALETTE_COLOR_FRAG}
    void main(){
      float fres = pow(1.0 - abs(dot(normalize(vNorm), normalize(vView))), 1.8);
      float rune = smoothstep(0.25, 0.85, sin(vUv.x * 62.83185 - uTime * uSwirl * 2.0) * cos(vUv.y * 12.566));
      vec3 col = rampPalette(sat(fres * 0.5 + rune * 0.6), uShadow, uMid, uHigh);
      gl_FragColor = vec4(col * uIntensity, sat((0.35 + 0.65 * fres + 0.7 * rune) * uEnv));
    }
  `
};
const sparkShader = {
	vertex: `
    uniform float uTime, uRadius, uSwirl;
    attribute vec4 aSeed;
    varying vec2 vUv;
    varying float vFade;
    ${BILLBOARD_VERT_PREFIX}
    void main(){
      vUv = uv;
      float a = aSeed.x * 6.2831853 + uTime * uSwirl * (0.8 + 0.7 * aSeed.y);
      float r = uRadius * (0.88 + 0.24 * aSeed.z);
      vec3 p = vec3(cos(a) * r, 1.6 + sin(a) * r, (aSeed.w - 0.5) * 0.35);
      vec3 tanDir = vec3(-sin(a), cos(a), 0.0);
      vFade = 0.55 + 0.45 * sin(uTime * 4.0 + aSeed.x * 12.0);
      float sz = 0.05 + 0.05 * aSeed.y;
      gl_Position = projectionMatrix * streakMV(p, tanDir, position.xy, sz * 0.6, sz * 3.0);
    }
  `,
	fragment: `
    uniform vec3 uShadow, uMid, uHigh;
    uniform float uEnv, uIntensity, uLook;
    varying vec2 vUv;
    varying float vFade;
    ${PALETTE_COLOR_FRAG}
    void main(){
      vec2 d = (vUv - 0.5) * 2.0;
      float m = exp(-dot(d, d) * 3.6);
      vec3 col = rampPalette(vFade, uShadow, uMid, uHigh);
      gl_FragColor = vec4(col * uIntensity, sat(m * vFade * uEnv));
    }
  `
};
defineBlock({
	...blockMeta("blk-portal-gate"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const uniforms = {
			...paletteUniforms(ctx),
			uRadius: { value: params.radius },
			uSwirl: { value: params.swirlSpeed },
			uAperture: { value: params.aperture }
		};
		uniforms.uIntensity.value = params.intensity;
		const discGeo = new T.PlaneGeometry(2, 2);
		const discMat = makeBlockMaterial(ctx, {
			uniforms,
			blending: T.NormalBlending,
			...discShader
		});
		tracker.mesh("portal-disc", discGeo, discMat, 3);
		const tSegs = Math.max(16, Math.round(48 * ctx.lodFactor));
		const rSegs = Math.max(8, Math.round(14 * ctx.lodFactor));
		const torusGeo = new T.TorusGeometry(params.radius, params.ringThickness, rSegs, tSegs).translate(0, 1.6, 0);
		const torusMat = makeBlockMaterial(ctx, {
			uniforms,
			...torusShader
		});
		tracker.mesh("portal-torus", torusGeo, torusMat, 4);
		const spCount = Math.max(6, Math.round(32 * ctx.lodFactor));
		const seeds = ctx.geo.seededArray(spCount, 4, ctx.jumpRng(141));
		const spGeo = ctx.geo.instancedPlane({
			count: spCount,
			attributes: { aSeed: [seeds, 4] }
		});
		const spMat = makeBlockMaterial(ctx, {
			uniforms,
			...sparkShader
		});
		tracker.mesh("portal-sparks", spGeo, spMat, 5);
		return {
			update(t) {
				const st = timeState(t, ctx, params, "loop");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/elements/sparkBurst.js
defineBlock({
	...blockMeta("blk-spark-burst"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const count = Math.max(8, Math.round(params.count * ctx.lodFactor));
		const seeds = ctx.geo.seededArray(count, 4, ctx.jumpRng(151));
		const geo = ctx.geo.instancedPlane({
			count,
			attributes: { aSeed: [seeds, 4] }
		});
		const uniforms = {
			...paletteUniforms(ctx),
			uSpeed: { value: params.speed },
			uSpread: { value: params.spread },
			uGravity: { value: params.gravity },
			uDrag: { value: params.drag },
			uSize: { value: params.sparkSize },
			uWind: { value: new T.Vector2() }
		};
		uniforms.uIntensity.value = params.intensity;
		const mat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uTime, uPhase, uSpeed, uSpread, uGravity, uDrag, uSize;
        uniform vec2 uWind;
        attribute vec4 aSeed;
        varying vec2 vUv;
        varying float vHeat;
        ${BILLBOARD_VERT_PREFIX}
        void main(){
          vUv = uv;
          float az = aSeed.x * 6.2831853;
          float polar = aSeed.y * uSpread;
          vec3 dir = vec3(sin(polar) * cos(az), cos(polar) * 0.85 + 0.25, sin(polar) * sin(az));
          dir = normalize(dir);
          float spd = uSpeed * (0.45 + 0.8 * aSeed.z);
          float age = uTime;
          float teff = uDrag > 0.01 ? (1.0 - exp(-uDrag * age)) / uDrag : age;
          vec3 vel = dir * spd * exp(-uDrag * age) + vec3(uWind.x, -uGravity * teff, uWind.y);
          vec3 p = vec3(0.0, 1.2, 0.0) + dir * spd * teff + vec3(0.5 * uWind.x * teff * teff, -0.5 * uGravity * teff * teff, 0.5 * uWind.y * teff * teff);
          if(p.y < 0.03){
            p.y = 0.03 + abs(0.03 - p.y) * 0.35;
            vel.y = abs(vel.y) * 0.4;
          }
          vHeat = (1.0 - smoothstep(0.25, 0.96, uPhase + aSeed.w * 0.2)) * smoothstep(0.0, 0.04, uPhase);
          float sz = uSize * (0.55 + 0.7 * aSeed.w);
          gl_Position = projectionMatrix * streakMV(p, vel, position.xy, sz * 0.22, sz * (0.8 + 0.18 * length(vel)));
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uIntensity, uLook;
        varying vec2 vUv;
        varying float vHeat;
        ${PALETTE_COLOR_FRAG}
        void main(){
          vec2 d = (vUv - 0.5) * 2.0;
          float m = exp(-dot(d, d) * 3.8);
          vec3 col = rampPalette(vHeat, uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat(m * vHeat));
        }
      `
		});
		tracker.mesh("spark-burst", geo, mat, 6);
		const sample = fieldProbe(ctx, 1.2);
		return {
			update(t, extra = {}) {
				const st = timeState(t, ctx, params, "once");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
				const f = sample();
				uniforms.uWind.value.set((f.wind?.[0] ?? 0) + (extra.wx ?? 0), (f.wind?.[1] ?? 0) + (extra.wz ?? 0));
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/elements/emberStream.js
defineBlock({
	...blockMeta("blk-ember-stream"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const count = Math.max(8, Math.round(params.count * ctx.lodFactor));
		const seeds = ctx.geo.seededArray(count, 4, ctx.jumpRng(161));
		const geo = ctx.geo.instancedPlane({
			count,
			attributes: { aSeed: [seeds, 4] }
		});
		const uniforms = {
			...paletteUniforms(ctx),
			uRise: { value: params.riseSpeed },
			uRadius: { value: params.radius },
			uHeight: { value: params.height },
			uSwirl: { value: params.swirl },
			uSize: { value: params.emberSize },
			uWind: { value: new T.Vector2() }
		};
		uniforms.uIntensity.value = params.intensity;
		const mat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uTime, uRise, uRadius, uHeight, uSwirl, uSize;
        uniform vec2 uWind;
        attribute vec4 aSeed;
        varying vec2 vUv;
        varying float vHeat;
        ${BILLBOARD_VERT_PREFIX}
        void main(){
          vUv = uv;
          float h = fract(aSeed.x + uTime * (uRise / max(0.5, uHeight)) * (0.75 + 0.5 * aSeed.y));
          float ang = aSeed.z * 6.2831853 + h * uSwirl * 4.5 + uTime * 0.9;
          float r = uRadius * (0.25 + 0.85 * aSeed.w) * (0.65 + 0.65 * h);
          vec3 p = vec3(
            cos(ang) * r + uWind.x * h * 0.75,
            0.08 + h * uHeight,
            sin(ang) * r + uWind.y * h * 0.75
          );
          vec3 vel = vec3(-sin(ang) * uSwirl + uWind.x, uRise, cos(ang) * uSwirl + uWind.y);
          vHeat = sin(h * 3.14159265) * (0.65 + 0.35 * sin(uTime * 8.0 + aSeed.z * 20.0));
          float sz = uSize * (0.6 + 0.8 * aSeed.y);
          gl_Position = projectionMatrix * streakMV(p, vel, position.xy, sz * 0.55, sz * 1.45);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uEnv, uIntensity, uLook;
        varying vec2 vUv;
        varying float vHeat;
        ${PALETTE_COLOR_FRAG}
        void main(){
          vec2 d = (vUv - 0.5) * 2.0;
          float m = exp(-dot(d, d) * 3.5);
          vec3 col = rampPalette(vHeat, uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat(m * vHeat * uEnv));
        }
      `
		});
		tracker.mesh("ember-stream", geo, mat, 5);
		const sample = fieldProbe(ctx, 1.2);
		return {
			update(t, extra = {}) {
				const st = timeState(t, ctx, params, "loop");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
				const f = sample();
				uniforms.uWind.value.set((f.wind?.[0] ?? 0) + (extra.wx ?? 0), (f.wind?.[1] ?? 0) + (extra.wz ?? 0));
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/elements/fireStream.js
defineBlock({
	...blockMeta("blk-fire-stream"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const sheets = Math.max(2, Math.min(8, Math.round(params.sheetCount * ctx.lodFactor + .4)));
		const segZ = Math.max(8, Math.round(24 * ctx.lodFactor));
		const tanCone = Math.tan(params.coneAngle * DEG);
		const uniforms = {
			...paletteUniforms(ctx),
			uLength: { value: params.length },
			uCone: { value: tanCone },
			uTurb: { value: params.turbulence }
		};
		uniforms.uIntensity.value = params.intensity;
		const holder = new T.Group();
		holder.rotation.y = Math.PI * .38;
		tracker.add(holder);
		const basePlane = new T.PlaneGeometry(1, 1, 1, segZ).rotateX(Math.PI * .5).translate(0, 0, .5);
		for (let i = 0; i < sheets; i++) {
			const roll = i / sheets * Math.PI;
			const mat = makeBlockMaterial(ctx, {
				uniforms,
				vertex: `
          uniform float uTime, uPhase, uLength, uCone, uTurb, uSeed;
          varying vec2 vUv;
          void main(){
            vUv = uv;
            float z = position.z;
            float reach = smoothstep(0.0, 0.25, uPhase);
            float spread = 0.18 + z * uLength * uCone;
            float sway = sin(z * 7.0 - uTime * 9.5 + ${(i * 1.7).toFixed(2)} + uSeed) * 0.22 * uTurb * z;
            vec3 local = vec3(position.x * spread * 2.0 + sway, sin(z * 5.0 - uTime * 7.0 + ${(i * 2.1).toFixed(2)}) * 0.15 * uTurb * z, z * uLength * reach);
            float c = cos(${roll.toFixed(3)}), s = sin(${roll.toFixed(3)});
            vec3 rotP = vec3(local.x * c - local.y * s, local.x * s + local.y * c, local.z);
            rotP += vec3(0.0, 1.2, -uLength * 0.38);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(rotP, 1.0);
          }
        `,
				fragment: `
          uniform vec3 uShadow, uMid, uHigh;
          uniform float uTime, uPhase, uEnv, uIntensity, uLook, uTurb, uSeed;
          varying vec2 vUv;
          ${PALETTE_COLOR_FRAG}
          void main(){
            float z = vUv.y;
            float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
            float n = fbm(vec2(vUv.x * 4.0, z * 5.5 - uTime * 6.5) + uSeed + ${(i * 3.1).toFixed(1)});
            float flame = smoothstep(0.18, 0.85, across * (0.65 + 0.55 * n) - z * 0.25);
            float fadeEnds = smoothstep(0.0, 0.12, z) * (1.0 - smoothstep(0.7, 1.0, z));
            float heat = sat((1.0 - z * 0.72) * across + n * 0.2);
            vec3 col = rampPalette(heat, uShadow, uMid, uHigh);
            gl_FragColor = vec4(col * uIntensity, sat(flame * fadeEnds * uEnv * 0.85));
          }
        `
			});
			tracker.mesh("fire-sheet-" + i, basePlane, mat, 4 + i, holder);
		}
		return {
			update(t) {
				const st = timeState(t, ctx, params, "once");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/volumePlumeShaders.js
const vertex = `
  varying vec3 vEye,vBack;
  void main(){
    vEye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
    vBack=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const sampleCloud = (detail) => `
  uniform highp sampler3D uCloud;
  uniform mat4 modelViewMatrix,projectionMatrix;
  uniform vec3 uShadow,uMid,uHigh;
  uniform vec2 uDrift;
  uniform float uTime,uPhase,uSeed,uEnv,uDensity,uRim,uTurbulence,uFrequency,uMedium;
  varying vec3 vEye,vBack;
  vec4 field(vec3 p){return texture(uCloud,p*(1./32.));}

  // The head rolls around a thin rising feeder. Coarse velocity displaces
  // both the silhouette and the coordinates of the smaller turbulent folds.
  vec4 sampleCloud(vec3 p,vec3 sun){
    float h=p.y*.5+.5;
    float edge=max(abs(p.y),max(abs(p.x),abs(p.z)));
    p.xz-=uDrift*h*h;
    vec3 advect=vec3(.39,-2.86,.33)*uTime;
    vec3 q=p*uFrequency+advect+uSeed;
    vec4 curl=field(q*.64)-.5;
    vec3 folded=q+curl.xyz*(1.68*uTurbulence);
    vec4 billow=field(folded);
    vec3 v=p+curl.xyz*(.32*uTurbulence);
    float column=.247+.21*h+.052*sin(q.y*2.7)-length(v.xz);
    float cap=.62-length(vec3(v.x,(v.y-.29)*1.08,v.z));
    float fold=.36-length(vec3(length(v.xz)-.37,v.y-.16-.19*curl.r,0.));
    cap=max(cap,fold);
    float stem=min(column,.39-v.y);
    float d=max(stem,cap);
    if(d<-.34)return vec4(0.);
    vec4 flecks=${detail ? "field(folded*2.71+billow.xyz*1.82-advect*.73)" : "billow.gbar"};
    float turbulence=(billow.r-.5)*.48+(flecks.r-.5)*.34+curl.w*.36;
    d+=turbulence*(.61+.46*uTurbulence);
    float weight=smoothstep(-.07,.15,d)*(1.-smoothstep(.832,.998,edge));
    if(weight<.003)return vec4(0.);

    // Probe optical density a short distance towards the incident light.
    float lit=field(folded+sun*.49).r;
    float sunlight=clamp(.39+1.83*(billow.r-lit)+.62*dot(v,sun)-d*.76,.0,1.);
    float air=1.-smoothstep(-.03,.22,d);
    float scatter=clamp(.71*sunlight+.49*(flecks.g-.43)+.42*curl.g,.0,1.);
    float rim=(.095+.905*scatter)*air*uRim;
    vec3 shadow=mix(uShadow,vec3(.016,.022,.035),.33);
    vec3 soot=mix(shadow*.55,uMid,.018+.17*scatter);
    vec3 color=soot*(.21+.84*scatter)+uHigh*(rim*.31+scatter*scatter*.36);
    if(uMedium<.5){
      float fire=h+.42*turbulence+.29*length(v.xz)+.16*flecks.b;
      float heat=(1.-smoothstep(.25,.68,fire))*(1.-smoothstep(.37,.88,uPhase));
      color+=uMid*(1.49*heat*heat+.17*heat)+uHigh*(.42*pow(heat,5.));
      color+=uMid*.31*rim*(1.-h);
    }
    else if(uMedium<1.5)color=mix(color,uHigh,.32+.33*scatter);
    else if(uMedium<2.5)color=mix(color,uMid,.18+.14*air);
    else color=mix(soot,uHigh,.21+.35*sunlight);
    return vec4(color,weight);
  }
`;
const integrate = (samples) => `
  void main(){
    vec3 ray=normalize(vBack-vEye);
    vec3 inv=1./(ray+vec3(.000001));
    vec3 nearFace=min((-1.-vEye)*inv,(1.-vEye)*inv);
    float start=max(0.,max(nearFace.x,max(nearFace.y,nearFace.z)));
    float finish=length(vBack-vEye);
    float viewRate=max(.00001,-(modelViewMatrix*vec4(ray,0.)).z);
    float occluder=finish+1.;
    if(uSoftDistance>0.){
      float z=texelFetch(uParticleDepth,ivec2(gl_FragCoord.xy),0).r;
      occluder=particleDistance(z)/viewRate;
      finish=min(finish,occluder);
    }
    if(finish<=start)discard;
    float stride=(finish-start)/${samples}.;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float t=start+stride*(.28+.44*jitter);
    float extinction=stride*6.4*uDensity*uEnv;
    vec3 sun=normalize(vec3(-.69,.84,.38));
    vec4 volume=vec4(0.);
    float surface=finish;
    for(int i=0;i<${samples};i++,t+=stride){
      vec4 cloud=sampleCloud(vEye+ray*t,sun);
      if(cloud.a<=0.)continue;
      float contact=smoothstep(.0,max(.0001,uSoftDistance),(occluder-t)*viewRate);
      float absorb=1.-exp(-cloud.a*extinction*contact);
      if(absorb>.001)surface=min(surface,t);
      volume+=(1.-volume.a)*absorb*vec4(cloud.rgb,1.);
      if(volume.a>.986)break;
    }
    if(volume.a<.004)discard;
    vec4 clip=projectionMatrix*modelViewMatrix*vec4(vEye+ray*surface,1.);
    #ifdef USE_REVERSED_DEPTH_BUFFER
      gl_FragDepth=clip.z/clip.w;
    #else
      gl_FragDepth=.5+.5*clip.z/clip.w;
    #endif
    gl_FragColor=vec4(volume.rgb/volume.a,volume.a);
  }`;
const plumeShaders = [
	22,
	15,
	10,
	6
].map((samples, lod) => ({
	samples,
	vertex,
	fragment: depthSource + sampleCloud(lod < 2) + integrate(samples)
}));
//#endregion
//#region src/blocks/volumePlume.js
let tile;
function flowTexture(T) {
	if (!tile) {
		const bytes = new Uint8Array(1024 * 32 * 4);
		let seed = 1554085929;
		for (let i = 0; i < bytes.length; i++) {
			seed ^= seed << 13;
			seed ^= seed >>> 17;
			seed ^= seed << 5;
			bytes[i] = seed >>> 24;
		}
		tile = new T.Data3DTexture(bytes, 32, 32, 32);
		tile.format = T.RGBAFormat;
		tile.minFilter = tile.magFilter = T.LinearFilter;
		tile.wrapS = tile.wrapT = tile.wrapR = T.RepeatWrapping;
		tile.unpackAlignment = 1;
	}
	return tile.clone();
}
function buildPlume(ctx, p) {
	const { T, lod } = ctx;
	const tracker = createTracker(ctx);
	const texture = flowTexture(T);
	const medium = {
		steam: 1,
		dust: 2,
		haze: 3
	}[p.medium] ?? 0;
	const { samples, vertex, fragment } = plumeShaders[lod];
	const height = Math.max(.1, p.height || p.rise);
	const uniforms = {
		...paletteUniforms(ctx),
		uCloud: { value: texture },
		uRim: { value: p.rimGlow },
		uTurbulence: { value: p.turbulence },
		uDrift: { value: new T.Vector2() },
		uDensity: { value: p.density * [
			1,
			.68,
			.85,
			.39
		][medium] },
		uMedium: { value: medium },
		uFrequency: { value: 2.41 + .082 * p.puffCount },
		uParticleDepth: { value: null },
		uParticleProjection: { value: new T.Vector4() },
		uSoftDistance: { value: 0 }
	};
	const material = ctx.material({
		vertex,
		fragment,
		uniforms,
		side: T.BackSide,
		transparent: true,
		depthWrite: false,
		forceSinglePass: true,
		blending: T.NormalBlending
	});
	material.userData.volumeSamples = samples;
	material.onBeforeRender = (renderer, scene, camera) => {
		const ready = sampleParticleDepth(renderer, camera, uniforms.uParticleDepth, uniforms.uParticleProjection);
		uniforms.uSoftDistance.value = ready ? .16 : 0;
	};
	const box = new T.BoxGeometry(2, 2, 2);
	box.computeBoundingBox();
	box.computeBoundingSphere();
	const mesh = tracker.mesh("volume-plume", box, material, 3);
	mesh.frustumCulled = true;
	const light = {
		position: [
			0,
			0,
			0
		],
		color: ctx.palette[1],
		distance: p.radius * 2.7,
		intensity: 0
	};
	function update(seconds, { wx = 0, wz = 0 } = {}) {
		const { p: phase, t, env } = timeState(seconds, ctx, p);
		mesh.visible = env > 1e-4;
		const age = 1 - Math.pow(1 - phase, p.speed);
		const spread = .27 + .73 * smoothstep(0, .61, age);
		const lift = smoothstep(0, .77, age);
		const radius = p.radius * spread;
		const half = height * (.13 + .37 * lift);
		const detach = smoothstep(.45, 1, age);
		mesh.scale.set(radius, half, radius);
		mesh.position.y = half + detach * height * .22;
		uniforms.uDrift.value.set(wx, wz).multiplyScalar(.121 * lift).clampLength(0, .32);
		uniforms.uTime.value = t * p.speed;
		uniforms.uPhase.value = age;
		uniforms.uEnv.value = env * (1 - .83 * detach);
		if (!medium && env > 0) {
			light.position[1] = mesh.position.y - .57 * half;
			light.intensity = 2.3 * p.density * env * (1 - smoothstep(.33, .86, age));
			ctx.emitLight(light);
		}
	}
	update(0);
	return {
		update,
		dispose: () => tracker.dispose()
	};
}
buildPlume.handlesMedium = true;
//#endregion
//#region src/blocks/elements/volumePlume.js
defineBlock({
	...blockMeta("blk-volume-plume"),
	build: buildPlume
});
//#endregion
//#region src/blocks/elements/waterSplash.js
defineBlock({
	...blockMeta("blk-water-splash"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const segX = Math.max(16, Math.round(44 * ctx.lodFactor));
		const segY = Math.max(4, Math.round(10 * ctx.lodFactor));
		const crownGeo = new T.CylinderGeometry(1, .55, 1, segX, segY, true).translate(0, .5, 0);
		const uniforms = {
			...paletteUniforms(ctx),
			uRadius: { value: params.radius },
			uHeight: { value: params.height },
			uLobes: { value: params.crownLobes }
		};
		uniforms.uIntensity.value = params.intensity;
		const crownMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uPhase, uRadius, uHeight, uLobes;
        varying vec2 vUv;
        varying vec3 vNorm, vView;
        void main(){
          vUv = uv;
          float a = uv.x * 6.2831853;
          float rise = sin(sat(uPhase) * 3.14159265);
          float lobe = 0.72 + 0.38 * pow(abs(cos(a * uLobes * 0.5)), 2.0);
          float rad = uRadius * (0.35 + 0.75 * smoothstep(0.0, 0.75, uPhase)) * mix(0.6, 1.15, uv.y);
          vec3 p = vec3(position.x * rad, position.y * uHeight * rise * lobe, position.z * rad);
          vNorm = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uTime, uPhase, uEnv, uIntensity, uLook, uSeed;
        varying vec2 vUv;
        varying vec3 vNorm, vView;
        ${PALETTE_COLOR_FRAG}
        void main(){
          float fres = 1.0 - abs(dot(normalize(vNorm), normalize(vView)));
          float n = fbm(vec2(vUv.x * 8.0, vUv.y * 4.0 - uTime * 3.0) + uSeed);
          float foam = smoothstep(0.45, 0.92, vUv.y * 0.7 + n * 0.5);
          vec3 col = rampPalette(sat(fres * 0.5 + foam * 0.6), uShadow, uMid, uHigh);
          float alpha = sat((0.3 + 0.55 * fres + 0.5 * foam) * (1.0 - smoothstep(0.75, 1.0, uPhase)) * uEnv);
          gl_FragColor = vec4(col * uIntensity, alpha);
        }
      `
		});
		tracker.mesh("splash-crown", crownGeo, crownMat, 4);
		const foamGeo = new T.PlaneGeometry(2, 2).rotateX(-Math.PI * .5);
		const foamMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uPhase, uRadius;
        varying vec2 vUv;
        void main(){
          vUv = uv;
          float r = uRadius * (0.5 + 1.1 * smoothstep(0.0, 0.85, uPhase));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * r, 0.04, position.z * r, 1.0);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uTime, uPhase, uEnv, uIntensity, uLook, uSeed;
        varying vec2 vUv;
        ${PALETTE_COLOR_FRAG}
        void main(){
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if(r > 1.0) discard;
          float ring = exp(-pow((r - 0.72) * 8.0, 2.0)) + exp(-pow((r - 0.44) * 10.0, 2.0)) * 0.6;
          float n = fbm(p * 4.5 - uTime * 2.0 + uSeed);
          vec3 col = rampPalette(sat(ring + n * 0.3), uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat((ring + n * 0.25 * (1.0 - r)) * uEnv));
        }
      `
		});
		tracker.mesh("splash-foam", foamGeo, foamMat, 3);
		const dropCount = Math.max(8, Math.round(params.dropletCount * ctx.lodFactor));
		const seeds = ctx.geo.seededArray(dropCount, 4, ctx.jumpRng(181));
		const dropGeo = ctx.geo.instancedPlane({
			count: dropCount,
			attributes: { aSeed: [seeds, 4] }
		});
		const dropMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uPhase, uRadius, uHeight;
        attribute vec4 aSeed;
        varying vec2 vUv;
        varying float vFade;
        ${BILLBOARD_VERT_PREFIX}
        void main(){
          vUv = uv;
          float a = aSeed.x * 6.2831853;
          float t = sat(uPhase * (0.9 + 0.4 * aSeed.y));
          float vRad = uRadius * (0.6 + 0.9 * aSeed.z);
          float vUp = uHeight * (1.4 + 0.9 * aSeed.w);
          vec3 p = vec3(cos(a) * vRad * t, max(0.03, vUp * t - 4.9 * t * t * 0.65), sin(a) * vRad * t);
          vec3 vel = vec3(cos(a) * vRad, vUp - 9.8 * t * 0.65, sin(a) * vRad);
          vFade = (1.0 - smoothstep(0.65, 1.0, t)) * smoothstep(0.0, 0.06, t);
          float sz = 0.05 + 0.06 * aSeed.z;
          gl_Position = projectionMatrix * streakMV(p, vel, position.xy, sz * 0.65, sz * 1.9);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uEnv, uIntensity, uLook;
        varying vec2 vUv;
        varying float vFade;
        ${PALETTE_COLOR_FRAG}
        void main(){
          vec2 d = (vUv - 0.5) * 2.0;
          float m = exp(-dot(d, d) * 3.6);
          vec3 col = rampPalette(0.45 + 0.55 * vFade, uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat(m * vFade * uEnv));
        }
      `
		});
		tracker.mesh("splash-spray", dropGeo, dropMat, 6);
		return {
			update(t) {
				const st = timeState(t, ctx, params, "once");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/elements/iceRibbons.js
defineBlock({
	...blockMeta("blk-ice-ribbons"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const ribCount = Math.max(1, Math.round(params.ribbonCount * ctx.lodFactor));
		const segs = Math.max(12, Math.round(36 * ctx.lodFactor));
		const uniforms = {
			...paletteUniforms(ctx),
			uLength: { value: params.length },
			uRadius: { value: params.radius }
		};
		uniforms.uIntensity.value = params.intensity;
		const ribPos = [], ribNorm = [], ribUv = [];
		const idx = [];
		let vOff = 0;
		for (let r = 0; r < ribCount; r++) {
			const baseA = r / ribCount * Math.PI * 2;
			for (let i = 0; i <= segs; i++) {
				const u = i / segs;
				const a = baseA + u * Math.PI * 2.4;
				const rad = params.radius * (.35 + .65 * Math.sin(u * Math.PI));
				const cx = Math.cos(a) * rad, cy = 1 + Math.sin(a) * rad * .75, cz = -params.length * .45 + u * params.length;
				const w = .14 * (1 - .45 * u) + .04;
				const nx = -Math.sin(a), ny = Math.cos(a);
				ribPos.push(cx - nx * w, cy - ny * w, cz, cx + nx * w, cy + ny * w, cz);
				ribNorm.push(Math.cos(a), Math.sin(a), .2, Math.cos(a), Math.sin(a), -.2);
				ribUv.push(u, 0, u, 1);
			}
			idx.push(...ctx.geo.stripIndices(segs, vOff));
			vOff += (segs + 1) * 2;
		}
		const ribGeo = ctx.geo.buildGeometry({
			position: [ribPos, 3],
			normal: [ribNorm, 3],
			uv: [ribUv, 2]
		}, idx);
		const ribMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uPhase;
        varying vec2 vUv;
        varying vec3 vNorm, vView;
        void main(){
          vUv = uv;
          float grow = smoothstep(0.0, 0.45, uPhase);
          vec3 p = position;
          p.z = mix(-2.0, position.z, grow);
          vNorm = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uPhase, uEnv, uIntensity, uLook;
        varying vec2 vUv;
        varying vec3 vNorm, vView;
        ${PALETTE_COLOR_FRAG}
        void main(){
          float fres = 1.0 - abs(dot(normalize(vNorm), normalize(vView)));
          float facet = abs(sin(vUv.x * 24.0)) * 0.35 + fres * 0.75;
          float reveal = step(vUv.x, smoothstep(0.0, 0.55, uPhase) * 1.05);
          vec3 col = rampPalette(sat(facet), uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat((0.45 + 0.55 * fres) * reveal * uEnv));
        }
      `
		});
		const holder = new T.Group();
		holder.rotation.order = "YXZ";
		holder.rotation.y = (params.yaw ?? 63) * DEG;
		holder.rotation.x = (params.pitch ?? 0) * DEG;
		tracker.add(holder);
		tracker.mesh("ice-ribbons", ribGeo, ribMat, 4, holder);
		const spearCount = Math.max(2, Math.round(params.spearCount * ctx.lodFactor));
		const baseShard = createShardBase(ctx, 3.6, 191);
		const seeds = ctx.geo.seededArray(spearCount, 4, ctx.jumpRng(193));
		const spearGeo = ctx.geo.instancedFromOwned(baseShard, spearCount, { aSeed: [seeds, 4] });
		const spearMat = makeBlockMaterial(ctx, {
			uniforms,
			blending: T.NormalBlending,
			depthWrite: true,
			vertex: `
        uniform float uPhase, uLength, uRadius;
        attribute vec4 aSeed;
        varying vec3 vNorm, vView;
        varying float vTip;
        void main(){
          float thrust = smoothstep(0.06 + aSeed.x * 0.16, 0.40 + aSeed.x * 0.18, uPhase);
          float a = aSeed.y * 6.2831853;
          float rad = uRadius * (0.25 + 0.8 * aSeed.z);
          vec3 base = vec3(cos(a) * rad, 1.0 + sin(a) * rad * 0.65, -uLength * 0.4 + thrust * uLength * (0.62 + 0.42 * aSeed.w));
          float sz = (0.12 + 0.15 * aSeed.w) * smoothstep(0.0, 0.25, thrust);
          vec3 local = vec3(position.x * sz * 0.72, position.z * sz * 0.72, position.y * sz * 2.1);
          vTip = sat(position.y * 0.4 + 0.5);
          vec3 wp = base + local;
          vNorm = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(wp, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uEnv, uIntensity, uLook;
        varying vec3 vNorm, vView;
        varying float vTip;
        ${PALETTE_COLOR_FRAG}
        void main(){
          float fres = 1.0 - abs(dot(normalize(vNorm), normalize(vView)));
          float spec = pow(sat(dot(normalize(vNorm), normalize(vec3(0.4, 0.8, 0.4)))), 6.0);
          float tipHot = pow(vTip, 2.2);
          vec3 col = rampPalette(sat(0.35 + fres * 0.45 + spec * 0.6 + tipHot * 0.35), uShadow, uMid, uHigh);
          col = mix(col, vec3(0.96, 0.99, 1.0) * 1.45, sat(tipHot * 0.78 + spec * 0.35));
          gl_FragColor = vec4(col * uIntensity, sat((0.84 + 0.16 * fres) * uEnv));
        }
      `
		});
		tracker.mesh("ice-spears", spearGeo, spearMat, 5, holder);
		const lineCount = Math.max(4, Math.round(spearCount * 2 * ctx.lodFactor));
		const lineSeeds = ctx.geo.seededArray(lineCount, 4, ctx.jumpRng(197));
		const lineGeo = ctx.geo.instancedPlane({
			count: lineCount,
			attributes: { aSeed: [lineSeeds, 4] }
		});
		const lineMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uTime, uPhase, uLength, uRadius;
        attribute vec4 aSeed;
        varying vec2 vUv;
        varying float vFade;
        ${BILLBOARD_VERT_PREFIX}
        void main(){
          vUv = uv;
          float thrust = fract(aSeed.x + uPhase * (1.8 + 0.8 * aSeed.y));
          float a = aSeed.z * 6.2831853;
          float rad = uRadius * (0.2 + 0.95 * aSeed.w);
          vec3 p = vec3(cos(a) * rad, 1.0 + sin(a) * rad * 0.7, -uLength * 0.45 + thrust * uLength * 1.15);
          vFade = sin(thrust * 3.14159265) * smoothstep(0.05, 0.2, uPhase) * (1.0 - smoothstep(0.82, 1.0, uPhase));
          float sz = 0.04 + 0.04 * aSeed.y;
          gl_Position = projectionMatrix * streakMV(p, vec3(0.0, 0.0, 1.0), position.xy, sz * 0.45, sz * 9.5);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uEnv, uIntensity, uLook;
        varying vec2 vUv;
        varying float vFade;
        ${PALETTE_COLOR_FRAG}
        void main(){
          vec2 d = (vUv - 0.5) * 2.0;
          float m = exp(-d.x * d.x * 8.0) * exp(-d.y * d.y * 2.2);
          vec3 col = mix(uMid, vec3(0.95, 0.99, 1.0) * 1.5, m);
          gl_FragColor = vec4(col * uIntensity, sat(m * vFade * uEnv));
        }
      `
		});
		tracker.mesh("ice-speed-lines", lineGeo, lineMat, 6, holder);
		return {
			update(t) {
				const st = timeState(t, ctx, params, "once");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/atmosphere/vortexSingularity.js
defineBlock({
	...blockMeta("blk-vortex-singularity"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const segs = Math.max(12, Math.round(32 * ctx.lodFactor));
		const uniforms = {
			...paletteUniforms(ctx),
			uCoreR: { value: params.coreRadius },
			uHaloR: { value: params.haloRadius },
			uSwirl: { value: params.swirlSpeed }
		};
		uniforms.uIntensity.value = params.intensity;
		const coreGeo = new T.SphereGeometry(1, segs, Math.max(8, Math.round(segs * .75)));
		const coreMat = makeBlockMaterial(ctx, {
			uniforms,
			blending: T.NormalBlending,
			depthWrite: true,
			vertex: `
        uniform float uPhase, uCoreR;
        varying vec3 vNorm, vView;
        void main(){
          float grow = smoothstep(0.0, 0.22, uPhase) * (1.0 - smoothstep(0.86, 1.0, uPhase));
          float r = uCoreR * (0.3 + 0.75 * grow);
          vec3 p = position * r + vec3(0.0, 1.4, 0.0);
          vNorm = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uEnv, uIntensity, uLook;
        varying vec3 vNorm, vView;
        ${PALETTE_COLOR_FRAG}
        void main(){
          float ndv = abs(dot(normalize(vNorm), normalize(vView)));
          float rim = pow(1.0 - ndv, 4.4);
          float razor = pow(1.0 - ndv, 8.5);
          vec3 abyss = vec3(0.004, 0.004, 0.008);
          vec3 einsteinRim = mix(uMid * 0.9, vec3(1.0, 0.99, 1.0) * 2.4, sat(razor * 1.4));
          vec3 col = mix(abyss, einsteinRim * uIntensity, sat(rim * 1.15));
          gl_FragColor = vec4(col, sat((0.97 + 0.03 * rim) * uEnv));
        }
      `
		});
		tracker.mesh("vortex-core", coreGeo, coreMat, 4);
		const haloGeo = new T.PlaneGeometry(2, 2);
		const haloMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uPhase, uHaloR;
        varying vec2 vUv;
        void main(){
          vUv = uv;
          float r = uHaloR * (0.55 + 0.55 * smoothstep(0.0, 0.3, uPhase));
          vec3 p = vec3(position.x * r, 1.4 + position.y * r * 0.36, position.y * r * 0.93);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uTime, uPhase, uEnv, uIntensity, uLook, uSwirl, uSeed;
        varying vec2 vUv;
        ${PALETTE_COLOR_FRAG}
        void main(){
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if(r > 1.0) discard;
          float a = atan(p.y, p.x);
          float swirlA = a + 4.2 / max(0.16, r) - uTime * uSwirl * 3.1;
          float n = fbm(vec2(cos(swirlA) * r * 3.4, sin(swirlA) * r * 3.4) + uSeed);
          float spiralWave = smoothstep(0.28, 0.92, sin(swirlA * 3.0 + n * 2.2) * 0.5 + 0.5);
          float ring = exp(-pow((r - 0.52) * 5.2, 2.0)) * (0.35 + 0.85 * spiralWave);
          float einstein = exp(-pow((r - 0.28) * 14.0, 2.0));
          float doppler = 0.65 + 0.35 * cos(a - 0.8);
          vec3 indigo = mix(uShadow * 0.55, vec3(0.14, 0.18, 0.42), 0.5);
          vec3 silverWhite = mix(uHigh, vec3(0.95, 0.97, 1.0) * 1.45, 0.65);
          vec3 col = mix(indigo, silverWhite, sat(spiralWave * 0.72 + einstein * 0.95));
          col = mix(col, vec3(1.0, 0.99, 1.0) * 1.9, einstein * 0.85);
          float alpha = sat((ring + einstein * 1.15) * doppler * (1.0 - smoothstep(0.84, 1.0, r)) * uEnv);
          gl_FragColor = vec4(col * uIntensity, alpha);
        }
      `
		});
		tracker.mesh("vortex-halo", haloGeo, haloMat, 5);
		const wispCount = Math.max(6, Math.round(params.wispCount * ctx.lodFactor));
		const seeds = ctx.geo.seededArray(wispCount, 4, ctx.jumpRng(231));
		const wispGeo = ctx.geo.instancedPlane({
			count: wispCount,
			attributes: { aSeed: [seeds, 4] }
		});
		const wispMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uTime, uCoreR, uHaloR, uSwirl;
        attribute vec4 aSeed;
        varying vec2 vUv;
        varying float vFade;
        ${BILLBOARD_VERT_PREFIX}
        void main(){
          vUv = uv;
          float life = fract(aSeed.x + uTime * (0.55 + 0.5 * aSeed.y));
          float r = mix(uHaloR * 1.15, uCoreR * 0.8, life);
          float a = aSeed.z * 6.2831853 + life * uSwirl * 3.5;
          float y = 1.4 + (aSeed.w - 0.5) * 1.4 * (1.0 - life);
          vec3 p = vec3(cos(a) * r, y, sin(a) * r);
          vec3 vel = normalize(vec3(-sin(a) * r - cos(a) * 0.8, (1.4 - y) * 0.5, cos(a) * r - sin(a) * 0.8));
          vFade = sin(life * 3.14159265);
          float sz = 0.05 + 0.06 * aSeed.y;
          gl_Position = projectionMatrix * streakMV(p, vel, position.xy, sz * 0.6, sz * 3.2);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uEnv, uIntensity, uLook;
        varying vec2 vUv;
        varying float vFade;
        ${PALETTE_COLOR_FRAG}
        void main(){
          vec2 d = (vUv - 0.5) * 2.0;
          float m = exp(-dot(d, d) * 3.6);
          vec3 col = rampPalette(vFade, uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat(m * vFade * uEnv));
        }
      `
		});
		tracker.mesh("vortex-wisps", wispGeo, wispMat, 6);
		const lightHex = "#" + new T.Color(ctx.palette[1]).getHexString();
		return {
			update(t) {
				const st = timeState(t, ctx, params, "once");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
				const climax = smoothstep(.65, .82, st.p) * (1 - smoothstep(.86, 1, st.p));
				if (st.env > .02) ctx.emitLight({
					color: lightHex,
					position: [
						0,
						1.4,
						0
					],
					intensity: 4 * st.env,
					distance: 10
				});
				if (params.postStrength > 0 && climax > .01) ctx.emitPost({
					whiteout: params.postStrength * .4 * climax,
					bloomSpike: params.postStrength * 2.4 * climax,
					exposureBoost: 1 + params.postStrength * .6 * climax
				});
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/atmosphere/shockwaveRing.js
defineBlock({
	...blockMeta("blk-shockwave-ring"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const tSegs = Math.max(16, Math.round(48 * ctx.lodFactor));
		const rSegs = Math.max(8, Math.round(14 * ctx.lodFactor));
		const uniforms = {
			...paletteUniforms(ctx),
			uMaxR: { value: params.maxRadius },
			uTubeR: { value: params.tubeRadius }
		};
		uniforms.uIntensity.value = params.intensity;
		const holder = new T.Group();
		holder.position.set(0, 1.2, 0);
		holder.rotation.set(params.tiltX * DEG, 0, params.tiltZ * DEG);
		tracker.add(holder);
		const torusGeo = new T.TorusGeometry(1, .12, rSegs, tSegs);
		const torusMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uPhase, uMaxR, uTubeR;
        varying vec2 vUv;
        varying vec3 vNorm, vView;
        void main(){
          vUv = uv;
          float expand = 0.15 + 0.85 * (1.0 - pow(1.0 - sat(uPhase), 2.8));
          float r = uMaxR * expand;
          float thick = uTubeR * (1.2 - 0.7 * sat(uPhase));
          // Re-extrude torus ring smoothly around unit circle
          vec3 ringPos = normalize(vec3(position.x, position.y, 0.0));
          vec3 offset = position - ringPos;
          vec3 p = ringPos * r + offset * (thick / 0.12);
          vNorm = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uTime, uPhase, uEnv, uIntensity, uLook;
        varying vec2 vUv;
        varying vec3 vNorm, vView;
        ${PALETTE_COLOR_FRAG}
        void main(){
          float fres = 1.0 - abs(dot(normalize(vNorm), normalize(vView)));
          float ripple = 0.75 + 0.25 * sin(vUv.x * 37.699 - uTime * 8.0);
          float fade = (1.0 - smoothstep(0.45, 1.0, uPhase)) * smoothstep(0.0, 0.06, uPhase);
          vec3 col = rampPalette(sat(fres * 0.7 + 0.3), uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat((0.4 + 0.6 * fres) * ripple * fade * uEnv));
        }
      `
		});
		tracker.mesh("shockwave-torus", torusGeo, torusMat, 5, holder);
		const discGeo = new T.PlaneGeometry(2, 2);
		const discMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uPhase, uMaxR;
        varying vec2 vUv;
        void main(){
          vUv = uv;
          float r = uMaxR * (0.2 + 0.9 * (1.0 - pow(1.0 - sat(uPhase), 2.8)));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * r, 0.0, 1.0);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uPhase, uEnv, uIntensity, uLook;
        varying vec2 vUv;
        ${PALETTE_COLOR_FRAG}
        void main(){
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float ring = exp(-pow((r - 0.85) * 12.0, 2.0));
          float fade = 1.0 - smoothstep(0.4, 1.0, uPhase);
          vec3 col = rampPalette(ring, uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat(ring * 0.75 * fade * uEnv));
        }
      `
		});
		tracker.mesh("shockwave-mach-disc", discGeo, discMat, 4, holder);
		return {
			update(t) {
				const st = timeState(t, ctx, params, "once");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/atmosphere/auraHalo.js
defineBlock({
	...blockMeta("blk-aura-halo"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const segX = Math.max(14, Math.round(32 * ctx.lodFactor));
		const segY = Math.max(6, Math.round(12 * ctx.lodFactor));
		const uniforms = {
			...paletteUniforms(ctx),
			uRadius: { value: params.radius },
			uHeight: { value: params.height },
			uRise: { value: params.riseSpeed }
		};
		uniforms.uIntensity.value = params.intensity;
		const cylGeo = new T.CylinderGeometry(1.18, .85, 1, segX, segY, true).translate(0, .5, 0);
		const cylMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uTime, uRadius, uHeight, uRise;
        varying vec2 vUv;
        varying vec3 vNorm, vView;
        void main(){
          vUv = uv;
          float flare = 1.0 + 0.1 * sin(uv.y * 8.0 - uTime * uRise * 4.0 + uv.x * 12.566);
          vec3 p = vec3(position.x * uRadius * flare, position.y * uHeight, position.z * uRadius * flare);
          vNorm = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uTime, uEnv, uIntensity, uLook, uRise, uSeed;
        varying vec2 vUv;
        varying vec3 vNorm, vView;
        ${PALETTE_COLOR_FRAG}
        void main(){
          float fres = pow(1.0 - abs(dot(normalize(vNorm), normalize(vView))), 1.5);
          float n = fbm(vec2(vUv.x * 7.0, vUv.y * 4.5 - uTime * uRise * 2.2) + uSeed);
          float streaks = smoothstep(0.25, 0.85, n + 0.25 * sin(vUv.x * 24.0 + n * 3.0));
          float vFade = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
          vec3 col = rampPalette(sat(1.0 - vUv.y * 0.6 + n * 0.25), uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat(streaks * vFade * (0.45 + 0.65 * fres) * uEnv));
        }
      `
		});
		tracker.mesh("aura-cylinder", cylGeo, cylMat, 4);
		const wispCount = Math.max(4, Math.round(params.wispCount * ctx.lodFactor));
		const seeds = ctx.geo.seededArray(wispCount, 4, ctx.jumpRng(241));
		const wispGeo = ctx.geo.instancedPlane({
			count: wispCount,
			attributes: { aSeed: [seeds, 4] }
		});
		const wispMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uTime, uRadius, uHeight, uRise;
        attribute vec4 aSeed;
        varying vec2 vUv;
        varying float vFade;
        ${BILLBOARD_VERT_PREFIX}
        void main(){
          vUv = uv;
          float h = fract(aSeed.x + uTime * uRise * (0.32 + 0.25 * aSeed.y));
          float a = aSeed.z * 6.2831853 + uTime * 0.7;
          float r = uRadius * (0.7 + 0.45 * aSeed.w);
          vec3 p = vec3(cos(a) * r, h * uHeight, sin(a) * r);
          vFade = sin(h * 3.14159265);
          float sz = 0.06 + 0.06 * aSeed.w;
          gl_Position = projectionMatrix * streakMV(p, vec3(0.0, 1.0, 0.0), position.xy, sz * 0.65, sz * 2.8);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uEnv, uIntensity, uLook;
        varying vec2 vUv;
        varying float vFade;
        ${PALETTE_COLOR_FRAG}
        void main(){
          vec2 d = (vUv - 0.5) * 2.0;
          float m = exp(-dot(d, d) * 3.6);
          vec3 col = rampPalette(vFade, uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat(m * vFade * uEnv));
        }
      `
		});
		tracker.mesh("aura-wisps", wispGeo, wispMat, 5);
		return {
			update(t) {
				const st = timeState(t, ctx, params, "loop");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/atmosphere/dustShaft.js
defineBlock({
	...blockMeta("blk-dust-shaft"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const segX = Math.max(12, Math.round(28 * ctx.lodFactor));
		const uniforms = {
			...paletteUniforms(ctx),
			uRadius: { value: params.radius },
			uHeight: { value: params.height }
		};
		uniforms.uIntensity.value = params.intensity;
		const holder = new T.Group();
		holder.rotation.z = params.tilt * DEG;
		tracker.add(holder);
		const coneGeo = new T.CylinderGeometry(.45, 1.25, 1, segX, 4, true).translate(0, .5, 0);
		const coneMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uRadius, uHeight;
        varying vec2 vUv;
        varying vec3 vNorm, vView;
        void main(){
          vUv = uv;
          vec3 p = vec3(position.x * uRadius, position.y * uHeight, position.z * uRadius);
          vNorm = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uTime, uEnv, uIntensity, uLook, uSeed;
        varying vec2 vUv;
        varying vec3 vNorm, vView;
        ${PALETTE_COLOR_FRAG}
        void main(){
          float softEdge = pow(abs(dot(normalize(vNorm), normalize(vView))), 1.45);
          float rays = 0.65 + 0.35 * sin(vUv.x * 25.1327 + uTime * 0.4 + uSeed);
          float vFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
          vec3 col = rampPalette(sat(vUv.y * 0.5 + 0.4), uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat(softEdge * rays * vFade * 0.42 * uEnv));
        }
      `
		});
		tracker.mesh("dust-shaft-cone", coneGeo, coneMat, 3, holder);
		const moteCount = Math.max(4, Math.round(params.moteCount * ctx.lodFactor));
		const seeds = ctx.geo.seededArray(moteCount, 4, ctx.jumpRng(251));
		const moteGeo = ctx.geo.instancedPlane({
			count: moteCount,
			attributes: { aSeed: [seeds, 4] }
		});
		const moteMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uTime, uRadius, uHeight;
        attribute vec4 aSeed;
        varying vec2 vUv;
        varying float vTwinkle;
        ${BILLBOARD_VERT_PREFIX}
        void main(){
          vUv = uv;
          float h = fract(aSeed.x + uTime * 0.06);
          float a = aSeed.y * 6.2831853 + sin(uTime * 0.4 + aSeed.z * 8.0) * 0.4;
          float r = uRadius * mix(1.1, 0.45, h) * (0.15 + 0.8 * aSeed.z);
          vec3 p = vec3(cos(a) * r, h * uHeight, sin(a) * r);
          vTwinkle = 0.45 + 0.55 * sin(uTime * 2.2 + aSeed.w * 20.0);
          float sz = 0.03 + 0.04 * aSeed.w;
          gl_Position = projectionMatrix * billboardMV(p, position.xy * sz);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uEnv, uIntensity, uLook;
        varying vec2 vUv;
        varying float vTwinkle;
        ${PALETTE_COLOR_FRAG}
        void main(){
          vec2 d = (vUv - 0.5) * 2.0;
          float m = exp(-dot(d, d) * 4.0);
          vec3 col = rampPalette(vTwinkle, uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat(m * vTwinkle * 0.85 * uEnv));
        }
      `
		});
		tracker.mesh("dust-shaft-motes", moteGeo, moteMat, 5, holder);
		return {
			update(t) {
				const st = timeState(t, ctx, params, "loop");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/atmosphere/lightPulse.js
defineBlock({
	...blockMeta("blk-light-pulse"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const lightHex = "#" + new T.Color(ctx.palette[2]).getHexString();
		const uniforms = {
			...paletteUniforms(ctx),
			uFlareSize: { value: params.flareSize }
		};
		let flareMesh = null;
		if (params.flareSize > .01) {
			const geo = new T.PlaneGeometry(2, 2);
			const mat = makeBlockMaterial(ctx, {
				uniforms,
				vertex: `
          uniform float uFlareSize, uEnv;
          varying vec2 vUv;
          ${BILLBOARD_VERT_PREFIX}
          void main(){
            vUv = uv;
            float sz = uFlareSize * (0.5 + 0.8 * uEnv);
            gl_Position = projectionMatrix * billboardMV(vec3(0.0, ${params.height.toFixed(2)}, 0.0), position.xy * sz);
          }
        `,
				fragment: `
          uniform vec3 uShadow, uMid, uHigh;
          uniform float uEnv, uLook;
          varying vec2 vUv;
          ${PALETTE_COLOR_FRAG}
          void main(){
            vec2 d = (vUv - 0.5) * 2.0;
            float r = length(d);
            float m = exp(-r * r * 6.0);
            vec3 col = rampPalette(m, uShadow, uMid, uHigh);
            gl_FragColor = vec4(col * 1.4, sat(m * uEnv));
          }
        `
			});
			flareMesh = tracker.mesh("light-pulse-flare", geo, mat, 6);
		}
		return {
			update(t) {
				const st = timeState(t, ctx, params, "once");
				const peak = Math.max(.05, Math.min(.9, params.peakAt));
				const rise = smoothstep(0, peak, st.p);
				const fall = 1 - smoothstep(peak, 1, st.p);
				const flick = params.pulseHz > 0 ? .72 + .28 * Math.sin(st.t * params.pulseHz * Math.PI * 2) : 1;
				const env = rise * fall * flick;
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = env;
				if (flareMesh) flareMesh.visible = env > .005;
				ctx.emitLight({
					color: lightHex,
					position: [
						0,
						params.height,
						0
					],
					intensity: params.intensity * env,
					distance: params.distance
				});
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/atmosphere/postCue.js
defineBlock({
	...blockMeta("blk-post-cue"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const uniforms = {
			...paletteUniforms(ctx),
			uGlow: { value: params.markerGlow }
		};
		let marker = null;
		if (params.markerGlow > .01) {
			const geo = new T.PlaneGeometry(2, 2);
			const mat = makeBlockMaterial(ctx, {
				uniforms,
				vertex: `
          uniform float uEnv;
          varying vec2 vUv;
          ${BILLBOARD_VERT_PREFIX}
          void main(){
            vUv = uv;
            float sz = 0.75 * (0.4 + 0.8 * uEnv);
            gl_Position = projectionMatrix * billboardMV(vec3(0.0, 1.2, 0.0), position.xy * sz);
          }
        `,
				fragment: `
          uniform vec3 uShadow, uMid, uHigh;
          uniform float uEnv, uGlow, uLook;
          varying vec2 vUv;
          ${PALETTE_COLOR_FRAG}
          void main(){
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            float ring = exp(-pow((r - 0.6) * 8.0, 2.0)) + exp(-r * r * 7.0) * 0.6;
            vec3 col = rampPalette(ring, uShadow, uMid, uHigh);
            gl_FragColor = vec4(col, sat(ring * uGlow * uEnv));
          }
        `
			});
			marker = tracker.mesh("post-cue-marker", geo, mat, 6);
		}
		return {
			update(t) {
				const st = timeState(t, ctx, params, "once");
				const peak = Math.max(.05, Math.min(.9, params.peakAt));
				const env = smoothstep(0, peak, st.p) * (1 - smoothstep(peak, 1, st.p));
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = env;
				if (marker) marker.visible = env > .005;
				ctx.emitPost({
					whiteout: params.whiteout * env,
					bloomSpike: params.bloomSpike * env,
					exposureBoost: 1 + (params.exposureBoost - 1) * env
				});
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/prismatic/shared.js
const FRAG_COMMON = `
uniform vec3 uShadow;
uniform vec3 uMid;
uniform vec3 uHigh;
uniform float uTime;
uniform float uPhase;
uniform float uEnv;
uniform float uSeed;
uniform float uIntensity;
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vPos;
`;
function definePrismatic({ id, description, build }) {
	const spec = blockMeta(id);
	const params = {};
	for (const [key, { description: help, ...field }] of Object.entries(spec.params)) {
		if (field.enum) field.enum = field.enum.slice();
		params[key] = field;
	}
	const anchors = Object.fromEntries(Object.entries(spec.anchors).map(([key, point]) => [key, point.slice()]));
	defineBlock({
		...spec,
		description: description ?? spec.description,
		params,
		anchors,
		events: spec.events.map((event) => ({ ...event })),
		budgets: void 0,
		build
	});
}
//#endregion
//#region src/blocks/prismatic/auroraWeave.js
definePrismatic({
	id: "blk-aurora-weave",
	build(ctx, params) {
		const T = ctx.T, tr = createTracker(ctx);
		const count = Math.max(1, Math.min(8, Math.round((params.ribbonCount ?? 4) * (ctx.lod >= 2 ? .5 : 1))));
		const rad = params.radius ?? 2.2, h = params.height ?? 2.4, speed = params.waveSpeed ?? 1.2, irid = params.iridescence ?? .85;
		const segs = ctx.lod >= 2 ? 28 : 56;
		const u = paletteUniforms(ctx);
		u.uIrid = { value: irid };
		const meshes = [];
		for (let i = 0; i < count; i++) {
			const geo = new T.CylinderGeometry(rad * (.65 + .14 * i), rad * (.75 + .12 * i), h, segs, 8, true);
			const pos = geo.attributes.position;
			for (let k = 0; k < pos.count; k++) {
				const vx = pos.getX(k), vy = pos.getY(k), vz = pos.getZ(k);
				const fold = 1 + .16 * Math.sin(Math.atan2(vz, vx) * (3 + i) + vy * 1.4);
				pos.setXYZ(k, vx * fold, vy, vz * fold);
			}
			geo.computeVertexNormals();
			const mat = fxMaterial({
				uniforms: {
					...u,
					uIdx: { value: i }
				},
				vertexShader: `varying vec2 vUv;varying vec3 vNormalV;varying vec3 vPos;uniform float uTime;uniform float uIdx;void main(){vUv=uv;vPos=position;vec3 p=position;float a=atan(p.z,p.x);p.x+=0.14*sin(a*3.0+uTime*(1.1+0.2*uIdx)+p.y);p.z+=0.14*cos(a*3.0-uTime*0.9);vNormalV=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}`,
				fragmentShader: FRAG_COMMON + `uniform float uIrid;uniform float uIdx;
          void main(){
            float yFade=sin(3.14159*vUv.y);
            float seam=sin(vUv.x*6.28318*(3.0+uIdx)+uTime*1.8+sin(vUv.y*5.0-uTime));
            float w=0.5+0.5*seam;
            float spec=pow(w,2.2)*yFade;
            vec3 prism=0.5+0.5*cos(6.28318*(vUv.x*1.5+vUv.y*0.6+uTime*0.12+vec3(0.0,0.33,0.67)));
            vec3 base=mix(uMid,uHigh,smoothstep(0.25,0.9,w));
            vec3 col=mix(base,prism*uHigh*1.25,uIrid*0.55)*(0.45+spec*1.65)*uIntensity;
            float alpha=clamp(spec*yFade*uEnv*(0.52+0.3*w),0.0,0.95);
            gl_FragColor=vec4(col,alpha);
          }`,
				transparent: true,
				blending: T.AdditiveBlending,
				depthWrite: false,
				side: T.DoubleSide
			});
			const m = tr.mesh("aurora_ribbon_" + i, geo, mat, 2);
			m.position.y = h * .48 + i * .08;
			meshes.push(m);
		}
		return {
			update(t) {
				const s = timeState(t, ctx, params, "loop");
				u.uTime.value = s.t * speed;
				u.uPhase.value = s.p;
				u.uEnv.value = s.env;
				u.uIntensity.value = params.intensity ?? 1.5;
				for (let i = 0; i < meshes.length; i++) {
					meshes[i].material.uniforms.uTime.value = u.uTime.value;
					meshes[i].material.uniforms.uEnv.value = u.uEnv.value;
					meshes[i].material.uniforms.uIntensity.value = u.uIntensity.value;
					meshes[i].rotation.y = s.t * speed * (i % 2 ? .18 : -.24) + i * .7;
				}
			},
			dispose: () => tr.dispose()
		};
	}
});
//#endregion
//#region src/blocks/prismatic/orbitalHelix.js
definePrismatic({
	id: "blk-orbital-helix",
	description: "Twin counter-rotating luminous energy helices with trailing sparks and core mist inspired by AzureHelix.",
	build(ctx, params) {
		const T = ctx.T, tr = createTracker(ctx);
		const rad = params.radius ?? 1.4, h = params.height ?? 2.8, turns = params.turns ?? 1.8;
		const u = paletteUniforms(ctx);
		const segs = ctx.lod >= 2 ? 48 : 96;
		const buildCurve = (sign) => {
			const pts = [];
			for (let i = 0; i <= segs; i++) {
				const q = i / segs, ang = sign * q * Math.PI * 2 * turns;
				const r = rad * (.45 + .55 * Math.sin(Math.PI * q));
				pts.push(new T.Vector3(Math.cos(ang) * r, .2 + q * h, Math.sin(ang) * r));
			}
			return new T.TubeGeometry(new T.CatmullRomCurve3(pts), segs, .065, ctx.lod >= 2 ? 5 : 8, false);
		};
		const holder = new T.Group();
		tr.add(holder);
		for (const sign of [1, -1]) {
			const geo = buildCurve(sign);
			const mat = fxMaterial({
				uniforms: {
					...u,
					uSign: { value: sign }
				},
				vertexShader: `varying vec2 vUv;varying vec3 vNormalV;varying vec3 vPos;void main(){vUv=uv;vPos=position;vNormalV=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
				fragmentShader: FRAG_COMMON + `uniform float uSign;
          void main(){
            float endFade=sin(3.14159*vUv.x);
            float pulse=0.55+0.45*sin(vUv.x*18.0-uTime*5.0*uSign);
            vec3 c=uSign>0.0?mix(uMid,uHigh,pulse):mix(uShadow*2.0+uMid,uHigh,pulse*0.8);
            float a=clamp(endFade*pulse*uEnv,0.0,1.0);
            gl_FragColor=vec4(c*uIntensity*1.4,a);
          }`,
				transparent: true,
				blending: T.AdditiveBlending,
				depthWrite: false
			});
			tr.mesh(sign > 0 ? "helix_a" : "helix_b", geo, mat, 3, holder);
		}
		const dustN = Math.max(8, Math.round((params.sparkCount ?? 64) * (ctx.lod >= 2 ? .45 : 1)));
		const pPos = new Float32Array(dustN * 3), pGeo = new T.BufferGeometry();
		for (let i = 0; i < dustN; i++) {
			const q = i / dustN, ang = q * Math.PI * 6.2;
			const r = rad * (.35 + .7 * Math.sin(Math.PI * q));
			pPos[i * 3] = Math.cos(ang) * r;
			pPos[i * 3 + 1] = .2 + q * h;
			pPos[i * 3 + 2] = Math.sin(ang) * r;
		}
		pGeo.setAttribute("position", new T.BufferAttribute(pPos, 3));
		const pMat = new T.PointsMaterial({
			color: ctx.palette[2],
			size: .11,
			transparent: true,
			blending: T.AdditiveBlending,
			depthWrite: false
		});
		const pts = new T.Points(pGeo, pMat);
		tr.trackGeo(pGeo);
		tr.trackMat(pMat);
		holder.add(pts);
		return {
			update(t) {
				const s = timeState(t, ctx, params, "loop");
				holder.rotation.y = s.t * 1.65;
				for (const ch of holder.children) if (ch.material?.uniforms) {
					ch.material.uniforms.uTime.value = s.t;
					ch.material.uniforms.uEnv.value = s.env;
					ch.material.uniforms.uIntensity.value = params.intensity ?? 1.6;
				}
				pMat.opacity = clamp(.85 * s.env, 0, 1);
			},
			dispose: () => tr.dispose()
		};
	}
});
//#endregion
//#region src/blocks/prismatic/astralBloom.js
definePrismatic({
	id: "blk-astral-bloom",
	description: "Parametric multi-tier lotus petal surface with luminous vein filigree and pulsing astral star core.",
	build(ctx, params) {
		const T = ctx.T, tr = createTracker(ctx);
		const rad = params.radius ?? 2.1, lobes = clamp(Math.round(params.petals ?? 8), 4, 16), depth = params.cupDepth ?? .85;
		const segR = ctx.lod >= 2 ? 10 : 18, segA = ctx.lod >= 2 ? 48 : 96;
		const u = paletteUniforms(ctx);
		u.uLobes = { value: lobes };
		const holder = new T.Group();
		holder.position.y = 1.25;
		tr.add(holder);
		for (const tier of [0, 1]) {
			const geo = new T.RingGeometry(.06, rad * (tier ? .74 : 1), segA, segR);
			const pos = geo.attributes.position;
			for (let i = 0; i < pos.count; i++) {
				const x = pos.getX(i), y = pos.getY(i);
				const r = Math.hypot(x, y) / rad;
				const fold = Math.cos(lobes * (Math.atan2(y, x) + .38 * r) + tier * .35);
				const zCup = depth * (tier ? 1.15 : .78) * (r * r * (.65 + .42 * fold));
				pos.setXYZ(i, x, zCup, y);
			}
			geo.computeVertexNormals();
			const mat = fxMaterial({
				uniforms: {
					...u,
					uTier: { value: tier }
				},
				vertexShader: `varying vec2 vUv;varying vec3 vNormalV;varying vec3 vPos;void main(){vUv=uv;vPos=position;vNormalV=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
				fragmentShader: FRAG_COMMON + `uniform float uLobes;uniform float uTier;
          void main(){
            float r=length(vPos.xz)/2.2;
            float a=atan(vPos.z,vPos.x);
            float phase=uTime*1.4;
            float swirl=a+0.48*r+0.12*sin(phase-r*5.0);
            float petal=0.5+0.5*cos(uLobes*swirl+phase*(uTier>0.5?-1.0:1.0));
            float blade=0.22+0.68*pow(petal,0.62);
            float edge=r-blade*(0.92+0.06*sin(phase*2.0));
            float rim=exp(-48.0*abs(edge));
            float vein=exp(-28.0*abs(sin(uLobes*0.5*swirl+phase*0.5)))*smoothstep(0.08,0.28,r);
            float star=exp(-9.0*r)+exp(-65.0*min(abs(vPos.x),abs(vPos.z)))*exp(-2.2*r);
            float lum=(rim*1.2+vein*0.65+star*1.15+0.28*petal*smoothstep(1.0,0.2,r))*uIntensity;
            vec3 tint=mix(uMid,uHigh,clamp(rim+star*0.8,0.0,1.0));
            float alpha=clamp(lum*0.62*uEnv*smoothstep(1.18,0.55,r),0.0,0.96);
            gl_FragColor=vec4(tint*lum,alpha);
          }`,
				transparent: true,
				blending: T.AdditiveBlending,
				depthWrite: false,
				side: T.DoubleSide
			});
			tr.mesh("petal_tier_" + tier, geo, mat, 3 + tier, holder);
		}
		return {
			update(t) {
				const s = timeState(t, ctx, params, "loop");
				holder.rotation.y = s.t * (params.spin ?? .45);
				for (const m of holder.children) {
					m.material.uniforms.uTime.value = s.t;
					m.material.uniforms.uEnv.value = s.env;
					m.material.uniforms.uIntensity.value = params.intensity ?? 1.6;
				}
			},
			dispose: () => tr.dispose()
		};
	}
});
//#endregion
//#region src/blocks/prismatic/crystalVein.js
definePrismatic({
	id: "blk-crystal-vein",
	description: "Erupting faceted crystal spires with internal mineral veins and razor Fresnel specular edges.",
	build(ctx, params) {
		const T = ctx.T, tr = createTracker(ctx);
		const count = Math.max(4, Math.round((params.spireCount ?? 12) * (ctx.lod >= 2 ? .5 : 1)));
		const rad = params.radius ?? 1.8, h = params.height ?? 2.4;
		const u = paletteUniforms(ctx);
		const mat = fxMaterial({
			uniforms: { ...u },
			vertexShader: `varying vec2 vUv;varying vec3 vNormalV;varying vec3 vPos;void main(){vUv=uv;vPos=position;vNormalV=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
			fragmentShader: FRAG_COMMON + `
        void main(){
          float hNorm=clamp(vUv.y,0.0,1.0);
          float vein=0.35/(1.0+pow(24.0*(fract(vPos.x*2.4+vPos.y*1.7)-0.5),2.0));
          float fres=pow(1.0-abs(dot(normalize(vNormalV),vec3(0.0,0.0,1.0))),2.1);
          float gleam=sin(vPos.y*12.0-uTime*4.0)*0.5+0.5;
          vec3 body=mix(uShadow,uMid,hNorm*0.85);
          vec3 col=(body+uHigh*(fres*1.25+vein+0.25*gleam))*uIntensity;
          float a=clamp((0.48+fres*0.5+vein)*uEnv,0.0,0.96);
          gl_FragColor=vec4(col,a);
        }`,
			transparent: true,
			depthWrite: false,
			side: T.DoubleSide
		});
		const spikes = [];
		for (let i = 0; i < count; i++) {
			const ang = i / count * Math.PI * 2 + (ctx.seed + i) % 7 * .19;
			const dist = i === 0 ? 0 : rad * (.22 + .78 * (i * 37 % 19 / 19));
			const sh = h * (i === 0 ? 1.15 : .45 + .6 * (i * 53 % 17 / 17));
			const geo = new T.ConeGeometry(.18 + .14 * (i * 11 % 7 / 7), sh, 5, 1);
			geo.translate(0, sh * .5, 0);
			const m = tr.mesh("crystal_" + i, geo, mat, 2);
			m.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
			m.rotation.z = i === 0 ? 0 : (i % 2 ? 1 : -1) * (.18 + .25 * (i * 13 % 9 / 9));
			m.rotation.y = ang;
			spikes.push(m);
		}
		return {
			update(t) {
				const s = timeState(t, ctx, params, "once");
				const grow = clamp(s.p / .24, .01, 1);
				const retract = s.p > .82 ? clamp(1 - (s.p - .82) / .18, 0, 1) : 1;
				const sc = grow * retract;
				for (const sp of spikes) sp.scale.set(sc, sc, sc);
				u.uTime.value = s.t;
				u.uEnv.value = s.env * retract;
				u.uIntensity.value = params.intensity ?? 1.6;
			},
			dispose: () => tr.dispose()
		};
	}
});
//#endregion
//#region src/blocks/prismatic/solarLensing.js
definePrismatic({
	id: "blk-solar-lensing",
	description: "Gravitational black-hole Einstein-ring distortion with warped accretion bands and solar corona flare.",
	build(ctx, params) {
		const T = ctx.T, tr = createTracker(ctx);
		const rCore = params.coreRadius ?? .85, rRing = params.ringRadius ?? 2.8;
		const u = paletteUniforms(ctx);
		u.uDoppler = { value: params.dopplerBoost ?? 1.35 };
		const holder = new T.Group();
		holder.position.y = 1.65;
		tr.add(holder);
		const holeGeo = new T.SphereGeometry(rCore, ctx.lod >= 2 ? 16 : 32, ctx.lod >= 2 ? 12 : 24);
		const holeMat = makeBlockMaterial(ctx, {
			uniforms: { ...u },
			blending: T.NormalBlending,
			depthWrite: true,
			vertex: `varying vec2 vUv;varying vec3 vNormalV;varying vec3 vPos;void main(){vUv=uv;vPos=position;vNormalV=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
			fragment: FRAG_COMMON + `
        void main(){
          float ndv=abs(dot(normalize(vNormalV),vec3(0.0,0.0,1.0)));
          float fres=pow(1.0-ndv,4.2);
          float razor=pow(1.0-ndv,9.0);
          vec3 abyss=vec3(0.004,0.004,0.008);
          vec3 rim=mix(uHigh*1.6,vec3(1.0,0.99,1.0)*2.5,sat(razor*1.4));
          vec3 col=mix(abyss,rim*uIntensity,sat(fres*1.2))*uEnv;
          gl_FragColor=vec4(col,sat(0.98*uEnv));
        }`
		});
		tr.mesh("event_horizon", holeGeo, holeMat, 1, holder);
		const discGeo = new T.RingGeometry(rCore * 1.02, rRing, ctx.lod >= 2 ? 48 : 96, 6);
		discGeo.rotateX(-Math.PI * .42);
		const discMat = makeBlockMaterial(ctx, {
			uniforms: { ...u },
			vertex: `varying vec2 vUv;varying vec3 vNormalV;varying vec3 vPos;void main(){vUv=uv;vPos=position;vNormalV=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
			fragment: FRAG_COMMON + `uniform float uDoppler;
        void main(){
          float r=length(vPos.xz);
          float a=atan(vPos.z,vPos.x);
          float normR=clamp((r-0.85)/2.2,0.0,1.0);
          float swirlA=a+3.2/max(0.25,r)-uTime*2.8;
          float wave=smoothstep(0.22,0.92,0.5+0.5*sin(r*14.0-uTime*4.2+swirlA*3.0));
          float doppler=0.75+uDoppler*0.45*sin(a-0.4);
          float einstein=exp(-14.0*normR)*smoothstep(0.0,0.08,normR);
          float ringEdge=exp(-5.0*normR)*smoothstep(0.0,0.14,normR);
          vec3 darkWave=mix(uShadow*0.45,vec3(0.12,0.16,0.38),0.5);
          vec3 silverWave=mix(uHigh,vec3(0.96,0.98,1.0)*1.55,0.65);
          vec3 col=mix(darkWave,silverWave,sat(wave*0.78+einstein*0.95))*doppler*(0.75+1.5*ringEdge)*uIntensity;
          float alpha=clamp((ringEdge*0.92+0.32*wave*(1.0-normR)+einstein*0.65)*uEnv,0.0,0.98);
          gl_FragColor=vec4(col,alpha);
        }`
		});
		tr.mesh("accretion_disc", discGeo, discMat, 3, holder);
		const lensGeo = new T.TorusGeometry(rCore * 1.12, .06, 12, ctx.lod >= 2 ? 48 : 84);
		tr.mesh("einstein_lens", lensGeo, discMat, 4, holder);
		return {
			update(t) {
				const s = timeState(t, ctx, params, "loop");
				u.uTime.value = s.t;
				u.uEnv.value = s.env;
				u.uIntensity.value = params.intensity ?? 1.8;
				for (const ch of holder.children) if (ch.material?.uniforms) {
					ch.material.uniforms.uTime.value = u.uTime.value;
					ch.material.uniforms.uEnv.value = u.uEnv.value;
					ch.material.uniforms.uIntensity.value = u.uIntensity.value;
				}
				ctx.emitLight({
					color: ctx.palette[1],
					position: [
						0,
						1.65,
						0
					],
					intensity: (params.intensity ?? 1.8) * 2.4 * s.env,
					distance: 10
				});
				ctx.emitPost({
					bloomSpike: .55 * s.env,
					exposureBoost: 1 + .15 * s.env
				});
			},
			dispose: () => tr.dispose()
		};
	}
});
//#endregion
//#region src/blocks/prismatic/runeShell.js
definePrismatic({
	id: "blk-rune-shell",
	description: "Parametric 3D wrapped geometry shell (dome, cone, torus, lotus) with procedural glyph energy veins.",
	build(ctx, params) {
		const T = ctx.T, tr = createTracker(ctx);
		const shape = params.shape || "dome", rad = params.radius ?? 1.8, gScale = params.glyphScale ?? 8;
		const segs = ctx.lod >= 2 ? 24 : 48;
		let geo;
		if (shape === "cone") geo = new T.ConeGeometry(rad, rad * 1.6, segs, 8, true);
		else if (shape === "torus") geo = new T.TorusGeometry(rad * .82, rad * .28, 16, segs);
		else geo = new T.SphereGeometry(rad, segs, Math.max(10, segs >> 1), 0, Math.PI * 2, 0, Math.PI * .62);
		const u = paletteUniforms(ctx);
		u.uGlyph = { value: gScale };
		const mat = fxMaterial({
			uniforms: { ...u },
			vertexShader: `varying vec2 vUv;varying vec3 vNormalV;varying vec3 vPos;void main(){vUv=uv;vPos=position;vNormalV=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
			fragmentShader: FRAG_COMMON + `uniform float uGlyph;
        void main(){
          float fres=pow(1.0-abs(dot(normalize(vNormalV),vec3(0.0,0.0,1.0))),1.7);
          float ring=abs(sin(vUv.y*uGlyph*3.14159-uTime*1.8));
          float spoke=abs(sin(vUv.x*uGlyph*2.0*3.14159+uTime*0.9));
          float runeMask=exp(-12.0*ring)+0.85*exp(-18.0*spoke)*(0.5+0.5*sin(vUv.y*20.0));
          float scan=0.5+0.5*sin(vUv.y*8.0-uTime*4.0);
          vec3 col=mix(uMid,uHigh,clamp(runeMask+fres*0.7,0.0,1.0))*(0.55+scan*0.55)*uIntensity;
          float a=clamp((runeMask*0.78+fres*0.65)*uEnv,0.0,0.92);
          gl_FragColor=vec4(col,a);
        }`,
			transparent: true,
			blending: T.AdditiveBlending,
			depthWrite: false,
			side: T.DoubleSide
		});
		const m = tr.mesh("rune_shell", geo, mat, 3);
		m.position.y = shape === "torus" ? 1.4 : .25;
		return {
			update(t) {
				const s = timeState(t, ctx, params, "loop");
				u.uTime.value = s.t;
				u.uEnv.value = s.env;
				u.uIntensity.value = params.intensity ?? 1.5;
				m.rotation.y = s.t * .55;
			},
			dispose: () => tr.dispose()
		};
	}
});
//#endregion
//#region src/blocks/ground/groundWave.js
defineBlock({
	...blockMeta("blk-ground-wave"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const segR = Math.max(16, Math.round(48 * ctx.lodFactor));
		const segRad = Math.max(6, Math.round(14 * ctx.lodFactor));
		const uniforms = {
			...paletteUniforms(ctx),
			uMaxR: { value: params.maxRadius },
			uBand: { value: params.bandWidth },
			uHeight: { value: params.height },
			uLobes: { value: params.lobes }
		};
		uniforms.uIntensity.value = params.intensity;
		const ringGeo = new T.RingGeometry(.15, 1, segR, segRad).rotateX(-Math.PI * .5);
		const waveMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uPhase, uMaxR, uBand, uHeight, uLobes;
        varying vec2 vPosXZ;
        varying float vDist;
        void main(){
          float front = 0.25 + (uMaxR - 0.25) * (1.0 - pow(1.0 - sat(uPhase), 2.1));
          float r = length(position.xz);
          float a = atan(position.z, position.x);
          float lobe = 1.0 + 0.14 * sin(a * uLobes + uPhase * 4.0);
          float worldR = r * uMaxR * lobe;
          float dFront = abs(worldR - front) / max(0.1, uBand);
          float crest = exp(-dFront * dFront * 2.2);
          vDist = (worldR - front) / max(0.1, uBand);
          vec3 p = vec3(position.x * uMaxR * lobe, 0.04 + crest * uHeight * (1.0 - uPhase * 0.4), position.z * uMaxR * lobe);
          vPosXZ = p.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uTime, uPhase, uEnv, uIntensity, uLook, uSeed;
        varying vec2 vPosXZ;
        varying float vDist;
        ${PALETTE_COLOR_FRAG}
        void main(){
          float n = fbm(vPosXZ * 1.4 - normalize(vPosXZ + 0.001) * uTime * 2.0 + uSeed);
          float frontGlow = exp(-vDist * vDist * 2.8);
          float wake = smoothstep(-2.4, 0.15, vDist) * (1.0 - smoothstep(0.15, 0.85, vDist));
          float ragged = smoothstep(0.18, 0.85, wake * (0.65 + 0.65 * n));
          vec3 col = rampPalette(sat(frontGlow * 0.85 + n * 0.25), uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat((frontGlow * 0.8 + ragged * 0.7) * uEnv));
        }
      `
		});
		tracker.mesh("ground-wave", ringGeo, waveMat, 3);
		return {
			update(t, extra = {}) {
				const st = timeState(t, ctx, params, "once");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
				const radius = .25 + (params.maxRadius - .25) * (1 - (1 - st.p) ** 2.1);
				extra.mist?.wave(ctx.group, radius, st.env * Math.min(1, params.intensity));
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/ground/groundCrack.js
defineBlock({
	...blockMeta("blk-ground-crack"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const rng = ctx.jumpRng(201);
		const branches = Math.max(3, Math.round(params.branches * ctx.lodFactor));
		const segs = Math.max(8, Math.round(20 * ctx.lodFactor));
		const pos = [], uv = [];
		const indices = [];
		let vOffset = 0;
		for (let b = 0; b < branches; b++) {
			const baseA = b / branches * Math.PI * 2 + (rng() - .5) * .38;
			const reach = params.radius * (.65 + .35 * rng());
			let x = 0, z = 0, a = baseA;
			for (let i = 0; i <= segs; i++) {
				const u = i / segs;
				const step = reach / segs;
				a += (rng() - .5) * .55;
				if (i > 0) {
					x += Math.cos(a) * step;
					z += Math.sin(a) * step;
				}
				const nx = -Math.sin(a), nz = Math.cos(a);
				const w = params.crackWidth * (1 - u * .72) * Math.min(1, u * 5 + .25);
				pos.push(x - nx * w, .04, z - nz * w, x + nx * w, .04, z + nz * w);
				uv.push(u, 0, u, 1);
			}
			indices.push(...ctx.geo.stripIndices(segs, vOffset));
			vOffset += (segs + 1) * 2;
		}
		const crackGeo = ctx.geo.buildGeometry({
			position: [pos, 3],
			uv: [uv, 2]
		}, indices);
		const uniforms = {
			...paletteUniforms(ctx),
			uHeat: { value: params.glowHeat },
			uFadeTail: { value: params.fadeTail ? 1 : 0 },
			uRadius: { value: params.radius }
		};
		uniforms.uIntensity.value = params.glowHeat;
		const crackMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        varying vec2 vUv;
        void main(){
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uTime, uPhase, uEnv, uIntensity, uLook, uFadeTail, uSeed;
        varying vec2 vUv;
        ${PALETTE_COLOR_FRAG}
        void main(){
          float etch = smoothstep(0.0, 0.35, uPhase) * 1.08;
          float reveal = 1.0 - smoothstep(etch - 0.08, etch, vUv.x);
          if(reveal <= 0.005) discard;
          float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
          float n = fbm(vec2(vUv.x * 10.0, vUv.y * 4.0) + uSeed);
          float fissure = pow(sat(across), 1.6);
          float pulse = 0.8 + 0.2 * sin(uTime * 4.5 - vUv.x * 8.0);
          float fade = uFadeTail > 0.5 ? uEnv : smoothstep(0.0, 0.08, uPhase);
          vec3 col = rampPalette(sat(fissure * 0.85 + n * 0.2), uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity * pulse, sat(fissure * reveal * fade));
        }
      `
		});
		tracker.mesh("ground-cracks", crackGeo, crackMat, 4);
		const scorchGeo = new T.PlaneGeometry(2, 2).rotateX(-Math.PI * .5);
		const scorchMat = makeBlockMaterial(ctx, {
			uniforms,
			blending: T.NormalBlending,
			vertex: `
        uniform float uRadius;
        varying vec2 vUv;
        void main(){
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * uRadius, 0.035, position.z * uRadius, 1.0);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uPhase, uEnv, uFadeTail, uSeed;
        varying vec2 vUv;
        void main(){
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if(r > 1.0) discard;
          float n = fbm(p * 4.0 + uSeed);
          float fade = uFadeTail > 0.5 ? uEnv : smoothstep(0.0, 0.1, uPhase);
          float alpha = exp(-r * r * 3.2) * (0.45 + 0.35 * n) * fade;
          gl_FragColor = vec4(uShadow * 0.25, sat(alpha));
        }
      `
		});
		tracker.mesh("ground-scorch", scorchGeo, scorchMat, 2);
		return {
			update(t) {
				const st = timeState(t, ctx, params, "once");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/ground/craterBurst.js
defineBlock({
	...blockMeta("blk-crater-burst"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const uniforms = {
			...paletteUniforms(ctx),
			uRadius: { value: params.radius },
			uBlastH: { value: params.blastHeight }
		};
		uniforms.uIntensity.value = params.intensity;
		const rimGeo = new T.PlaneGeometry(2, 2).rotateX(-Math.PI * .5);
		const rimMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uPhase, uRadius;
        varying vec2 vUv;
        void main(){
          vUv = uv;
          float r = uRadius * (0.45 + 0.65 * smoothstep(0.0, 0.22, uPhase));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * r, 0.04, position.z * r, 1.0);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uPhase, uEnv, uIntensity, uLook, uSeed;
        varying vec2 vUv;
        ${PALETTE_COLOR_FRAG}
        void main(){
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          if(r > 1.0) discard;
          float n = fbm(p * 5.0 + uSeed);
          float rim = exp(-pow((r - 0.72) * 8.0, 2.0));
          float core = exp(-r * r * 5.0) * (1.0 - smoothstep(0.25, 0.85, uPhase));
          vec3 col = rampPalette(sat(core + rim * 0.65 + n * 0.15), uShadow, uMid, uHigh);
          gl_FragColor = vec4(col * uIntensity, sat((rim * 0.8 + core) * uEnv));
        }
      `
		});
		tracker.mesh("crater-rim", rimGeo, rimMat, 3);
		const segs = Math.max(12, Math.round(28 * ctx.lodFactor));
		const colGeo = new T.CylinderGeometry(.95, .42, 1, segs, 8, true).translate(0, .5, 0);
		const colMat = makeBlockMaterial(ctx, {
			uniforms,
			vertex: `
        uniform float uPhase, uRadius, uBlastH;
        varying vec2 vUv;
        varying vec3 vNorm, vView;
        void main(){
          vUv = uv;
          float pop = smoothstep(0.0, 0.18, uPhase) * (1.0 - smoothstep(0.55, 0.96, uPhase));
          float rad = uRadius * 0.58 * (0.65 + 0.55 * pop);
          float h = uBlastH * smoothstep(0.0, 0.25, uPhase) * (1.0 - 0.35 * smoothstep(0.6, 1.0, uPhase));
          vec3 p = vec3(position.x * rad, position.y * h, position.z * rad);
          vNorm = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uTime, uPhase, uEnv, uIntensity, uLook, uSeed;
        varying vec2 vUv;
        varying vec3 vNorm, vView;
        ${PALETTE_COLOR_FRAG}
        void main(){
          float n = fbm(vec2(vUv.x * 6.0, vUv.y * 5.0 - uTime * 5.0) + uSeed);
          float vFade = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.6, 1.0, vUv.y));
          float heat = sat((1.0 - vUv.y * 0.65) + n * 0.25);
          vec3 col = rampPalette(heat, uShadow, uMid, uHigh);
          float alpha = vFade * smoothstep(0.2, 0.85, n + 0.3) * (1.0 - smoothstep(0.5, 0.95, uPhase)) * uEnv;
          gl_FragColor = vec4(col * uIntensity, sat(alpha));
        }
      `
		});
		tracker.mesh("crater-blast-column", colGeo, colMat, 5);
		const rockCount = Math.max(4, Math.round(params.rockCount * ctx.lodFactor));
		const baseRock = createShardBase(ctx, 1.2, 211);
		const seeds = ctx.geo.seededArray(rockCount, 4, ctx.jumpRng(213));
		const rockGeo = ctx.geo.instancedFromOwned(baseRock, rockCount, { aSeed: [seeds, 4] });
		const rockMat = makeBlockMaterial(ctx, {
			uniforms,
			blending: T.NormalBlending,
			depthWrite: true,
			vertex: `
        uniform float uTime, uPhase, uRadius, uBlastH;
        attribute vec4 aSeed;
        varying vec3 vNorm;
        varying float vHeat;
        void main(){
          float a = aSeed.x * 6.2831853;
          float t = uTime;
          float vRad = uRadius * (0.7 + 1.2 * aSeed.y);
          float vUp = uBlastH * (1.2 + 1.1 * aSeed.z);
          float spin = t * (3.0 + 5.0 * aSeed.w);
          float c = cos(spin), s = sin(spin);
          float sz = (0.12 + 0.16 * aSeed.w) * (1.0 - smoothstep(0.75, 1.0, uPhase));
          vec3 lp = position * sz;
          lp = vec3(lp.x * c - lp.y * s, lp.x * s + lp.y * c, lp.z);
          vec3 center = vec3(cos(a) * vRad * t, max(0.08, vUp * t - 4.9 * t * t), sin(a) * vRad * t);
          vNorm = normalize(normalMatrix * normal);
          vHeat = 1.0 - smoothstep(0.15, 0.75, uPhase);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(center + lp, 1.0);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uEnv, uLook;
        varying vec3 vNorm;
        varying float vHeat;
        ${PALETTE_COLOR_FRAG}
        void main(){
          float ndl = sat(dot(normalize(vNorm), normalize(vec3(-0.4, 0.85, 0.4))) * 0.6 + 0.4);
          vec3 rock = mix(uShadow * 0.45, uMid * 0.65, ndl) + uHigh * vHeat * 0.45;
          gl_FragColor = vec4(rock, sat(uEnv));
        }
      `
		});
		tracker.mesh("crater-rocks", rockGeo, rockMat, 4);
		const lightHex = "#" + new T.Color(ctx.palette[2]).getHexString();
		return {
			update(t) {
				const st = timeState(t, ctx, params, "once");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
				const flash = smoothstep(.02, .12, st.p) * (1 - smoothstep(.2, .8, st.p));
				if (flash > .01) ctx.emitLight({
					color: lightHex,
					position: [
						0,
						1.1,
						0
					],
					intensity: 6.5 * flash,
					distance: 10
				});
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/blocks/ground/fractureDebris.js
defineBlock({
	...blockMeta("blk-fracture-debris"),
	build(ctx, params) {
		const tracker = createTracker(ctx);
		const T = ctx.T;
		const count = Math.max(4, Math.round(params.count * ctx.lodFactor));
		const baseShard = createShardBase(ctx, 1.4, 221);
		const seeds = ctx.geo.seededArray(count, 4, ctx.jumpRng(223));
		const geo = ctx.geo.instancedFromOwned(baseShard, count, { aSeed: [seeds, 4] });
		const uniforms = {
			...paletteUniforms(ctx),
			uRadius: { value: params.radius },
			uBlast: { value: params.blastSpeed },
			uLevitate: { value: params.levitate },
			uSize: { value: params.shardSize },
			uSpin: { value: params.spinRate },
			uGravity: { value: -9.81 },
			uVortexPos: { value: new T.Vector3(0, 1.5, 0) },
			uVortexStrength: { value: 0 }
		};
		const mat = makeBlockMaterial(ctx, {
			uniforms,
			blending: T.NormalBlending,
			depthWrite: true,
			vertex: `
        uniform float uTime, uPhase, uRadius, uBlast, uLevitate, uSize, uSpin, uGravity, uVortexStrength;
        uniform vec3 uVortexPos;
        attribute vec4 aSeed;
        varying vec3 vNorm;
        varying float vRim;
        void main(){
          float a = aSeed.x * 6.2831853;
          float r0 = uRadius * (0.2 + 0.8 * aSeed.y);
          vec3 p0 = vec3(cos(a) * r0, 0.15 + 0.4 * aSeed.z, sin(a) * r0);
          vec3 dir = normalize(vec3(cos(a), 0.7 + 0.9 * aSeed.w, sin(a)));
          float t = uTime;
          // Ballistic path
          vec3 pBall = p0 + dir * (uBlast * (0.5 + 0.6 * aSeed.z)) * t + vec3(0.0, 0.5 * uGravity * t * t, 0.0);
          if(pBall.y < 0.08) pBall.y = 0.08;
          // Levitated / vortex orbital path
          float isLev = step(aSeed.w, uLevitate + clamp(uVortexStrength * 0.25, 0.0, 0.75));
          float orbitA = a + t * (1.2 + uVortexStrength * 0.8);
          float orbitR = mix(r0, max(0.35, r0 * 0.65), smoothstep(0.0, 0.6, uPhase));
          vec3 pOrbit = uVortexPos + vec3(cos(orbitA) * orbitR, (aSeed.z - 0.3) * 1.4 + sin(t * 2.2 + aSeed.x * 8.0) * 0.25, sin(orbitA) * orbitR);
          vec3 center = mix(pBall, pOrbit, isLev);
          float ang = t * uSpin * (0.5 + aSeed.y);
          float c = cos(ang), s = sin(ang);
          float sz = uSize * (0.65 + 0.7 * aSeed.z) * (1.0 - smoothstep(0.84, 1.0, uPhase));
          vec3 lp = position * sz;
          lp = vec3(lp.x * c - lp.z * s, lp.y, lp.x * s + lp.z * c);
          vNorm = normalize(normalMatrix * normal);
          vRim = isLev;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(center + lp, 1.0);
        }
      `,
			fragment: `
        uniform vec3 uShadow, uMid, uHigh;
        uniform float uEnv, uLook;
        varying vec3 vNorm;
        varying float vRim;
        ${PALETTE_COLOR_FRAG}
        void main(){
          float ndl = sat(dot(normalize(vNorm), normalize(vec3(-0.35, 0.85, 0.45))) * 0.65 + 0.35);
          vec3 col = mix(uShadow * 0.55, uMid, ndl) + uHigh * (0.15 + 0.35 * vRim);
          gl_FragColor = vec4(col, sat(uEnv));
        }
      `
		});
		tracker.mesh("fracture-debris", geo, mat, 4);
		const sample = fieldProbe(ctx, .8);
		return {
			update(t) {
				const st = timeState(t, ctx, params, "once");
				uniforms.uTime.value = st.t;
				uniforms.uPhase.value = st.p;
				uniforms.uEnv.value = st.env;
				const f = sample();
				uniforms.uGravity.value = f.gravity?.[1] ?? -9.81;
				if (f.vortex) {
					const vp = f.vortex.position ?? [
						0,
						1.5,
						0
					];
					uniforms.uVortexPos.value.set(vp[0], vp[1], vp[2]);
					uniforms.uVortexStrength.value = f.vortex.strength ?? 1;
				} else uniforms.uVortexStrength.value = 0;
			},
			dispose: () => tracker.dispose()
		};
	}
});
//#endregion
//#region src/packs/atelier/index.js
function mountLayer(parent, r, blockId, params, { windowAt = [0, 1], palette = r.colors, offsetY = 0, seedBump = 0 } = {}) {
	const holder = new T.Group();
	holder.name = blockId + "-layer";
	holder.position.y = offsetY;
	parent.add(holder);
	const fullDur = Math.max(.1, r.duration || 3.6);
	const subDur = fullDur * Math.max(.05, windowAt[1] - windowAt[0]);
	const ctx = createBlockContext({
		group: holder,
		palette,
		seed: (r.seed ?? r.id) + seedBump >>> 0,
		lod: r.quality === "eco" ? Math.max(2, r.lod | 0) : r.lod | 0,
		style: r.style ?? "cinematic",
		size: r.size ?? 1,
		scale: r.scale ?? 1,
		duration: subDur
	});
	ctx.loop = Boolean(r.loop);
	const inst = blockBuilderOf(blockId)(ctx, {
		...defaultsForBlock(blockId),
		...params
	});
	return {
		tick(time, wx, wz) {
			const p = r.loop ? time / fullDur % 1 : Math.max(0, Math.min(1, time / fullDur));
			if (!r.loop && (p < windowAt[0] || p > windowAt[1])) {
				holder.visible = false;
				return;
			}
			holder.visible = true;
			const localT = r.loop ? time : Math.max(0, (p - windowAt[0]) * fullDur);
			inst.update(localT, {
				wx,
				wz,
				t: localT,
				duration: subDur
			});
		},
		dispose() {
			inst.dispose?.();
			holder.removeFromParent();
		}
	};
}
function atelier(group, r) {
	const span = r.weaveSpan ?? 1;
	const drive = r.harmonicDrive ?? 1;
	const layers = [];
	if (r.variant === 0) {
		layers.push(mountLayer(group, r, "blk-aether-loom", {
			stitchCount: 8,
			radius: 1.55 * span,
			harmonics: Math.max(1, Math.round(3 * drive)),
			snapAt: .74,
			intensity: 1.95
		}, { seedBump: 11 }));
		layers.push(mountLayer(group, r, "blk-runic-ring", {
			radius: 1.72 * span,
			stackCount: 2,
			stackSpacing: 2.12,
			spinSpeed: .85 * drive,
			glyphDensity: 18,
			intensity: .82
		}, {
			windowAt: [.04, .86],
			offsetY: .22,
			seedBump: 23
		}));
		layers.push(mountLayer(group, r, "blk-spark-burst", {
			count: 48,
			speed: 5.8,
			spread: 1.45 * span,
			sparkSize: .16,
			intensity: 1.75
		}, {
			windowAt: [.72, 1],
			offsetY: 1.3,
			seedBump: 37
		}));
	} else if (r.variant === 1) {
		layers.push(mountLayer(group, r, "blk-chrono-astrolabe", {
			radius: 1.95 * span,
			shardCount: 64,
			freezeAt: .26,
			rewindAt: .7,
			dispersion: 1.25 * drive,
			intensity: 1.85
		}, { seedBump: 41 }));
		layers.push(mountLayer(group, r, "blk-orbital-helix", {
			radius: 1.55 * span,
			height: 2.4,
			turns: 1.4,
			sparkCount: 48,
			intensity: .72
		}, {
			windowAt: [0, .95],
			palette: [
				"#07122b",
				"#2268b8",
				"#9be8ff"
			],
			offsetY: .2,
			seedBump: 53
		}));
		layers.push(mountLayer(group, r, "blk-shockwave-ring", {
			maxRadius: 3.1 * span,
			tubeRadius: .045,
			tiltX: 78,
			tiltZ: -14,
			intensity: 1.45
		}, {
			windowAt: [.88, 1],
			offsetY: 1.42,
			seedBump: 67
		}));
	} else if (r.variant === 2) {
		layers.push(mountLayer(group, r, "blk-mycelium-bloom", {
			radius: 2.15 * span,
			capCount: 11,
			sporeCount: 44,
			pulseRate: 1.25 * drive,
			clearCenter: 0,
			intensity: 1.75
		}, { seedBump: 71 }));
		layers.push(mountLayer(group, r, "blk-dust-shaft", {
			radius: 1.85 * span,
			height: 3.6,
			tilt: 16,
			moteCount: 28,
			intensity: .32
		}, {
			palette: [
				"#04181e",
				"#148f7c",
				"#d4fff0"
			],
			seedBump: 83
		}));
	} else {
		layers.push(mountLayer(group, r, "blk-ferro-crucible", {
			coreRadius: .84 * span,
			spikeGain: .74 * drive,
			spikeFreq: 6,
			eruptAt: .56,
			sparkCount: 84,
			intensity: 2.05
		}, { seedBump: 97 }));
		layers.push(mountLayer(group, r, "blk-ground-crack", {
			radius: 2.55 * span,
			branches: 7,
			crackWidth: .13,
			glowHeat: 1.65
		}, {
			windowAt: [.54, 1],
			seedBump: 109
		}));
		layers.push(mountLayer(group, r, "blk-ground-wave", {
			maxRadius: 3.2 * span,
			bandWidth: .42,
			height: .32,
			lobes: 6,
			intensity: 1.35
		}, {
			windowAt: [.55, .96],
			seedBump: 127
		}));
	}
	const tick = (time, wx = 0, wz = 0) => {
		for (let i = 0; i < layers.length; i++) layers[i].tick(time, wx, wz);
	};
	tick.dispose = () => {
		for (let i = 0; i < layers.length; i++) layers[i].dispose();
	};
	return tick;
}
//#endregion
//#region src/packs/atelier/runtime.js
var runtime_default = definePackRuntime({
	key: "atelier",
	kinds: [defineRuntime({
		kind: "atelier",
		render: atelier,
		flat: drawAtelier,
		camera: atelierCamera,
		look: {
			glow: 2,
			light: 6
		},
		loopRestart: true
	})]
});
//#endregion
export { runtime_default as default };
