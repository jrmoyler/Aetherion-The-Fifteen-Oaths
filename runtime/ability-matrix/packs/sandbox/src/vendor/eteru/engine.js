/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { t as applyPlayEnvelope } from "./material.js";
import { _ as sharedLayers, a as defineKind, f as kindOf, g as runtimeReady, h as runtimeOf, n as allPacks, o as definePack, p as register, r as cameraOf, u as fallbackRuntime } from "./registry.js";
import { i as spellSchedule, n as gateContact, r as pyreHold, t as chainDelay } from "./flames.js";
import { a as pair, c as select, i as hint, l as studyClip, o as portalRows, s as range, u as when } from "./mini.js";
import { a as formations, c as targets, i as fieldTypes, n as arsenalDefaults, o as payloadTypes, r as combinedCatalog, s as releases, t as arrowTypes } from "./catalog.js";
import { r as scaleOffsetHsl } from "./color.js";
import { n as jumpGenerator } from "./rng.js";
import { a as riftCatalog, c as bladeCatalog, i as empowerCatalog, l as bladeContacts, n as cataclysmClock, o as tracksCatalog, r as elementalCatalog, s as volleyCatalog, t as cataclysmCatalog } from "./catalog2.js";
import { a as shotPlan, i as planIntegrity, o as geometryStyle, r as integrityAt, s as isToon } from "./plan.js";
import { i as hasTarget, r as guided, t as blades$1 } from "./ballistics.js";
import { n as vaultHits, r as vaultPhases } from "./score.js";
import { t as gestureWindows } from "./spiritTechniques.js";
import { n as spiritCatalog } from "./catalog3.js";
import { t as biomeCatalog } from "./catalog4.js";
import { n as frontierScore, t as forceStage } from "./forceScore.js";
import { t as celestiaCatalog } from "./catalog5.js";
import { t as mythosCatalog } from "./catalog6.js";
import { n as gestureCatalog, t as gestureBeatWindows } from "./catalog7.js";
import { t as pyreCatalog } from "./catalog8.js";
import { n as prismScore, t as prismCatalog } from "./catalog9.js";
import { n as psycheScore, t as psycheCatalog } from "./catalog10.js";
import { t as ritualCatalog } from "./catalog11.js";
import { t as babylonCatalog } from "./catalog12.js";
import { n as flights$1 } from "./motion.js";
import { t as aureoleCatalog } from "./catalog13.js";
import { t as currentCatalog } from "./catalog14.js";
import { r as electricCatalog } from "./catalog15.js";
import { n as pack_default$34 } from "./pack.js";
import { r as pack_default$35 } from "./pack2.js";
import { n as species } from "./species.js";
import { n as onRoll, r as sourceSeconds, t as inSource } from "./retime.js";
import { n as installSoftParticles } from "./particleDepth.js";
import { t as disposeTree } from "./dispose.js";
import * as T from "three";
import { TextureUtils } from "three";
//#region src/effects/classic/period.js
function classicHash(seed, n) {
	const value = Math.sin(68.138 * n + seed * .671) * 31337.375;
	return value - Math.floor(value);
}
const quake$1 = () => 3.66;
const growth = () => 1 / .18;
const shock = (e) => e.longNova ? 3.1 : 2.13;
const wind = (e, loop) => loop ? 5 : e.gustSnap ? .84 : 2;
const sparks$1 = (_e, loop) => loop ? 4 : .92;
const slashTime = (e, seed) => e.slowSlash ? 1.74 : 1.28 + classicHash(seed, 22) * .39;
const projectileTime = (_e, seed) => 2.32 + classicHash(seed, 47) * .44;
const paths = /* @__PURE__ */ new Map([["slash", slashTime], ["projectile", projectileTime]]);
const primary = new Map(Object.entries({
	meteor: (_e, _loop, _classic, seed) => 1.39 + classicHash(seed, 23),
	nova: shock,
	implosion: shock,
	quake: quake$1,
	crack: quake$1,
	shield: () => 1 / .41,
	crystals: growth,
	vines: growth,
	wall: growth,
	steps: () => 1 / .36,
	shards: (e) => e.shardDrift ? 1 / .19 : 1 / .64,
	splash: (e, _loop, classic) => classic ? 1 / .79 : 1 / (e.highSplash ? .56 : .71),
	ripple: () => 1 / .61,
	wave: (_e, _loop, classic) => classic ? 1 / .47 : 2 * Math.PI / 1.74,
	burst: (e, _loop, classic) => classic ? 1 / .67 : e.gunshotBurst ? 1.7 : e.chainBurst ? 1.48 : 2.86,
	dust: (e, _loop, classic) => e.sandstorm ? 1 / .224 : classic ? 1 / .75 : 1 / .57,
	sparks: (e) => e.strikeSparks ? 1 / 1.29 : void 0,
	bolt: (e, loop, classic) => classic ? 6 / 7 : (e.boltCycles ?? (loop ? 8 : 4)) / 3.85,
	portal: (_e, _loop, classic) => classic ? 3.8 : 1 / .284,
	orb: (e) => e.fastOrb ? 1 / .43 : 1 / .41,
	beam: (e) => e.pulsingBeam ? 2 * Math.PI / 3.1 : void 0
}));
const ambient = new Map(Object.entries({
	smoke: () => 1 / .224,
	wind,
	leaves: wind,
	trail: (e, loop) => loop ? 4 : e.dashTrail ? .72 : 2 * Math.PI / 3,
	stars: sparks$1,
	sparks: sparks$1,
	heal: () => 2.3,
	vortex: (_e, loop) => loop ? 6 : 3.6
}));
function period(e, loop) {
	const { kind, seed = e.id } = e;
	const classic = e.style === "stylized" || e.style === "toon" || e.style === "cartoon";
	const path = e.slashTrail ? slashTime : paths.get(kind) ?? (e.projectileTrail ? projectileTime : null);
	if (path) return path(e, seed);
	const duration = primary.get(kind)?.(e, loop, classic, seed);
	if (duration !== void 0) return duration;
	if (e.runeGrow) return 3.7;
	return ambient.get(kind)?.(e, loop) ?? (e.epicPeriod ? 4.5 : loop ? 5 : 2.4);
}
//#endregion
//#region src/engine/events/kit.js
const decay = {
	cut: .16,
	impact: .22,
	blast: .36,
	wave: .34,
	quake: .4,
	splash: .25
};
const contact = (at, type, power, span, x = 0, y = 0) => ({
	at,
	type,
	power,
	span,
	x,
	y
});
function cue(at, type, power, x = 0, y = 0) {
	return {
		at,
		type,
		power: Math.min(1.5, power),
		span: decay[type] * (.7 + .3 * power),
		x,
		y
	};
}
function foldCues(s, cues) {
	const result = [];
	for (const c of cues.sort((a, b) => a.at - b.at)) {
		const prev = result.at(-1);
		if (prev && (c.at - prev.at) * s.duration < .195) {
			if (c.power > prev.power) result[result.length - 1] = c;
		} else result.push(c);
	}
	return result;
}
function phrases(windows, table, shift = 0) {
	const cues = [];
	for (const { start, span, shape, rotation = 0 } of windows) {
		const gesture = table[shape];
		if (!gesture) continue;
		const [delay, type, power, x = 0, y = 0] = gesture;
		const a = rotation * Math.PI / 180;
		const at = start + span * delay + shift;
		cues.push(cue(at, type, power, x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)));
	}
	return cues;
}
const limit = (x) => Math.min(1, Math.max(-1, x));
function forces(s) {
	const events = [];
	const add = (at, type, amount, x = 0, y = 0) => {
		if (!(at > 0 && at < 1) || amount < .2) return;
		const power = Math.min(1.5, amount);
		events.push({
			at,
			type,
			power,
			span: decay[type] * (.7 + .3 * power),
			x: limit(x),
			y: limit(y)
		});
	};
	const beats = (gap) => {
		const selected = [];
		for (const event of events.sort((a, b) => b.power - a.power)) {
			const near = selected.find((e) => Math.abs(e.at - event.at) * (s.duration || 3) < gap);
			if (!near) selected.push(event);
			else if (Math.abs(near.at - event.at) < .004) {
				near.x = (near.x + event.x) * .5;
				near.y = (near.y + event.y) * .5;
			}
		}
		return selected.sort((a, b) => a.at - b.at);
	};
	return {
		add,
		beats
	};
}
const classicLook = (s) => s.style === "stylized" || s.style === "toon" || s.style === "cartoon";
//#endregion
//#region src/effects/classic/contacts.js
function bolt(s) {
	if (s.loop || s.quietBolt) return [];
	const { id, seed = id } = s, classic = classicLook(s);
	const horizontal = !!s.horizontalBolt, strong = !!s.strongBolt;
	const duration = s.duration || 1;
	const hz = classic ? 7 : 3.85 * (s.style === "natural" ? .81 : 1);
	const shift = classic ? 0 : seed * .013, flashes = [];
	for (let i = Math.ceil(shift); i < shift + duration * hz; i++) {
		const at = (i - shift) / (duration * hz);
		if (at < .038 || at > .85) continue;
		const h = Math.sin(68.138 * (i + 8) + seed * .671) * 31337.375;
		const relative = classic ? .61 + .39 * (h - Math.floor(h)) : .82 + .18 * Math.cos(5.7 * at * duration * (s.style === "natural" ? .81 : 1));
		flashes.push(contact(at, "impact", relative * (strong ? .96 : horizontal ? .43 : .69), strong ? .31 : .21, horizontal ? 1 : .05, horizontal ? .04 : -1));
	}
	const selected = [];
	for (const e of flashes.sort((a, b) => b.power - a.power)) {
		if (selected.every((q) => Math.abs(q.at - e.at) * duration > .4)) selected.push(e);
		if (selected.length === (s.boltContacts ?? (duration > 1 ? 2 : 1))) break;
	}
	return selected.sort((a, b) => a.at - b.at);
}
const laser = (s) => !s.loop && s.strikeAt != null ? [contact(s.strikeAt, s.strikeType ?? "impact", .48, .26, .96, .16)] : [];
const orb = (s) => !s.loop && s.strikeAt != null ? [contact(s.strikeAt, "blast", .62, .31, .17, .89)] : [];
const portal = (s) => !s.loop && s.strikeAt != null ? [contact(s.strikeAt, "cut", .43, .22, .41, .88)] : [];
const beam = (s) => !s.loop && s.strikeAt != null ? [contact(s.strikeAt, "blast", .64, .33, 0, 1)] : [];
function slash(s) {
	if (s.loop || s.quietSlash) return [];
	const heavy = !!s.heavySlash;
	const first = contact(.096, "cut", heavy ? .66 : .39, heavy ? .24 : .17, s.verticalSlash ? 0 : .89, s.verticalSlash ? -1 : .43);
	if (s.crossSlash) return [first, contact(.26, "cut", .43, .17, .82, -.56)];
	if (s.flurrySlash) return [
		first,
		contact(.424, "cut", .48, .18, -.9, .26),
		contact(.752, "cut", .59, .23, .62, -.69)
	];
	return [first];
}
function meteor(s) {
	if (s.loop) return [];
	if (s.ringMeteor) return [contact(.326, "impact", .81, .38, .06, -1)];
	if (s.tripleMeteor) return [
		.174,
		.41,
		.792
	].map((at, i) => contact(at, "impact", s.heavyTripleMeteor ? .63 : .43, .24, [
		.32,
		0,
		-.32
	][i], -1));
	return [contact(.41, "impact", s.heavyMeteor ? 1.09 : .78, .41, .21, -.98)];
}
function projectile(s) {
	if (s.loop) return [];
	if (s.reboundPath) return [contact(2 / 3 - .47, "impact", .41, .2, .53, -.85), contact(.8633333333333333, "impact", .27, .15, -.38, -.88)];
	if (s.earlyContact) return [contact(.42, s.contactType ?? "impact", s.heavyContact ? .72 : .46, .28, .92, -.39)];
	return [];
}
const nova = (s) => !s.loop && !s.quietNova ? [contact(.8, "blast", s.heavyNova ? 1.21 : .63, .37, .11, .89)] : [];
const implosion = (s) => !s.loop && s.implosionImpact ? [contact(.787, "impact", .75, .31, .03, -.83)] : [];
const quake = (s) => s.loop ? [] : [contact(.803, "quake", s.heavyQuake ? 1.03 : .78, .52, .09, -.98)];
const crack = (s) => !s.loop && !s.quietCrack ? [contact(.803, "quake", s.heavyCrack ? .71 : .38, .31, .38, -.72)] : [];
function wave(s) {
	const classic = classicLook(s);
	if (s.calmWave) return [];
	const epic = !!s.epicWave;
	const power = epic ? 1.06 : s.wavePower ?? .44;
	if (classic) return [contact(.44, "wave", power, .43, .98, .18)];
	return [contact(.49, "wave", power * .68, .55, -.33, .75), contact(.68, epic ? "impact" : "splash", power, .49, .42, -.86)];
}
function splash(s) {
	const classic = classicLook(s);
	if (s.slashSplash) return [contact(.12, "cut", s.heavySlashSplash ? .53 : .3, .18, .93, .29)];
	if (!s.splashImpact) return [];
	const heavy = !!s.heavySplash;
	const impact = contact(.09, s.blastSplash ? "blast" : "splash", heavy ? .7 : s.lightSplash ? .2 : .43, .32, .1, .96);
	return heavy ? [impact, contact(classic ? .78 : .836, "splash", .28, .19, .33, -.74)] : [impact];
}
const ripple = (s) => s.rippleWave ? [contact(.085, "wave", s.heavyRipple ? .57 : .33, .31, .23, .68)] : [];
const fountain = (s) => !s.loop && s.fountainBlast ? [contact(.057, "blast", s.heavyFountain ? .84 : .43, .36, .19, .87)] : [];
const waterfall = (s) => s.waterfallSplash ? [contact(.058, "splash", .54, .44, .2, .9)] : [];
function burst(s) {
	if (s.loop || s.quietBurst) return [];
	const classic = classicLook(s);
	const peak = classic ? .082 : .038;
	if (s.chainBurst) return [
		0,
		1,
		2
	].map((i) => contact(peak + i * (classic ? .15 : chainDelay), "blast", [
		.81,
		.94,
		1.08
	][i], .23, i - 1, .61));
	if (s.heavyBurst) return [contact(peak, s.quakeBurst ? "quake" : "blast", s.megaBurst ? 1.31 : 1.04, .38, .16, .84)];
	return [contact(peak, "impact", .46, .17, .31, .52)];
}
const sparks = (s) => !s.loop && s.steelSparks ? [contact(classicLook(s) ? .05 : .07, "impact", .24, .11, .73, .11)] : [];
const dust = (s) => !s.loop && s.landingDust ? [contact(.068, "impact", .19, .15, s.sideDust ? .92 : 0, -.74)] : [];
const classicContacts = {
	bolt,
	laser,
	orb,
	portal,
	beam,
	slash,
	meteor,
	projectile,
	nova,
	implosion,
	quake,
	crack,
	wave,
	splash,
	ripple,
	fountain,
	waterfall,
	burst,
	sparks,
	dust
};
//#endregion
//#region src/effects/classic/pack.js
const rows$5 = [[`dust splash ripple steps shards leaves sparks motes quake trail wind wave waterfall mist burst rain snow
  smoke vortex bolt beam rainbow aurora meteor projectile eclipse stars crack fireflies web fountain flame flag
  crystals slash aura runes orb vines implosion nova shield laser wall heal portal`, { period }]];
const set = (kinds, fields) => rows$5.push([kinds, fields]);
for (const [kind, contacts] of Object.entries(classicContacts)) set(kind, { contacts });
set("portal", { controls: {
	title: "Portal",
	fields: portalRows
} });
set("portal", { search: { families: ["gates"] } });
set("shield", { search: { families: ["bastion"] } });
set("bolt", { search: { families: ["electric"] } });
set("flame", { search: { families: ["fire"] } });
set("meteor", { score: { marks: (s) => s.loop ? null : [
	[0],
	[.17],
	[.37],
	[.83]
] } });
set("nova", { score: { marks: () => [
	[0],
	[.24],
	[.58],
	[.87]
] } });
set("quake", { score: { marks: () => [
	[0],
	[.3],
	[.58],
	[.89]
] } });
set("steps", { score: { ending: "The remaining prints fade from the surface." } });
set("projectile", { score: { ending: "The last trail thins and disappears." } });
set("meteor burst slash nova quake", { score: { trim: true } });
set("burst", { score: { debris: true } });
set("burst", { phases: [
	[0, "Ignition"],
	[.09, "Explosion"],
	[.31, "Shards"],
	[.65, "Smoke"]
] });
set("projectile", { phases: [
	[0, "Start"],
	[.18, "Flight"],
	[.66, "Impact"],
	[.83, "Trail"]
] });
set("meteor", { phases: [
	[0, "Ignition"],
	[.17, "Descent"],
	[.61, "Impact"],
	[.86, "Echo"]
] });
set("dust smoke", { controls: { measure: "plume" } });
set("splash ripple wave waterfall fountain", { controls: { measure: "water" } });
set("steps meteor projectile portal", { controls: { rigid: true } });
set("leaves motes wind mist rain snow stars fireflies orb", { controls: { measure: "field" } });
set("sparks burst flame", { controls: { measure: "fire" } });
set("trail slash", { controls: { measure: "sweep" } });
set("vortex", { controls: { measure: "vortex" } });
set("bolt beam laser wall", { controls: { measure: "discharge" } });
set("crystals aura runes vines heal", { controls: { measure: "aura" } });
set("shield", { controls: {
	rigid: true,
	steady: true
} });
set("steps", { normalize: (e) => {
	e.mods = [];
} });
set("flame", { normalize: (e) => {
	if (!e.keepMods) e.mods = e.mods.filter((k) => k !== "smoke" && k !== "sparks");
} });
set("shield", { normalize: (e) => {
	if (e.loop) e.shieldMode = "still";
} });
set("portal", { defaults: {
	realm: 2,
	depth: 1,
	aperture: 1
} });
set("dust shards", { search: { taxonomy: {
	type: "debris",
	role: "ambient",
	archetype: "debris-fracture"
} } });
set("splash ripple", { search: { taxonomy: {
	type: "splash",
	role: "feedback",
	archetype: "water-fluid"
} } });
set("steps", { search: { taxonomy: {
	type: "footstep",
	role: "movement",
	archetype: "aura-trail"
} } });
set("leaves rainbow aurora eclipse stars fireflies flag", { search: { taxonomy: {
	type: "environment",
	role: "environment",
	archetype: "weather-sky"
} } });
set("sparks flame", { search: { taxonomy: {
	type: "fire",
	role: "ambient",
	archetype: "fire-plume"
} } });
set("motes", { search: { taxonomy: {
	type: "aura",
	role: "ambient",
	archetype: "aura-trail"
} } });
set("quake", { search: { taxonomy: {
	type: "shockwave",
	role: "attack",
	archetype: "shockwave-ground"
} } });
set("trail", { search: { taxonomy: {
	type: "trail",
	role: "movement",
	archetype: "aura-trail"
} } });
set("wind", { search: { taxonomy: {
	type: "wind",
	role: "environment",
	archetype: "weather-sky"
} } });
set("wave waterfall fountain", { search: { taxonomy: {
	type: "water-flow",
	role: "environment",
	archetype: "water-fluid"
} } });
set("mist smoke", { search: { taxonomy: {
	type: "smoke",
	role: "ambient",
	archetype: "fire-plume"
} } });
set("burst implosion nova", { search: { taxonomy: {
	type: "explosion",
	role: "attack",
	archetype: "burst-explosion"
} } });
set("rain snow", { search: { taxonomy: {
	type: "weather",
	role: "environment",
	archetype: "weather-sky"
} } });
set("vortex", { search: { taxonomy: {
	type: "wind",
	role: "environment",
	archetype: "vortex-gravity"
} } });
set("bolt", { search: { taxonomy: {
	type: "lightning",
	role: "attack",
	archetype: "lightning-arc"
} } });
set("beam laser", { search: { taxonomy: {
	type: "beam",
	role: "attack",
	archetype: "beam-ray"
} } });
set("meteor projectile", { search: { taxonomy: {
	type: "projectile",
	role: "attack",
	archetype: "projectile-volley"
} } });
set("crack", { search: { taxonomy: {
	type: "ground-mark",
	role: "feedback",
	archetype: "shockwave-ground"
} } });
set("web runes", { search: { taxonomy: {
	type: "seal",
	role: "support",
	archetype: "rune-seal"
} } });
set("crystals", { search: { taxonomy: {
	type: "crystal",
	role: "environment",
	archetype: "debris-fracture"
} } });
set("slash", { search: { taxonomy: {
	type: "slash",
	role: "attack",
	archetype: "slash-blade"
} } });
set("aura", { search: { taxonomy: {
	type: "aura",
	role: "support",
	archetype: "aura-trail"
} } });
set("orb", { search: { taxonomy: {
	type: "aura",
	role: "support",
	archetype: "vortex-gravity"
} } });
set("vines", { search: { taxonomy: {
	type: "growth",
	role: "environment",
	archetype: "aura-trail"
} } });
set("shield wall", { search: { taxonomy: {
	type: "barrier",
	role: "defense",
	archetype: "shield-barrier"
} } });
set("heal", { search: { taxonomy: {
	type: "heal",
	role: "support",
	archetype: "aura-trail"
} } });
set("portal", { search: { taxonomy: {
	type: "portal",
	role: "movement",
	archetype: "vortex-gravity"
} } });
const stdIface = (anchors, events = [], actions = [
	"start",
	"stop",
	"fade"
]) => ({ interface: {
	inputs: { size: {
		type: "number",
		min: .4,
		max: 2.4,
		default: 1,
		bind: ["render.params.size"]
	} },
	anchors,
	events,
	actions
} });
set("sparks smoke flame motes aura runes orb vines", stdIface({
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
}));
set("burst implosion nova", stdIface({
	origin: [
		0,
		1,
		0
	],
	impact: [
		0,
		.4,
		0
	],
	ground: [
		0,
		0,
		0
	]
}, ["blast", "impact"]));
set("projectile", stdIface({
	origin: [
		0,
		0,
		0
	],
	muzzle: [
		0,
		1.2,
		-2
	],
	target: [
		0,
		1.2,
		2
	],
	impact: [
		0,
		1.2,
		2
	]
}, ["contact", "impact"], [
	"launch",
	"start",
	"stop"
]));
set("shield", stdIface({
	origin: [
		0,
		0,
		0
	],
	impact: [
		0,
		1.5,
		0
	]
}, [
	"contact",
	"impact",
	"break"
], [
	"impact",
	"break",
	"raise",
	"still",
	"powered"
]));
set("slash", stdIface({
	origin: [
		0,
		1.2,
		0
	],
	impact: [
		0,
		1.2,
		1.5
	]
}, ["cut", "impact"]));
set("beam bolt crack", stdIface({
	origin: [
		0,
		0,
		0
	],
	muzzle: [
		0,
		1.5,
		0
	],
	target: [
		0,
		1.5,
		4
	],
	impact: [
		0,
		1.5,
		4
	]
}, ["contact", "impact"]));
set("vortex portal", stdIface({
	origin: [
		0,
		1.2,
		0
	],
	ground: [
		0,
		0,
		0
	]
}, ["blast"]));
const plain = (v) => v && typeof v === "object" && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
function merge(a, b) {
	const out = { ...a };
	for (const [k, v] of Object.entries(b)) out[k] = plain(v) && plain(a[k]) ? {
		...a[k],
		...v
	} : v;
	return out;
}
const table = /* @__PURE__ */ new Map();
for (const [kinds, fields] of rows$5) for (const kind of kinds.trim().split(/\s+/)) table.set(kind, merge(table.get(kind) ?? { kind }, fields));
function classifyClassic(e, { categoryKey, base }) {
	if (e.lootBeam) return {
		type: "loot",
		role: "feedback",
		archetype: "beam-ray"
	};
	if (e.blackHoleOrb) return {
		type: "rift",
		role: "attack",
		archetype: "vortex-gravity"
	};
	if (e.sandstorm) return {
		type: "weather",
		role: "environment",
		archetype: "weather-sky"
	};
	if (e.energyWall || e.aureoleWard || e.hexShield || e.domeShield) return {
		type: "barrier",
		role: "defense",
		archetype: "shield-barrier"
	};
	if (e.dashTrail) return {
		type: "trail",
		role: "movement",
		archetype: "aura-trail"
	};
	if (categoryKey === "barriers-shields") return {
		type: base.type === "aura" ? "buff" : "barrier",
		role: "defense",
		archetype: base.type === "aura" ? "aura-trail" : "shield-barrier"
	};
	if (categoryKey === "teleportation") return {
		type: base.type === "portal" ? "portal" : "trail",
		role: "movement",
		archetype: base.type === "portal" ? "vortex-gravity" : "aura-trail"
	};
	if (categoryKey === "status-effects-auras") return {
		type: base.type === "heal" ? "heal" : base.type === "barrier" ? "barrier" : "aura",
		role: "support",
		archetype: base.type === "barrier" ? "shield-barrier" : "aura-trail"
	};
	if (categoryKey === "footsteps-movement") return { role: "movement" };
	if (categoryKey === "hits-impacts") return {
		type: base.type === "barrier" ? "barrier" : "impact",
		role: base.type === "barrier" ? "defense" : "attack"
	};
	if (categoryKey === "melee-combat" || categoryKey === "ranged-weapons") return { role: "attack" };
	if (categoryKey === "wind-pollen" && base.type === "aura") return {
		type: "environment",
		role: "environment",
		archetype: "weather-sky"
	};
	if ((categoryKey === "wind-pollen" || categoryKey === "environment" || categoryKey === "water-fluids") && base.type === "seal") return {
		type: "environment",
		role: "environment",
		archetype: "weather-sky"
	};
	return null;
}
const shotPreview = (s) => ({
	action: s.arrowProjectile ? "archery" : "cast",
	delivery: "projectile",
	origin: [
		-3.46,
		s.reboundPath ? .41 : 1.31,
		0
	]
});
const preview = {
	slash: (s) => ({
		action: "melee",
		clip: s.jabSlash ? "sword_thrust" : s.verticalSlash || s.heavySlash ? "sword_overhead_cleave" : void 0,
		weapon: s.clawSlash ? "dagger" : s.heavySlash ? "greatsword" : void 0
	}),
	projectile: shotPreview,
	trail: (s) => s.projectileTrail ? shotPreview(s) : void 0,
	laser: {
		action: "cast",
		delivery: "beam",
		origin: [
			-2.9,
			1.7,
			0
		]
	}
};
const classicKinds = [...table.values()].map((k) => defineKind({
	...k,
	preview: preview[k.kind]
}));
var pack_default$33 = definePack({
	key: "classic",
	label: "Classic",
	search: { classify: classifyClassic },
	kinds: classicKinds
});
//#endregion
//#region src/effects/collections/plumeCatalog.js
const smallPlumes = /* @__PURE__ */ new Set([
	1,
	4,
	22
]);
const largePlumes = /* @__PURE__ */ new Set([
	6,
	7,
	10,
	12,
	13,
	14,
	16,
	17,
	18,
	20,
	24
]);
function plumesCatalog() {
	const groups = [
		[
			"Foundry stack",
			"Metal",
			"An industrial chimney releases hot smoke and heavy flakes of soot",
			"181a1d 5a5a58 b7b6ac",
			0,
			7
		],
		[
			"Fireplace",
			"Fire",
			"Wood smoke drifts above glowing embers",
			"4c3a32 a49d97 fff1cf",
			0,
			5
		],
		[
			"Forge",
			"Metal",
			"Bellows stir the coals, sending sparks and brown smoke above the forge",
			"231e1a 93633b ffce7a",
			0,
			4
		],
		[
			"Steam locomotive",
			"Water",
			"Steam billows from the stack in time with the pistons",
			"38414e 939da5 eff8ff",
			0,
			6
		],
		[
			"Incense",
			"Air",
			"A thin trail of incense curls into translucent ribbons",
			"535977 b3b1ce eeeaff",
			0,
			6
		],
		[
			"Smoldering ruins",
			"Fire",
			"The remains of a burned building give off embers and dark smoke",
			"211b17 66574a ffc580",
			0,
			9
		],
		[
			"Forest fire",
			"Fire",
			"A moving fire front lifts glowing bark and acrid smoke into the air",
			"241c18 574538 ffbd6c",
			0,
			8
		],
		[
			"Volcano",
			"Earth",
			"A column of volcanic dust swells over the crater and carries ash aloft",
			"201f21 625656 c99b73",
			0,
			10
		],
		[
			"Lava fountain",
			"Fire",
			"A volcano spits streams of magma, cooling slag and sparks",
			"571408 ff4c0d ffc959",
			1,
			5
		],
		[
			"Magma field",
			"Fire",
			"A dark crust cracks over molten lava, releasing hot droplets and smoke",
			"36120b e03a0d ffac39",
			1,
			7
		],
		[
			"Ashfall",
			"Air",
			"Burned flakes swirl and settle through layers of smoky air",
			"383436 8a8380 d3c8b7",
			2,
			9
		],
		[
			"Fumarole",
			"Poison",
			"Sulfurous gas creeps out of a volcanic fissure and rises over the rocks",
			"766a36 b9ad68 e9ebb3",
			0,
			6
		],
		[
			"Valley fog",
			"Water",
			"Low fog flows into a hollow in layers moving at different speeds",
			"516778 b1c4cb e9f1ef",
			2,
			10
		],
		[
			"Urban smog",
			"Air",
			"Coal dust hangs in the air and drifts across the street",
			"302920 817560 d1be9f",
			2,
			8
		],
		[
			"Sandstorm",
			"Earth",
			"Desert sand sweeps into tongues of dust and streaks of sharp grit",
			"8b5229 d19a60 ffe4ab",
			2,
			7
		],
		[
			"Dust devil",
			"Air",
			"A narrow vortex draws dry soil, loose gravel and dust up its funnel",
			"4b3529 b98d64 efc996",
			0,
			6
		],
		[
			"Blizzard",
			"Ice",
			"Wind tears powder from a snow cornice and mixes it with ice crystals",
			"7191aa c1dceb f6feff",
			2,
			8
		],
		[
			"Wall collapse",
			"Earth",
			"A ruined building disappears in a cloud of lime dust and falling rubble",
			"40362e b5a48c dbcdb4",
			3,
			4.8
		],
		[
			"Volcanic eruption",
			"Fire",
			"A crater erupts, ejecting lava bombs, ash and hot gas",
			"251918 d75425 ffda84",
			3,
			5.6
		],
		[
			"Ground impact",
			"Earth",
			"A shock wave drives dust outward and blasts rock fragments from the ground",
			"342a21 96755a e3bf97",
			3,
			2.4
		],
		[
			"Avalanche",
			"Ice",
			"The leading edge of an avalanche breaks into snow, ice and frozen powder",
			"5b728c 9db6cc f3fcff",
			3,
			4.3
		],
		[
			"Boiler rupture",
			"Metal",
			"A ruptured boiler ejects steam, sparks and iron filings under pressure",
			"373937 8e9b9f e8e8d5",
			3,
			3.8
		],
		[
			"Footfall",
			"Earth",
			"A footstep kicks up loose grains and breaks the surface of the soil",
			"73543b b48668 e8cba2",
			4,
			1.56
		],
		[
			"Steam jet",
			"Water",
			"A geyser blasts steam and water droplets above a fissure",
			"628697 b1d1d9 f6fffa",
			3,
			3.25
		],
		[
			"Landslide",
			"Earth",
			"A collapsing slope sheds stones and gravel along a growing cloud of dust",
			"352e27 8c7053 d1ba98",
			3,
			4.64
		]
	];
	const profiles = [
		[
			"thin wisp",
			"spiral",
			"pulsing",
			"twin sources",
			"dense smoke",
			"draft",
			"strong updraft",
			"squall"
		],
		[
			"small jet",
			"spiraling jet",
			"rhythmic spray",
			"twin fissures",
			"dense slag",
			"wind drift",
			"high jet",
			"rolling boil"
		],
		[
			"light veil",
			"turbulence",
			"repeating waves",
			"two layers",
			"thick curtain",
			"strong drift",
			"updraft",
			"gale"
		],
		[
			"low force",
			"spin",
			"second shock",
			"twin origins",
			"heavy residue",
			"crosswind",
			"vertical blast",
			"full force"
		],
		[
			"dry earth",
			"loess",
			"clay",
			"frozen ground",
			"gravel",
			"ash",
			"dune sand",
			"coal"
		]
	];
	const details = [
		"The plume moves gently and disperses quickly.",
		"The flow winds into a tight spiral.",
		"Distinct pulses separate the waves of particles.",
		"Two adjacent sources feed the cloud.",
		"A dense, slow layer lingers close to the ground.",
		"A strong crosswind carries the material sideways.",
		"A fast updraft pulls the material skyward.",
		"Strong turbulence scatters the particles over a wide area."
	];
	const soils = [
		"875a32 c0986a f6daaf",
		"a07947 d9ae75 ffe1b2",
		"743416 bb5731 e99563",
		"596879 95a3ad dce6ed",
		"423a33 94897b cfc7b8",
		"39312e 8b7970 d7c4a8",
		"a76836 e1b170 ffe4b0",
		"17181b 35363b 8b8b8f"
	];
	const result = [];
	for (const [family, [label, element, desc, pal, profile, span]] of groups.entries()) for (let i = 0; i < 8; i++) {
		const tag = profiles[profile][i], variant = family * 8 + i;
		const palette = profile === 4 ? soils[i] : pal;
		const shift = [
			.92,
			.98,
			1.08,
			1.04,
			.81,
			.94,
			1.08,
			1.03
		][i];
		const colors = palette.split(" ").map((hex, j) => scaleOffsetHsl("#" + hex, shift, (i - 3.5) * .002 * (1 - j), j === 1 ? .036 : 0, 0));
		const mini = smallPlumes.has(family), large = largePlumes.has(family);
		const loop = family < 17;
		const duration = +(span * [
			.86,
			1.12,
			1.36,
			1.04,
			1.31,
			1,
			1.09,
			1.28
		][i]).toFixed(2);
		const name = profile === 4 ? desc + " (" + tag + ")." : desc + ". " + details[i];
		result.push({
			id: 1301 + variant,
			cat: "smoke-eruptions",
			kind: "plumes",
			short: label + " · " + tag,
			name,
			colors,
			mods: [],
			size: 1,
			energy: 1,
			duration,
			loop,
			variant,
			element,
			scaleTag: mini ? "small" : large ? "epic" : "medium",
			inspiration: "Environment"
		});
	}
	return result;
}
//#endregion
//#region src/effects/collections/contacts.js
const bladeHits = (s) => s.loop ? [] : foldCues(s, bladeContacts(s).map(({ at, power, ground, x, y }) => cue(at, ground ? "quake" : power > 1.18 ? "blast" : power < .81 ? "cut" : "impact", power * .84, x, y)));
function elements$1(s) {
	switch (Math.floor((s.variant ?? s.id - 1741) / 10)) {
		case 1: return [cue(.56, "splash", .42, 1)];
		case 2: return [cue(.44, "wave", .49), cue(.815, "splash", 1.12, 0, -1)];
		case 4: return [cue(.34, "impact", .59, 0, 1), cue(.815, "impact", .55, 0, -1)];
		case 6: return [
			cue(.094, "quake", .81, -.77),
			cue(.284, "quake", 1.04),
			cue(.442, "quake", .77, .77)
		];
		case 8: return [
			0,
			1,
			2,
			3
		].map((i) => cue(.11 + i * .34 / 3, "quake", .61 + .13 * i, 0, 1));
		case 11: return [cue(.35, "cut", .46, .86, .27)];
		case 12: return [cue(.29, "wave", .71)];
		case 16: return [cue(.22, "impact", .61, 0, 1)];
		default: return [];
	}
}
const elementalHits = (s) => s.loop ? [] : foldCues(s, elements$1(s));
function cataclysmHits(s) {
	if (s.loop) return [];
	const { add, beats } = forces(s);
	const v = s.variant ?? s.id - 1501, i = Math.floor(v / 12), water = v % 12 === 6;
	const { peak, height, bend, shards } = cataclysmClock(s);
	const warp = (p) => {
		let x = p;
		for (let j = 0; j < 4 && bend; j++) {
			const a = x * 2 * Math.PI;
			x -= (x + bend * Math.sin(a) - p) / (1 + bend * 2 * Math.PI * Math.cos(a));
		}
		return x;
	};
	const land = (p, power, x = 0) => add(warp(p), water ? "splash" : "impact", power, x, -.9);
	const type = [
		"blast",
		"quake",
		"quake",
		"impact",
		"blast",
		"wave",
		"quake",
		"blast",
		"quake",
		"wave",
		"quake",
		"impact",
		"blast",
		"impact",
		"wave",
		"impact",
		"blast",
		"quake",
		"blast",
		"blast"
	][i];
	const power = [
		1.29,
		1.08,
		1.49,
		1.18,
		1.33,
		.87,
		1.17,
		1.19,
		1.09,
		.93,
		1.17,
		1.12,
		1.1,
		1.11,
		1.12,
		1.27,
		1.14,
		1.43,
		1.5,
		1.47
	][i];
	add(warp(peak), water && height < .5 ? "splash" : type, power, i === 12 ? .93 : 0, (height - 2.1) * .52);
	if (i === 2) for (let j = 0; j < 11; j++) land(.289 + .39 * shards[j][0], .25 + .24 * shards[j][3], 2 * shards[j][1] - 1);
	else if (i === 3) for (const j of [
		0,
		6,
		12
	]) land(.394 + j * .014, .42, Math.cos(j * 2 * Math.PI / 15));
	else if (i === 8) for (let j = 0; j < 23; j += 3) land(.21 * shards[j][0], .31, Math.cos(j * 2 * Math.PI / 23));
	else if (i === 10) for (let j = 0; j < 9; j += 3) land(.199 + j * .04, .44, (j - 4) * .25);
	else if (i === 12) for (const u of [
		.1666666667,
		.5,
		.8333333333
	]) land(.74 * (.5 - Math.sin(Math.asin(1 - 2 * u) / 3)), .45, 2 * u - 1);
	else if (i === 14) for (let j = 0; j < 21; j += 4) land(.14 * shards[j][1], .32);
	else if (i === 15) add(warp(.71), "blast", 1.33, 0, .34);
	else if (i === 17) for (const j of [
		2,
		5,
		8
	]) add(warp(.041 * j), "quake", .46, 0, .64);
	else if (i === 19) for (const j of [
		0,
		4,
		8
	]) land(.37 + .028 * j, .5, Math.cos(j * Math.PI / 8));
	return beats(.365);
}
function riftHits(s) {
	if (s.loop) return [];
	const { add, beats } = forces(s);
	const form = Math.floor((s.variant ?? s.id - 2501) / 10);
	if (form === 1) add(.255, "cut", .65, .74, .68);
	if (form === 3) for (const j of [1, 2]) add(Math.PI * (.5 + 2 * j) / 27, "wave", j === 1 ? .46 : .39);
	if (form === 5) add(.83, "wave", .52, -.41, -.32);
	if (form === 7) {
		add(.255, "wave", .66, .22, .61);
		add(.83, "wave", .37, -.21, -.43);
	}
	return beats(.185);
}
//#endregion
//#region src/effects/ballistics/contacts.js
function volleyContacts(s) {
	const events = [], paths = shotPlan(s);
	const count = paths.length, projected = guided(s), barrier = hasTarget(s);
	for (const p of paths) {
		if (p.passes) continue;
		const breach = barrier && planIntegrity(paths, s, p.hit, p.uv[0], p.uv[1]) <= 0;
		const type = breach ? "blast" : s.element === "Woda" ? "splash" : s.element === "Ziemia" ? "quake" : "impact";
		const dx = p.end[0] - p.p2[0], dy = p.end[1] - p.p2[1], d = Math.hypot(dx, dy) || 1;
		const power = (breach ? 1.26 : s.arrow === "bolt" || type === "quake" ? .88 : .59) / Math.sqrt(1 + count * .18);
		events.push({
			at: p.hit / s.duration,
			type,
			power,
			span: breach ? .31 : Math.min(.2, .099 + 1.1 * (s.interval || 0)),
			x: projected ? dx / d : .75,
			y: projected ? dy / d : s.pattern === "rain" ? -.97 : 0,
			index: p.i,
			point: projected ? p.end : void 0,
			breach
		});
	}
	return events;
}
//#endregion
//#region src/effects/ballistics/score.js
const flight = {
	fan: "Trails fan out from a common launch line.",
	line: "The flight follows a straight firing lane.",
	helix: "Glowing wakes coil around the flight axis.",
	rain: "The projectiles drop from high above the target.",
	swarm: "Trails curl inwards from the surrounding ring.",
	orbit: "The incoming paths twist out of the launch ring.",
	barrage: "The shots leave scattered firing positions.",
	pincer: "Opposing flanks release their shots.",
	cascade: "The barrage sweeps down from a high line.",
	serpent: "The flight bends from side to side.",
	bow: "The projectiles arc upwards before descending.",
	sweep: "Trails spread across the firing lane."
};
const aim = {
	focus: "Every trajectory converges on one point.",
	cluster: "The shots converge on a small patch of the target.",
	scatter: "The shots spread out across the target.",
	cross: "The volley splits towards four separate sectors.",
	sweep: "The aim shifts along a diagonal.",
	whorl: "The impact points trace out a widening spiral."
};
function barrage(s, l) {
	const paths = shotPlan(s), first = paths[0], last = paths.at(-1), d = s.duration;
	const wall = hasTarget(s), swords = blades$1(s), single = paths.length === 1;
	const route = single ? "A single luminous wake traces the trajectory." : flight[s.pattern] || flight.line;
	const rows = [];
	const add = (t, title, description) => rows.push([
		t / d,
		l(title),
		l(description)
	]);
	add(0, swords ? "Summon" : "Charge", swords ? "Light gates take shape around the suspended blades." : wall ? "The shield lights up across from the charging shot." : "Light gathers at the launch point.");
	add(first.launch, single ? "Launch" : "Volley ×" + paths.length + paths.length, swords ? "The blades break free of their gates." : route);
	add((first.launch + first.hit) * .5, "Flight", !single && aim[s.aim] || (wall ? "The bright tip closes in on the shield." : "The trail stretches out behind the leading shot."));
	add(first.hit, wall ? "Shield hit" : "Impact", wall ? "A local flare spreads across the struck surface." : "A flash marks the end of the first trajectory.");
	if (wall) {
		const broken = paths.find((p) => !p.passes && integrityAt(s, p.hit, ...p.uv) <= 0);
		if (broken) add(broken.hit, "Breach", "The shield loses its last local resistance at the impact point.");
		const through = paths.find((p) => p.passes);
		if (through) add(through.hit, "Pass-through", "The next shot passes through a gap without recoil.");
	}
	const recover = wall && s.healing > 0;
	add(last.hit + (d - last.hit) * .41, recover ? "Recovery" : "Afterglow", recover ? "Local damage recedes as the field recovers." : "The last wakes and flashes fade.");
	return rows;
}
//#endregion
//#region src/effects/ballistics/controls.js
const ranges = {
	count: [
		"Projectiles",
		1,
		24,
		1,
		""
	],
	interval: [
		"Interval",
		0,
		.25,
		.005,
		" s"
	],
	aimX: [
		"Target X",
		-1.07,
		1.07,
		.01,
		"%"
	],
	aimY: [
		"Target Y",
		-1.07,
		1.07,
		.01,
		"%"
	],
	lob: [
		"Flight arc",
		0,
		1.42,
		.02,
		"%"
	],
	spread: [
		"Spread",
		0,
		1,
		.01,
		"%"
	],
	damagePerHit: [
		"Damage per hit",
		.05,
		1.25,
		.01,
		"%"
	],
	woundRadius: [
		"Damage radius",
		.2,
		1.8,
		.01,
		" m"
	],
	healing: [
		"Recovery / s",
		0,
		1,
		.01,
		"%"
	],
	flightSpeed: [
		"Projectile speed",
		.5,
		2.4,
		.05,
		"×"
	]
};
const fields = {
	arrow: arrowTypes,
	payload: payloadTypes,
	aim: targets,
	cadenceMode: releases,
	target: fieldTypes
};
function status(s, local) {
	const paths = shotPlan(s);
	let now = paths[0], count = 0, passed = 0;
	for (const p of paths) {
		if (local + 1e-6 < p.hit) break;
		now = p;
		if (p.passes) passed++;
		else count++;
	}
	return {
		count,
		passed,
		health: Math.round(100 * integrityAt(s, local + 1e-6, ...now.uv))
	};
}
function parse$1(s, data) {
	if (Object.hasOwn(formations, data.pattern)) s.pattern = data.pattern;
	s.count = Math.round(s.count);
	for (const [key, allowed] of Object.entries(fields)) if (allowed.includes(data[key])) s[key] = data[key];
}
const volleyControls = {
	panel: true,
	rigid: true,
	count: true,
	keys: Object.keys(arsenalDefaults),
	options: fields,
	ranges,
	patterns: formations,
	active: hasTarget,
	guided,
	status,
	parse: parse$1
};
//#endregion
//#region src/effects/collections/packs.js
const tax = (type, role, archetype) => ({
	type,
	role,
	archetype
});
const plumesBlocks = [
	tax("smoke", "ambient", "fire-plume"),
	tax("smoke", "ambient", "fire-plume"),
	tax("smoke", "ambient", "fire-plume"),
	tax("smoke", "ambient", "fire-plume"),
	tax("smoke", "ambient", "fire-plume"),
	tax("smoke", "ambient", "fire-plume"),
	tax("smoke", "ambient", "fire-plume"),
	tax("smoke", "ambient", "fire-plume"),
	tax("fire", "environment", "fire-plume"),
	tax("fire", "environment", "fire-plume"),
	tax("weather", "environment", "weather-sky"),
	tax("smoke", "ambient", "fire-plume"),
	tax("weather", "environment", "weather-sky"),
	tax("weather", "environment", "weather-sky"),
	tax("weather", "environment", "weather-sky"),
	tax("wind", "environment", "vortex-gravity"),
	tax("weather", "environment", "weather-sky"),
	tax("debris", "environment", "debris-fracture"),
	tax("explosion", "attack", "burst-explosion"),
	tax("debris", "environment", "debris-fracture"),
	tax("debris", "environment", "debris-fracture"),
	tax("explosion", "attack", "burst-explosion"),
	tax("footstep", "movement", "aura-trail"),
	tax("water-flow", "environment", "water-fluid"),
	tax("debris", "environment", "debris-fracture")
];
const cataclysmBlocks = [
	tax("impact", "attack", "shockwave-ground"),
	tax("summon", "support", "aura-trail"),
	tax("volley", "attack", "projectile-volley"),
	tax("volley", "attack", "projectile-volley"),
	tax("rift", "attack", "vortex-gravity"),
	tax("environment", "environment", "weather-sky"),
	tax("portal", "movement", "vortex-gravity"),
	tax("wind", "attack", "vortex-gravity"),
	tax("aura", "support", "aura-trail"),
	tax("barrier", "defense", "shield-barrier"),
	tax("water-flow", "attack", "water-fluid"),
	tax("seal", "support", "rune-seal"),
	tax("volley", "attack", "projectile-volley"),
	tax("beam", "attack", "beam-ray"),
	tax("explosion", "attack", "burst-explosion"),
	tax("beam", "attack", "beam-ray"),
	tax("seal", "support", "rune-seal"),
	tax("explosion", "attack", "burst-explosion"),
	tax("aura", "support", "vortex-gravity"),
	tax("explosion", "attack", "burst-explosion")
];
const elementalBlocks = [
	tax("water-flow", "environment", "water-fluid"),
	tax("water-flow", "attack", "water-fluid"),
	tax("water-flow", "defense", "water-fluid"),
	tax("water-flow", "environment", "water-fluid"),
	tax("ice", "attack", "debris-fracture"),
	tax("water-flow", "environment", "water-fluid"),
	tax("ground-mark", "attack", "shockwave-ground"),
	tax("debris", "attack", "vortex-gravity"),
	tax("shockwave", "attack", "shockwave-ground"),
	tax("slash", "attack", "vortex-gravity"),
	tax("wind", "defense", "weather-sky"),
	tax("slash", "attack", "slash-blade"),
	tax("shockwave", "attack", "shockwave-ground"),
	tax("fire", "attack", "fire-plume"),
	tax("fire", "attack", "fire-plume"),
	tax("fire", "ambient", "fire-plume"),
	tax("lightning", "attack", "lightning-arc"),
	tax("growth", "environment", "aura-trail"),
	tax("growth", "environment", "aura-trail"),
	tax("aura", "support", "aura-trail"),
	tax("wind", "attack", "vortex-gravity"),
	tax("aura", "support", "vortex-gravity"),
	tax("seal", "support", "rune-seal"),
	tax("ice", "environment", "vortex-gravity")
];
const bladeOverrides = {
	6: tax("barrier", "defense", "shield-barrier"),
	14: tax("volley", "attack", "projectile-volley"),
	19: tax("volley", "attack", "projectile-volley"),
	24: tax("projectile", "attack", "projectile-volley"),
	27: tax("trail", "movement", "aura-trail"),
	31: tax("explosion", "attack", "burst-explosion")
};
const swing = (weapon, clip = "sword_horizontal_slash") => ({
	action: "melee",
	weapon,
	clip
});
const bladePreview = {
	0: swing("greatsword", "sword_overhead_cleave"),
	1: swing("axe"),
	2: swing("sword", "sword_rising_cut"),
	3: swing("hammer", "sword_overhead_cleave"),
	4: swing("spear", "sword_thrust"),
	5: swing("sword"),
	6: { action: "guard" },
	7: swing("scythe"),
	8: swing("spear", "sword_thrust"),
	9: swing("dagger"),
	10: swing("greatsword", "sword_overhead_cleave"),
	11: swing("spear"),
	12: { action: "movement" },
	13: swing("greatsword", "sword_rising_cut"),
	14: { action: "archery" },
	15: { action: "cast" },
	16: swing("katana"),
	17: swing("katana", "sword_rising_cut"),
	18: swing("katana"),
	19: { action: "summon" },
	20: swing("sword", "sword_rising_cut"),
	21: swing("dagger"),
	22: swing("katana"),
	23: swing("sword", "sword_thrust"),
	24: { action: "cast" },
	25: { action: "cast" },
	26: swing("katana"),
	27: { action: "movement" },
	28: swing("sword", "sword_overhead_cleave"),
	29: swing("scythe"),
	30: swing("scythe"),
	31: swing("greatsword", "sword_overhead_cleave")
};
const empowerBlocks = [
	tax("buff", "support", "aura-trail"),
	tax("buff", "support", "aura-trail"),
	tax("buff", "movement", "aura-trail"),
	tax("seal", "support", "rune-seal"),
	tax("heal", "support", "aura-trail"),
	tax("buff", "support", "slash-blade"),
	tax("barrier", "defense", "shield-barrier"),
	tax("aura", "support", "vortex-gravity"),
	tax("buff", "support", "aura-trail"),
	tax("buff", "support", "aura-trail"),
	tax("barrier", "defense", "shield-barrier"),
	tax("trail", "movement", "aura-trail"),
	tax("buff", "support", "aura-trail"),
	tax("seal", "support", "rune-seal"),
	tax("heal", "support", "aura-trail")
];
const volleys = definePack({
	key: "volley",
	label: "Magic Volleys",
	search: { group: (e) => arsenal(e) ? "arsenal" : "v" + e.variant },
	catalog: volleyCatalog,
	kinds: [defineKind({
		kind: "volley",
		preview: (s) => ({
			action: s.arrow && s.arrow !== "native" || s.variant === 0 || s.pattern === "bow" ? "archery" : "cast",
			delivery: "volley"
		}),
		controls: volleyControls,
		marks: (s) => {
			const launch = 1 - (s.count - 1) * s.interval / s.duration;
			return [
				[0, "Charge"],
				[launch * .184, "Launch"],
				[launch * .42, "Flight"],
				[launch * .699, "Impact"]
			];
		},
		score: { author: barrage },
		search: {
			arsenal,
			taxonomy: tax("volley", "attack", "projectile-volley")
		},
		contacts: volleyContacts,
		duration: (s, ref) => +((ref.duration - (ref.count - 1) * ref.interval) / (s.flightSpeed ?? 1) + (s.count - 1) * s.interval).toFixed(3),
		interface: {
			inputs: {
				count: {
					type: "integer",
					min: 1,
					max: 24,
					default: 5,
					bind: ["render.params.count"]
				},
				payload: {
					type: "enum",
					enum: volleyControls.options.payload,
					label: "Projectile shape",
					bind: ["render.params.payload"]
				},
				interval: {
					type: "number",
					min: 0,
					max: .25,
					default: .085,
					bind: ["render.params.interval"]
				},
				damagePerHit: {
					type: "number",
					min: .05,
					max: 2,
					default: .39,
					bind: ["render.params.damagePerHit"]
				}
			},
			anchors: {
				origin: [
					0,
					0,
					0
				],
				muzzle: [
					-3.4,
					2.1,
					1.1
				],
				target: [
					2.2,
					2.6,
					-.1
				],
				impact: [
					2.2,
					2.6,
					-.1
				]
			},
			events: ["contact", "impact"],
			actions: [
				"launch",
				"start",
				"stop"
			]
		}
	})]
});
const smoke = definePack({
	key: "plumes",
	label: "Smoke & Eruptions",
	search: { group: blocks("plumes", 8) },
	catalog: plumesCatalog,
	kinds: [defineKind({
		kind: "plumes",
		controls: { measure: "plume" },
		phases: [
			[0, "Emission"],
			[.23, "Rise"],
			[.57, "Drift"],
			[.84, "Dispersion"]
		],
		search: {
			taxonomy: tax("smoke", "ambient", "fire-plume"),
			classify: (e) => plumesBlocks[Math.floor(e.variant / 8)]
		},
		score: { ending: "The outer wisps disperse into the air." }
	})]
});
const cataclysms = definePack({
	key: "cataclysm",
	label: "Cataclysms",
	search: { group: blocks("cataclysm", 12) },
	catalog: cataclysmCatalog,
	kinds: [defineKind({
		kind: "cataclysm",
		controls: { measure: "vortex" },
		phases: [
			[0, "Omen"],
			[.22, "Focus"],
			[.44, "Cataclysm"],
			[.76, "Echo"]
		],
		search: {
			taxonomy: tax("explosion", "attack", "burst-explosion"),
			classify: (e) => cataclysmBlocks[Math.floor(e.variant / 12)]
		},
		score: { trim: true },
		contacts: cataclysmHits
	})]
});
const elements = definePack({
	key: "elemental",
	label: "Elemental Control",
	search: { group: blocks("elemental", 10) },
	catalog: elementalCatalog,
	kinds: [defineKind({
		kind: "elemental",
		controls: { measure: "vortex" },
		phases: [
			[0, "Weave"],
			[.24, "Flow"],
			[.53, "Climax"],
			[.79, "Dispersion"]
		],
		search: {
			taxonomy: tax("water-flow", "environment", "water-fluid"),
			classify: (e) => elementalBlocks[Math.floor(e.variant / 10)]
		},
		contacts: elementalHits
	})]
});
const blades = definePack({
	key: "blade",
	label: "Heavy Clashes",
	search: { group: blocks("blade", 10) },
	catalog: bladeCatalog,
	categories: [{
		key: "heavy-clashes",
		label: "Heavy Clashes"
	}, {
		key: "sword-arts",
		label: "Sword Arts"
	}],
	kinds: [defineKind({
		kind: "blade",
		preview: (s) => bladePreview[Math.floor(s.variant / 10)],
		controls: { measure: "sweep" },
		phases: [
			[0, "Wind-up"],
			[.19, "Slash"],
			[.51, "Impact"],
			[.82, "Fade-out"]
		],
		search: {
			taxonomy: tax("slash", "attack", "slash-blade"),
			classify: (e) => bladeOverrides[Math.floor(e.variant / 10)]
		},
		score: { trim: true },
		contacts: bladeHits,
		interface: {
			anchors: {
				origin: [
					0,
					0,
					0
				],
				impact: [
					0,
					1.4,
					0
				]
			},
			events: ["cut", "impact"],
			actions: ["start", "stop"]
		}
	})]
});
const footprints = definePack({
	key: "tracks",
	label: "Footprints & Tracks",
	search: { group: blocks("tracks", 10) },
	catalog: tracksCatalog,
	kinds: [defineKind({
		kind: "tracks",
		controls: { rigid: true },
		loopMarks: false,
		phases: [
			[0, "First step"],
			[.21, "Tracks"],
			[.56, "Residue"],
			[.83, "Fade-out"]
		],
		search: { taxonomy: tax("footstep", "movement", "aura-trail") },
		score: { ending: "The remaining prints fade from the surface." }
	})]
});
const rifts = definePack({
	key: "rift",
	label: "Spatial Rifts",
	search: { group: blocks("rift", 10) },
	catalog: riftCatalog,
	kinds: [defineKind({
		kind: "rift",
		controls: {
			rigid: true,
			title: "Portal",
			fields: portalRows
		},
		phases: [
			[0, "Fracture"],
			[.16, "Tear"],
			[.31, "Opening"],
			[.75, "Closing"]
		],
		score: { ending: "The opening narrows until the edges meet." },
		search: {
			families: ["gates"],
			taxonomy: tax("rift", "movement", "vortex-gravity")
		},
		contacts: riftHits,
		defaults: {
			realm: 1,
			depth: 1,
			aperture: 1
		}
	})]
});
const buffs = definePack({
	key: "empower",
	label: "Buffs & Auras",
	search: { group: blocks("empower", 8) },
	catalog: empowerCatalog,
	kinds: [defineKind({
		kind: "empower",
		controls: { measure: "aura" },
		phases: [
			[0, "Pulse"],
			[.2, "Empower"],
			[.52, "Aura"],
			[.82, "Fade"]
		],
		search: {
			tags: "buff power up boost empower",
			taxonomy: tax("buff", "support", "aura-trail"),
			classify: (e) => empowerBlocks[Math.floor(e.variant / 8)]
		}
	})]
});
function blocks(kind, size) {
	return (e) => kind + Math.floor(e.variant / size);
}
const arsenalVariants = /* @__PURE__ */ new Set([
	12,
	20,
	29
]);
function arsenal(e) {
	return arsenalVariants.has(e.variant);
}
//#endregion
//#region src/effects/index.js
const families$1 = [pack_default$33, ...[
	volleys,
	smoke,
	cataclysms,
	elements,
	blades,
	footprints,
	rifts,
	buffs
]];
//#endregion
//#region src/packs/vault/contacts.js
const kinetic = {
	impact: [1, .245],
	cut: [.49, .18],
	wave: [.44, .59],
	quake: [1.03, .53],
	blast: [1.12, .39],
	splash: [.58, .33]
};
function vaultContacts(s) {
	if (s.loop) return [];
	if (Array.isArray(s.contacts)) return s.contacts;
	const row = vaultHits[s.variant];
	if (!row) return [];
	const [at, type] = row, [power, span] = kinetic[type];
	return [{
		at,
		type,
		power,
		span,
		x: type === "cut" ? .86 : 0,
		y: type === "quake" ? -1 : .32
	}];
}
//#endregion
//#region src/packs/vault/catalog.js
function vaultCatalog() {
	const pigment = {
		au: "Light 673706 f0a339 fff6ca",
		dusk: "Shadow 140825 9e48dc f59fbb",
		sky: "Air 173a70 56cbf4 ffeece",
		ruby: "Blood 3b0413 d92448 ffc572",
		jade: "Nature 052e31 0ec8a7 d8fd93",
		rose: "Arcane 501048 f05092 fff7ad",
		ice: "Ice 10254b 60b5e7 effaff",
		iron: "Metal 1a2539 7d9bb5 ffe3a1",
		red: "Fire 500915 f95117 ffc354",
		sea: "Water 022954 07a2bd f7fdff",
		star: "Cosmos 1b0e45 6854ef 77fff8",
		sun: "Light 562617 ffbd56 fffbdf",
		sand: "Earth 32101a c17741 ffe6b3",
		spell: "Arcane 291464 a478ff ffb78d",
		storm: "Lightning 133771 49a8ff ecfff1",
		ash: "Shadow 110d23 605773 ccabc8",
		venom: "Poison 132e32 94c828 fcff99",
		umber: "Fire 361020 d94826 ffd199"
	};
	const stories = `au 4.7|Crown of the Oath|A crown rises from an unspooled chain and folds its points over a seal.
iron 3.9|Crossed Fetters|Fetters hook into opposite corners and pull a seal taut.
ruby 4.4|Truce Knot|A blood ribbon ties two reliquaries into a figure eight and snaps at its crossing.
storm 3.6|Lightning Catcher|A rising anchor draws a storm down its dangling chain.
dusk 5.3|Price of Freedom|Three suspended locks burst in sequence and release a captive shadow.
sea 4.6|Tide Hunter|A twin barb pierces the swell and tugs on its return line.
jade 5.4|Verdant Yoke|Ground shackles sprout leaves as a flower climbs out of their loop.
ash 6.2*|Exile Crossing|A spectral bridge carries a spark between two shifting pillars.
rose 4.9|Thread of Fate|A radiant needle stitches two strands and pulls out a knot.
venom 4.3|Venom Link|Venom races along a coiled chain and springs a poisoned trap.
sun 5.6|Dawn Chalice|A goblet catches drops of sunlight and overflows onto the ground.
star 5.9|Atlas of Night|An open book releases a rotating chart of the stars.
rose 5.1|Reliquary Heart|Armor plates open around a heart as it beats twice.
sky 5.8*|Wind Lantern|A swinging lantern sweeps the ground with a cone of light.
ice 4.8|Mirror of Silence|An inverted blade breaks through a mirror from within.
spell 6.1|Oracle Breath|A censer exhales smoke that gathers into a watchful eye.
red 3.7|Victor’s Torch|A tilted torch lights a ring of fire in one sweep.
iron 5.2|Bell of Reprisal|A clapper strikes a mechanical bell and sends cones of resonance outward.
ruby 4.3|Usurper’s Stamp|A heavy signet stamps a scarlet mark into an altar.
jade 5.7|Rebirth Seed|A branch splits a stone seed and lifts its two halves apart.
au 6.1*|Imperial Clock|Three hands advance while the clock’s outer mechanisms turn back time.
sand 5.4|Inverted Hourglass|An hourglass overturns and its sand starts to rise.
spell 4.2|Stolen Seconds|A clock hand pulls the numerals from its face and threads them into a spiral.
ice 5.2|Frozen Hour|An icy dial arrests falling fragments and releases them all at once.
star 6.6*|Fragile Equilibrium|Pendulums of unequal length weave overlapping temporal arcs.
dusk 4.1|Echo of a Cut|Delayed echoes retrace a cut back to the blade.
storm 3.5|Recoil Spark|A bolt joins two clocks as they exchange hands.
iron 5.9*|Eternal Ratchet|A latch knocks interlocking gears forward one tooth at a time.
rose 4.6|Memory Replay|A swinging loop sheds bright impressions of its past positions.
sky 4.8|Meridian|A ray scans a tilted sundial and locks onto its zenith.
au 5.6|Vault Lock|A giant key turns nested tumblers and unlocks a vault door.
sun 4.2|Tribute|Coins arc between two scales and tip the balance.
spell 5.2|King’s Prism|A prism splits one concentrated beam into a razor fan.
ruby 4.1|Treasure from Ash|A chest throws off its lid and launches a spinning ruby.
sea 6.8*|Pearl of the Deep|An open shell balances a pearl on a rising jet.
storm 3.7|Conductor’s Arch|Current skips between the ribs of an arch and strikes the ground.
ash 5.8|Stone Curtain|Stone slabs part to expose a beam from the abyss.
red 4.6|Mint Surge|Hot dies collide and press a spray of molten coins.
jade 4.9|Horn of Plenty|An ivy horn spills a spiraling stream of seeds and leaves.
ice 5.1|Frost Casket|Crystal walls unfold into a flight of ice stairs.
iron 3.5|Phantom Forge|A hammer tempers a blade that rises above the anvil.
red 3.1|Comet Edge|A spinning axe falls along a steep arc and unleashes a wave of heat.
sky 3.8|Bow of Seven Winds|A bent longbow releases an arrow wrapped in a slipstream.
ruby 3.4|Oath Lance|A scarlet lance pierces a ring of thorns and becomes trapped.
star 4.3|Eclipse Buckler|A shield turns aside a diagonal ray and scatters it into a crescent.
sun 4.6|Trial of Steel|A horizontal sword turns upright and cleaves a runic circle.
dusk 3.9|Scythe of Oblivion|A sickle of dark mist carves through billowing veils.
sea 4.1|Abyssal Trident|A trident surfaces and raises three wave crests.
storm 3.2|Gale Whip|A chain cracks like a whip and sheds lateral discharges.
rose 4.4|Parting Daggers|Twin daggers circle an arc and cross at the hilt.
sand 5.6|Bastion Maze|Sliding walls reveal a spiral path into a fortress.
spell 4.9|Triangular Snare|Three corners draw a snare tight around a floating crystal.
sea 5.3|Gate Beneath the Wave|Twin waves rise as pillars and meet above a passage.
ice 5.2|Gallery of Mirrors|Rotating mirrors pass a single bright reflection between them.
storm 4.7|Induction Cage|Moving bars capture and compress an arc of electricity.
jade 6.2*|Temple Roots|Roots entwine hollow pillars and lift a hanging vault.
ash 5.2|Shadow Causeway|Bridge slabs assemble in the footsteps of a wandering light.
red 4.7|Iron Portcullis|A grille of incandescent bars drops and scatters embers along its base.
sky 5.8|Stairway of Wind|Translucent steps lift apart and unwind into a vortex.
star 6.1*|Tower of Spheres|Bands of orbs travel along a rising ribbon around a tower.
au 5.7|Scales of Judgment|Scales weigh a dark stone against a flame of light.
ruby 3.8|Mark of Rebellion|A crimson stroke cancels a seal and tears its sectors apart.
sky 4.3|Quill of Truth|A quill leaves a luminous signature on an unfolding scroll.
jade 5.4|Warden’s Laurel|Two branches weave a leafy wreath around a pulsing star.
iron 4.5|Seven Seals|Discs slide one at a time into sockets along a massive rim.
dusk 4.4|Broken Covenant|A tablet splits in two and sheds its words in sparks.
sun 5.1|Ray of Mercy|Fans of light converge into a single vertical ray.
spell 5.6|Runic Accord|Glyphs flow from twin orbits into one closed seal.
rose 5.7*|Crystal Arbiter|A moving pupil peers through the facets of a suspended diamond.
sand 4.2|Law of Weight|Suspended stones fall in sequence and lever a shield out of the ground.
star 6.5*|Armillary Sphere|Inclined orbits intersect around a star with a shifting pole.
sun 5.6|Rising Sun|A half-disc rises over the horizon and unfolds a fan of long rays.
ruby 5.3|Moon of Dusk|A dark orb passes over a disc and leaves a narrow crimson crescent.
storm 4.1|Starfall Thunder|Stars trace an arrowhead and release a bolt straight down.
ice 4.8|Cold Conjunction|Two chunks of ice converge on opposite orbits and split open.
sea 6.4*|Tidal Dance|A moon orbits an anchor and draws a wake of waves.
sky 5.2|Sky Sail|Starlight threads billow like a sail in a gust.
rose 4.5|Chalice Star|Light fills a cup and unfolds into a five-pointed star.
red 4.3|Meteor Heart|A falling fireball sheds its shell and slams its hot core into the ground.
au 6.2|Heaven’s Rim|A zodiac disc slides down a tilted axis of light.
venom 4.5|Earthen Fangs|Spikes erupt from the ground and bite down on a poisoned gem.
ice 4.3|Northern Rampart|Ice crystals rise in sequence and knit their points into a wall.
ruby 4.2|Scarlet Web|A mesh catches a falling drop and sags toward its center.
iron 3.6|Smith’s Clamp|Toothed jaws snap shut over a steel plate.
spell 5.6|Lens Trap|Rotating lenses focus their beams on a moving point.
red 4.1|Ember Fault|A fault races across the ground, venting fire along its path.
jade 4.8|Thorn Buds|Sharp buds close around an axis and bloom in layers.
ash 5.1|Prison Shadow|A collapsing cube of dark edges seals off its core.
sky 5.7|Gust Rings|Hidden vents redirect lateral pressure waves upward.
sea 5.4|Abyssal Sink|An anchor drops through concentric levels of spinning water.
sun 6.9|Throne of Radiance|Pillars and rays assemble a throne beneath a rising crown.
storm 5.8|Storm Muster|Storm banners snap taut and call down cascading lightning.
star 6.8|Nebular Edge|Galactic arms turn around a sword and collapse into the blade.
dusk 5.7|Night Diadem|A closed eye opens under a ring of inverted crystals.
rose 6.2|Contract Rose|A vortex of petals opens a rose around a burning rune.
sand 6.8|Pillar of Ages|Broken tiers of a stone monument rise and rotate independently.
sky 5.3|Wings of Return|Rings split open into wings of metallic feathers.
red 5.6|Eternal Crucible|Giant hammers forge a glowing core and throw up a crown of fire.
spell 6.4|Cathedral of Light|Vault ribs meet high above an opening passage.
au 7.2|Final Investiture|A crown, a blade and flying banners converge in a pillar of light.`;
	const reliquaryModes = {
		10: "cup",
		31: "tribute",
		60: "scales",
		77: "cup-star"
	};
	return stories.trim().split("\n").map((line, variant) => {
		const [key, short, name] = line.split("|");
		const [tone, length] = key.split(" "), [element, ...colors] = pigment[tone].split(" ");
		const duration = parseFloat(length), loop = length.endsWith("*");
		const entry = {
			id: 2701 + variant,
			cat: "relic-vault",
			kind: "vault",
			short,
			name,
			colors: colors.map((x) => "#" + x),
			phases: vaultPhases(variant, loop),
			mods: [],
			size: 1,
			energy: 1,
			duration,
			loop,
			variant,
			element,
			scaleTag: duration > 5.35 ? "epic" : duration < 3.6 ? "small" : "medium",
			inspiration: "Relic Vault",
			influence: variant < 50 ? "Relics & Seals" : "Blade Arsenal"
		};
		if (reliquaryModes[variant]) entry.reliquaryMode = reliquaryModes[variant];
		if (variant === 32) {
			entry.markStyle = "vault-prism";
			entry.contacts = [{
				at: 1.26 / 5.2,
				type: "impact",
				power: .39,
				span: .171,
				x: 0,
				y: .87
			}, {
				at: 3.9 / 5.2,
				type: "blast",
				power: .98,
				span: .36,
				x: .05,
				y: -.54
			}];
			entry.note = {
				Condensation: "Light condenses into a narrow beam.",
				Contact: "The beam hits the centre of the prism.",
				Crown: "A luminous crown forms around the impact.",
				Splitting: "Six spectral blades fan out from the prism.",
				Volley: "The blades accelerate away from the crown.",
				Blast: "A blast disperses the remaining energy."
			};
		}
		return entry;
	});
}
//#endregion
//#region src/packs/vault/pack.js
const prismMarks = [
	[0, "Condensation"],
	[1.26 / 5.2, "Impact"],
	[1.72 / 5.2, "Crown"],
	[1.9 / 5.2, "Dispersion"],
	[3.26 / 5.2, "Volley"],
	[.75, "Burst"]
];
const prismScoreMarks = [
	[0, "Condensation"],
	[1.26 / 5.2, "Contact"],
	[1.72 / 5.2, "Crown"],
	[1.9 / 5.2, "Splitting"],
	[3.26 / 5.2, "Volley"],
	[.75, "Blast"]
];
var pack_default$32 = definePack({
	key: "vault",
	label: "Relic Vault",
	search: {
		collection: true,
		reference: [
			"Relic Vault",
			"Relics · Seals & Blades",
			"vault seal blade"
		],
		theme: ["sieges", 0]
	},
	catalog: vaultCatalog,
	kinds: [defineKind({
		kind: "vault",
		marks: (s) => s.markStyle === "vault-prism" ? prismMarks : null,
		score: {
			layered: true,
			marks: (s) => s.markStyle === "vault-prism" ? prismScoreMarks : null,
			direct: (s, i, key) => s.note?.[key]
		},
		search: {
			taxonomy: {
				type: "seal",
				role: "support",
				archetype: "rune-seal"
			},
			classify: (e) => e.influence === "Blade Arsenal" ? {
				type: "slash",
				role: "attack",
				archetype: "slash-blade"
			} : null
		},
		contacts: vaultContacts
	})]
});
//#endregion
//#region src/shared/spirit/techniques.js
const baseCaptions = {
	arc: "arc",
	arrow: "arrow",
	bars: "bars",
	bell: "bell",
	bolt: "thunderbolt",
	box: "cube",
	braid: "braid",
	brush: "ink stroke",
	chain: "chain",
	clock: "clock",
	comet: "comet",
	cross: "crosscut",
	crown: "crown",
	dart: "dart",
	dome: "dome",
	drain: "drain",
	droplet: "droplet",
	eye: "eye",
	fall: "fall",
	fan: "fan",
	flake: "snowflake",
	flame: "flame",
	flare: "flare",
	floor: "ground circle",
	foam: "foam",
	fork: "fork",
	gate: "gate",
	glint: "spark",
	gust: "gust",
	halo: "halo",
	helix: "helix",
	hole: "abyss",
	hook: "hook",
	hour: "hourglass",
	invert: "inversion",
	jet: "geyser",
	knot: "knot",
	lasso: "lasso",
	lift: "ascent",
	line: "horizontal cut",
	lock: "lock",
	lotus: "lotus",
	mirror: "reflection",
	mist: "mist",
	needles: "needles",
	orb: "sphere",
	pages: "sheets",
	palm: "thrust",
	plume: "plume",
	polygon: "polygon",
	pool: "pool",
	press: "pressure",
	quake: "quake",
	quill: "quill",
	rain: "rain",
	reed: "vertical cut",
	ribs: "ribs",
	roar: "roar",
	scar: "scar",
	scoop: "scoop",
	script: "script",
	seal: "seal",
	shards: "shards",
	sky: "stars",
	slice: "slice",
	spiral: "spiral",
	spires: "spires",
	spray: "spray",
	square: "square",
	sun: "sun",
	swarm: "swarm",
	thorn: "thorns",
	tri: "triangle",
	twin: "double strike",
	veil: "veil",
	wave: "wave",
	waves: "ripples",
	web: "web",
	wings: "wings",
	wisp: "wisp",
	wreath: "wreath",
	zig: "zigzag"
};
const scaleTags = {
	S: "small",
	M: "medium",
	L: "epic"
};
function techniqueRows(rows, { palette, words, kind, category, firstId, inspiration }) {
	const captions = {
		...baseCaptions,
		...words
	};
	const swatches = /* @__PURE__ */ new Map();
	const descriptor = {
		kind,
		category,
		firstId,
		inspiration,
		captions
	};
	return rows.trim().split("\n").map((row, variant) => {
		const [short, notes] = row.split("|");
		const [pal, duration, scale, ...beats] = notes.split(" ");
		const key = palette[pal];
		if (!swatches.has(key)) {
			const [element, ...colors] = key.split(" ");
			swatches.set(key, {
				element,
				colors: colors.map((color) => "#" + color)
			});
		}
		return technique(descriptor, variant, {
			short,
			duration,
			scale,
			beats
		}, swatches.get(key));
	});
}
function technique({ kind, category, firstId, inspiration, captions }, variant, { short, duration, scale, beats }, { element, colors }) {
	const name = beats.map((b) => captions[b.match(/[a-z]+/)[0]]).join(" → ");
	return {
		id: firstId + variant,
		cat: category,
		kind,
		short,
		name,
		colors: colors.slice(),
		mods: [],
		size: 1,
		energy: 1,
		duration: +duration,
		loop: false,
		variant,
		element,
		scaleTag: scaleTags[scale],
		inspiration,
		spiritScore: beats.join(" ")
	};
}
//#endregion
//#region src/shared/spiritContacts.js
const gestures = {
	arc: [
		.36,
		"cut",
		.34,
		-1
	],
	hook: [
		.36,
		"cut",
		.38,
		1
	],
	scoop: [
		.36,
		"cut",
		.36,
		0,
		1
	],
	slice: [
		.26,
		"cut",
		.53,
		1
	],
	cross: [
		.36,
		"cut",
		.67,
		-.5,
		-.5
	],
	twin: [
		.36,
		"cut",
		.56
	],
	dart: [
		.4,
		"impact",
		.42,
		1
	],
	fall: [
		.48,
		"quake",
		.83,
		0,
		-1
	],
	palm: [
		.36,
		"impact",
		.78
	],
	roar: [
		.28,
		"wave",
		.77
	],
	bolt: [
		.41,
		"impact",
		.91,
		0,
		-1
	],
	quake: [
		.41,
		"quake",
		1.14,
		0,
		-1
	],
	comet: [
		.47,
		"blast",
		1.15,
		.42,
		-.8
	],
	repel: [
		.1,
		"wave",
		.98
	],
	punch: [
		.38,
		"impact",
		1.16,
		1
	],
	nail: [
		.44,
		"quake",
		.96,
		0,
		-1
	],
	sting: [
		.47,
		"impact",
		.52,
		1
	],
	fault: [
		.25,
		"quake",
		.61
	],
	tooth: [
		.4,
		"impact",
		.59,
		0,
		-1
	],
	divide: [
		.22,
		"blast",
		.58
	],
	split: [
		.55,
		"impact",
		.51
	],
	strike: [
		.46,
		"blast",
		1.15,
		0,
		-1
	],
	sparkline: [
		.24,
		"cut",
		.47,
		1
	],
	talon: [
		.49,
		"cut",
		.65,
		.71,
		-.7
	],
	scorch: [
		.26,
		"cut",
		.53,
		1
	],
	rail: [
		.27,
		"cut",
		.4,
		1
	],
	oar: [
		.29,
		"splash",
		.44,
		.35,
		-.65
	],
	crest: [
		.38,
		"splash",
		.6,
		.6,
		-.4
	],
	cascade: [
		.53,
		"splash",
		.55,
		0,
		-1
	],
	furrow: [
		.34,
		"quake",
		.54
	]
};
const spiritContacts = (s) => s.loop ? [] : foldCues(s, phrases(gestureWindows(s), gestures));
//#endregion
//#region src/packs/spirit/pack.js
var pack_default$31 = definePack({
	key: "spirit",
	label: "Spirit Arts",
	search: {
		collection: true,
		reference: [
			"Spirit Blades",
			"Calligraphy · Swordplay",
			"spirit blade calligraphy"
		],
		theme: ["blades", 0]
	},
	catalog: spiritCatalog,
	kinds: [defineKind({
		kind: "spirit",
		controls: { measure: "sweep" },
		search: { taxonomy: {
			type: "slash",
			role: "attack",
			archetype: "slash-blade"
		} },
		contacts: spiritContacts
	})]
});
//#endregion
//#region src/shared/cueContacts.js
const arrival = {
	crash: [
		.698,
		"impact",
		.74,
		.34,
		-90
	],
	comet: [
		.698,
		"impact",
		.83,
		.41,
		-56
	],
	crush: [
		.21,
		"quake",
		.66,
		.39,
		-87
	],
	fissure: [
		.315,
		"quake",
		.44,
		.36,
		9
	],
	tremor: [
		.315,
		"quake",
		.34,
		.3,
		-9
	],
	jaws: [
		.587,
		"impact",
		.39,
		.18,
		-90
	],
	burst: [
		.229,
		"blast",
		.77,
		.35,
		89
	],
	flare: [
		.223,
		"blast",
		.5,
		.28,
		66
	],
	bolt: [
		.296,
		"impact",
		.46,
		.21,
		90
	],
	cross: [
		.31,
		"cut",
		.49,
		.18,
		29
	],
	cut: [
		.31,
		"cut",
		.49,
		.21,
		31
	],
	sabre: [
		.309,
		"cut",
		.38,
		.19,
		11
	],
	claw: [
		.31,
		"cut",
		.32,
		.2,
		-151
	],
	axe: [
		.312,
		"cut",
		.54,
		.23,
		-65
	],
	parry: [
		.31,
		"impact",
		.39,
		.15,
		-52
	],
	counter: [
		.31,
		"cut",
		.38,
		.2,
		16
	],
	lance: [
		.315,
		"cut",
		.34,
		.16,
		0
	],
	auger: [
		.323,
		"impact",
		.38,
		.22,
		0
	],
	pressure: [
		.398,
		"wave",
		.44,
		.38,
		16
	],
	slug: [
		.403,
		"impact",
		.36,
		.2,
		0
	]
};
function cueContacts({ quiet = [], lead } = {}) {
	const silent = new Set(quiet);
	return (s) => {
		if (s.loop || !s.cues || silent.has(s.id)) return [];
		const cues = s.cues.split(" ").map((item) => item.split(":"));
		const events = [];
		const direction = (at, type, power, span, angle) => {
			const a = angle * Math.PI / 180;
			events.push(contact(at, type, power, span, Math.cos(a), Math.sin(a)));
		};
		const mass = s.scaleTag === "epic" ? 1.13 : s.scaleTag === "small" ? .76 : .94;
		lead?.(s, cues, direction, mass);
		for (const [key, start, end, , rotation] of cues) {
			if (!arrival[key]) continue;
			const [fraction, type, power, span, angle] = arrival[key];
			direction((+start + (end - start) * fraction) * .01, type, mass * power, span, angle + (+rotation || 0));
		}
		const kept = [];
		for (const e of events.sort((a, b) => b.power - a.power)) {
			if (kept.every((other) => Math.abs(other.at - e.at) * s.duration > .29)) kept.push(e);
			if (kept.length === 3) break;
		}
		return kept.sort((a, b) => a.at - b.at);
	};
}
const hasArrival = (key) => !!arrival[key];
var pack_default$30 = definePack({
	key: "biome",
	label: "Living Biomes",
	search: {
		collection: true,
		reference: [
			"Living Biomes",
			"Elements · Bioluminescence",
			"elements bioluminescence"
		],
		theme: ["elements", 0]
	},
	catalog: biomeCatalog,
	kinds: [defineKind({
		kind: "biome",
		search: { taxonomy: {
			type: "growth",
			role: "environment",
			archetype: "aura-trail"
		} },
		contacts: cueContacts({ quiet: [
			2901,
			2904,
			2907,
			2908,
			2910,
			2920,
			2921,
			2923,
			2927,
			2929,
			2940,
			2954,
			2970,
			2974,
			2975,
			2976,
			2977,
			2979,
			2981,
			2987,
			2993,
			2996,
			3e3
		] })
	})]
});
//#endregion
//#region src/shared/forceContacts.js
const noop = () => {};
const noDirection = [0, 0];
function forceContacts(play) {
	return (s) => {
		if (s.loop) return [];
		const { add, beats } = forces(s);
		const stage = forceStage(), water = s.element === "Woda";
		const hit = (percent, origin = stage.G, strength = 1, direction = noDirection, kind) => {
			const ground = origin[1] < .3;
			const type = water && ground ? "splash" : kind || (strength > 1.3 ? "blast" : ground && strength > 1.08 ? "quake" : "impact");
			add(percent / 100, type, strength * (ground ? .79 : .69), direction[0] * .28 + origin[0] * .27, ground ? -.93 : direction[1] * .26 + (origin[1] - 2.12) * .41);
		};
		play(s, {
			...stage,
			hit,
			random: () => .5,
			path: noop,
			arc: noop,
			line: noop,
			circle: noop,
			spiral: noop,
			zap: noop,
			puff: noop,
			solid: noop,
			rock: noop,
			dust: noop,
			fissure: noop,
			wall: noop,
			lasso: noop,
			eddy: noop,
			slide: noop,
			panel: noop,
			burst: (t, p, m = 1) => hit(t, p, m * 1.14, void 0, "quake"),
			roar: (t, p, q, m = 1) => hit(t + 15, q, m, [q[0] - p[0], q[1] - p[1]], q[1] < .3 ? "impact" : "wave")
		});
		return beats(.185);
	};
}
//#endregion
//#region src/packs/frontier/catalog.js
function frontierCatalog() {
	const pigments = {
		s: ["Metal", "141c29 f29346 fff3c4"],
		p: ["Metal", "1b2b35 96c6d6 ffeaa5"],
		c: ["Earth", "351e1c cb8550 ffe6b5"],
		d: ["Earth", "4c2b21 e7bb6b fff8d8"],
		f: ["Fire", "420e0d f5490d ffd364"],
		a: ["Fire", "370f2b fa7424 fff3ba"],
		w: ["Air", "1e273c 9dc5c8 fff8d5"],
		t: ["Lightning", "29173c 7988f6 cafaff"],
		i: ["Ice", "0e233e 51bad2 e0ffff"],
		o: ["Water", "0b2937 17a6ad a5f8ee"],
		m: ["Nature", "222517 7fa450 fde690"],
		v: ["Poison", "202139 7bb832 f0fc87"],
		n: ["Shadow", "110e24 8b4974 f7986d"],
		g: ["Light", "5d291c f9ac40 fff5ce"],
		b: ["Blood", "370c1c d33331 f1b98a"],
		k: ["Arcane", "181935 5d7cb9 ffc478"]
	};
	return `S28|Groaning Gate|Iron jaws close on a shield wedge. Recoil pries up the cobbles.
p20|Bolt Deflection|A bolt skips off a fan of plates and dives into sand.
c25|Skipping Slab|A stone slab skips off the ground and sweeps under the guard.
P27|Veteran’s Shell|Rows of bucklers encircle the impact and repel incoming fire.
s23|Watch Hooks|Paired hooks stretch a steel curtain and tear it sideways.
G28|Bull Front|Two horns knock a strike upward. A headbutt lifts the ground.
c21|Shield Heel|A buried shield rim catapults stones above the guard.
s22|Offered Steel|An open guard catches a spearhead and spins it back at its source.
W29|Drawing Bastion|Air collapses behind a wall of shields and jets through its center.
S31|Breach the Stockade|A wedge forces through two lines of stakes and clears a corridor.
s21|Hip Throw|A low grip swings high and ends in a sideways slam.
B24|Uphill Suplex|A skid sweeps the legs. A backward arch drives a crater into stone.
p24|Elbow Lock|An interlocking grip snaps in a short shoulder twist.
C27|Grapple Mill|A sweeping ground spin turns into an overhead toss and heavy fall.
b19|Tendon Sweep|A low hook buckles the knee and a second blow drives it down.
p23|Bridge Pincers|Twin clamps catch a target before a ripping lift scatters filings.
S28|Saddle Drag|A taut line drags a captive along stone and abruptly lets go.
c24|Lever Roll|A roll shifts weight to the far end of a lever and splits the ground.
n22|Blind Angle|A grip vanishes just before contact. The throw returns from behind.
G32|Double Hoist|Two overhead throws cross and collide in midair.
w17|Falcon Vault|A toe launch leads to a diagonal vault and descending heel.
p19|Breath of the Fist|A squeeze of air shoots through a guard and bursts behind it.
b22|Rib Triangle|Knee, elbow and palm close a triangular trail.
W27|Heel Windmill|Kicks rotate around two rising axes with a fan of dust.
S21|Muffled Clinch|A clinch hides the flash. A delayed wave drives the block away.
c22|Knuckle Press|A fist rakes the paving and lifts a diagonal seam of rubble.
p19|Switch Guard|A hand trail stops at a crossing where a fast hook picks it up.
W24|Inverted Compass|A hand plant anchors two overhead kick arcs of different radii.
b21|Ram Shoulders|A forward burst shoves the guard aside and a spin blocks escape.
C30|Quarry Fist|A palm lifts a pillar, breaks the crown and scatters its core.
s24|Warden’s Pendulum|A chain weight swings twice and grazes the paving in a spray of sparks.
P29|Windlass|Three coils reel in an anchor and cast it backward.
c25|Sand Anchor|A buried hook tears out a block of sandstone and hauls it back.
s26|Parted Chain|A taut chain breaks at the middle. Both loose ends lash the ground.
N28|Hunter’s Noose|A ground snare snaps upward and frays into dark strands.
s23|Cliff Rebound|A weight rebounds off a pillar, winds around another and hits stone.
B29|Two Sharp Ends|Chains fly apart, swing around and cross low.
p21|Hanging Hook|A high hook drives a swinging vault into a long slide.
S31|Chain Cage|Four anchors tighten a cage. One corner releases and pivots the rest.
T30|Conduit Links|Current runs between anchors, blows out the links and calls a sky strike.
D32|Dune Gallop|Hoofbeats converge on a dune crest. The final stride kicks up sand.
S27|Crossfield Lance|A lance skims the dust, snaps and splits into two points.
C30|Axle Bounce|Parallel ruts vanish at a ledge and resume with a heavy landing.
A32|Incendiary Canister|A lobbed shell breaks open and scatters burning fragments.
S30|Ballista Tension|Ballista arms snap forward. A heavy bolt pierces two standing slabs.
D29|Trampled Bank|A rear charge crushes a ridge outward from the middle.
C34|Counterweight Sling|A short swing hurls a boulder above a wall. Debris ricochets back.
F35|Pitch Cask|A rolling cask spills twin trails that ignite from their tips.
S32|Scythed Wheels|Twin rims slice stone, break free and collide on a turn.
G37|The Last Gate|Three ram blows buckle iron doors and shear their hinges.
D31|Mantle of Sand|A gust pulls a sandy curtain upward and opens a narrow passage.
d25|Dune Runner|A serpentine furrow cuts the slope and burrows under the surface.
C34|Sandstone Bridge|Stone teeth form an arch that breaks from its keystone.
d24|Dune Edge|Wind strips the topsoil and exposes a razor ridge.
D31|Caravan Sinkhole|The ground sinks in a spiral. Gravel pours over its broken rim.
D30|Walking Columns|Wandering sand columns meet and braid around a shared axis.
C28|Fault Step|Fault plates slip in opposite directions and eject rubble.
d23|Dry Rain|A gust lifts gravel high. It rains down in a wave from the left.
D32|Buried Edges|A drifting bank exposes a fan of stone blades folding inward.
C36|Canyon Ribs|A crack races down a valley, heaving up curved ribs of stone.
F28|Heart of the Forge|Bellows stir the coals. An angled strike squeezes out a fan of metal.
a25|Split Crucible|Two streams of molten metal escape onto cold stone.
F31|Firebrand Horseshoe|Fire races along a horseshoe and shoots from its open ends.
a25|Quench|A glowing blade dips through the surface and hides in hissing steam.
F33|Burnt Span|A suspended span of flame snaps and falls onto its supports.
f23|Ember Vent|A vent releases a hot jet sheared by a crosswind.
A29|Rolling Mill|Two fiery rollers pinch a strip of hot metal and launch it sideways.
F30|Underground Fuse|Sparks sink underground and light a staircase of burning flues.
a27|Field Furnace|Four tongues of heat draw in air and merge into a plume of sparks.
F35|Flaming Crown|Raised brands lean together and the burning tip bursts outward.
I31|Icefall Break|A split runs through an ice shelf and breaks out its center.
t23|Wet Armor Arc|A flash skates across a curved guard and arcs behind it.
O29|Tidal Flail|A jet rises into a loop and splits into spray at two heights.
I27|Rime on the String|A freezing bowstring snaps and releases diverging ice needles.
T34|Walking Thunder|A discharge skips between iron stakes and grounds at either end.
i24|Icicle Shear|A descending icicle shatters in midair under a side blow.
W30|Mountain Pass Gust|Opposing winds funnel a broad front into a narrow jet.
O32|Dam Break|A wave strikes a rock wedge and curls around both flanks.
T28|Forked Charge|A descending flash splits into low forking streams.
I36|Ridge Prison|A cold wave raises slanted pillars. An inner impact breaks their tips.
m25|Thorn Barb|A rising barb drags tangled roots up from the soil.
V31|Venom Blister|A vapor blister swells in a shallow bowl and pops under a downward jab.
m24|Harpoon Retrieval|A harpoon catches the rim. Its vibrating line pries the point loose.
N28|Ash Walker|Each footprint sinks into dark dust. A silent knife springs from the last.
v23|Toxic Spatter|A thrown vial shatters against stone and covers it with settling mist.
M32|Root Nest|Crawling tendrils weave over loose wood and pin it down.
n26|Shadow Stepover|Rushing tracks cross. Their impacts register a moment later.
V29|Censer Swarm|Smoke spirals upward and releases a swarm of spinning venom needles.
m26|Bent Bough|A loaded branch springs free and sends splinters uphill.
N31|Rook Wings|Two dark veils rise from the battlefield and dive on a shared mark.
G35|Dawn Standard|A standard springs from the soil and unfurls three bands of light.
K34|Astrolabe Turn|Inclined orbits intersect and mark a vertical strike.
S29|Riven Mail|A mesh of metal links pulls apart and opens a central hole.
K32|The Absorber|Incoming projectiles freeze on a thin wall. It returns their energy in one blow.
B30|Crimson Trail|Three stacked trails merge at the base and split a stone slab.
W33|Inverted Hurricane|A broad funnel narrows above and drops in two opposing spirals.
G34|Solar Bracer|A moving lens gathers light into a wedge and burns a fissure into earth.
T33|Lightning Rod|A metal spike rises at the center to intercept lateral discharges.
K36|The Broken Hourglass|Two cones meet in midair. A diagonal slash releases their core.
A39|Siege End|Pillars buckle under fire. A final blast lifts a burning gate off its hinges.`.split("\n").map((row, variant) => {
		const [spec, short, name] = row.split("|");
		const [element, colors] = pigments[spec[0].toLowerCase()];
		return {
			id: 3001 + variant,
			cat: "vanguard-combat",
			kind: "frontier",
			short,
			name,
			variant,
			duration: Number(spec.slice(1)) * .1,
			loop: false,
			size: 1,
			energy: 1,
			mods: [],
			element,
			inspiration: "Vanguard Combat",
			scaleTag: spec[0] === spec[0].toUpperCase() ? "epic" : Number(spec.slice(1)) < 22 ? "small" : "medium",
			colors: colors.split(" ").map((c) => "#" + c)
		};
	});
}
var pack_default$29 = definePack({
	key: "frontier",
	label: "Vanguard Combat",
	search: {
		collection: true,
		reference: [
			"Vanguard Combat",
			"Momentum · Heavy Strikes",
			"impact momentum"
		],
		theme: ["sieges", 2]
	},
	catalog: frontierCatalog,
	kinds: [defineKind({
		kind: "frontier",
		score: { layered: true },
		search: { taxonomy: {
			type: "impact",
			role: "attack",
			archetype: "shockwave-ground"
		} },
		contacts: forceContacts((s, tools) => frontierScore(s.variant ?? s.id - 3001, tools))
	})]
});
//#endregion
//#region src/shared/scoreContacts.js
const quiet = /* @__PURE__ */ new Set([
	3103,
	3105,
	3142,
	3147,
	3164,
	3166,
	3168,
	3169,
	3200,
	3403,
	3404,
	3408,
	3411,
	3414,
	3418,
	3419,
	3420,
	3421,
	3425,
	3427,
	3429,
	3430,
	3432,
	3433,
	3440,
	3444,
	3448,
	3449,
	3450,
	3454,
	3459,
	3466,
	3474,
	3475,
	3477,
	3480,
	3483,
	3486,
	3490,
	4104,
	4107,
	4110,
	4119,
	4120,
	4122,
	4127,
	4158,
	4159,
	4161,
	4168,
	4176,
	4178,
	4186,
	4190
]);
const starts = [
	0,
	.088,
	.29,
	.505
];
const lengths = [
	.61,
	.74,
	.62,
	.495
];
const hits = {
	comet: [
		.47,
		"impact",
		.89,
		.36,
		.48,
		-.88
	],
	smite: [
		.485,
		"impact",
		.86,
		.34,
		0,
		-1
	],
	storm: [
		.47,
		"impact",
		.65,
		.26,
		.04,
		-1
	],
	fault: [
		.24,
		"quake",
		.53,
		.39,
		.2,
		-.91
	],
	cross: [
		.155,
		"cut",
		.4,
		.16,
		.78,
		.62
	],
	duel: [
		.17,
		"cut",
		.46,
		.17,
		-.76,
		.62
	],
	claw: [
		.17,
		"cut",
		.47,
		.19,
		.81,
		-.55
	],
	bite: [
		.485,
		"impact",
		.58,
		.22,
		0,
		-1
	],
	weight: [
		.49,
		"quake",
		.74,
		.35,
		0,
		-1
	],
	fissure: [
		.225,
		"quake",
		.57,
		.31,
		.2,
		-.89
	],
	spark: [
		.23,
		"blast",
		.4,
		.2,
		.11,
		.73
	],
	dart: [
		.32,
		"impact",
		.32,
		.16,
		.71,
		-.43
	],
	ray: [
		.24,
		"blast",
		.48,
		.21,
		.97,
		-.24
	],
	sickle: [
		.22,
		"cut",
		.35,
		.17,
		-.87,
		.42
	],
	rip: [
		.225,
		"cut",
		.36,
		.18,
		.26,
		.96
	],
	arrow: [
		.48,
		"impact",
		.32,
		.22,
		.35,
		-.84
	]
};
function scoreContacts(s) {
	if (s.loop || !Array.isArray(s.score) || quiet.has(s.id)) return [];
	const mass = s.scaleTag === "wielki" ? 1.16 : .91;
	const candidates = [];
	s.score.forEach((key, i) => {
		if (!hits[key] || i >= 4) return;
		const [f, type, power, span, x, y] = hits[key];
		candidates.push(contact(starts[i] + lengths[i] * f, type, mass * power, span, x, y));
	});
	const kept = [];
	for (const e of candidates.sort((a, b) => b.power - a.power)) {
		if (kept.every((p) => Math.abs(p.at - e.at) * (s.duration || 3) > .32)) kept.push(e);
		if (kept.length === 3) break;
	}
	return kept.sort((a, b) => a.at - b.at);
}
//#endregion
//#region src/packs/celestia/pack.js
var pack_default$28 = definePack({
	key: "celestia",
	label: "Celestial Wings",
	search: {
		collection: true,
		reference: [
			"Celestial Wings",
			"Wings · Radiant Light",
			"wings light"
		],
		theme: ["heroes", 1]
	},
	catalog: celestiaCatalog,
	kinds: [defineKind({
		kind: "celestia",
		cueStarts: () => [
			0,
			.088,
			.29,
			.505
		],
		search: { taxonomy: {
			type: "summon",
			role: "support",
			archetype: "aura-trail"
		} },
		contacts: scoreContacts
	})]
});
//#endregion
//#region src/shared/spellContacts.js
const accents$1 = {
	meteor: [
		.39,
		"impact",
		1.04,
		.34,
		-.68,
		-.89
	],
	bolt: [
		.39,
		"impact",
		.58,
		.2,
		0,
		-1
	],
	jet: [
		.39,
		"impact",
		.39,
		.18,
		0,
		-1
	],
	cannon: [
		.39,
		"blast",
		.96,
		.29,
		.12,
		-.45
	],
	bladeRain: [
		.5,
		"impact",
		.67,
		.26,
		.12,
		-.91
	],
	detonate: [
		.13,
		"blast",
		1.29,
		.48,
		.12,
		.48
	],
	burst: [
		.16,
		"blast",
		.72,
		.29,
		0,
		.7
	],
	blast: [
		.19,
		"blast",
		.68,
		.22,
		.21,
		.63
	],
	rupture: [
		.14,
		"impact",
		.53,
		.22,
		.36,
		.24
	],
	shock: [
		.19,
		"wave",
		.52,
		.32,
		0,
		-.7
	],
	wavefront: [
		.32,
		"wave",
		.48,
		.29,
		0,
		.48
	],
	teeth: [
		.13,
		"quake",
		.42,
		.34,
		0,
		.86
	],
	prongs: [
		.31,
		"cut",
		.56,
		.16,
		.29,
		-.88
	],
	scythe: [
		.3,
		"cut",
		.42,
		.14,
		-.96,
		-.24
	],
	sweep: [
		.24,
		"cut",
		.51,
		.17,
		1,
		.08
	]
};
function spellContacts({ hold = false } = {}) {
	return (s) => {
		if (s.loop || typeof s.score !== "string") return [];
		if (s.quietContacts || s.score.includes("heal") && !s.score.includes("detonate") && s.quietContacts !== false) return [];
		const pause = hold && pyreHold(s.variant);
		const schedule = spellSchedule(s.kind);
		const hits = [];
		for (const [i, cue] of s.score.split(" ").entries()) {
			const [start, duration] = schedule[i];
			let hit;
			for (const key of cue.split("+")) {
				if (!Object.hasOwn(accents$1, key)) continue;
				if (i === 0 && ![
					"meteor",
					"detonate",
					"sweep",
					"prongs"
				].includes(key)) continue;
				if (key === "jet" && !s.score.includes("blast") && !s.score.includes("burst")) continue;
				const [age, type, power, span, x, y] = accents$1[key];
				let at = start + duration * age;
				if (pause && at > pause[0]) {
					const [stop, hold] = pause;
					at = stop + hold + (at - stop) * (1 - stop - hold) / (1 - stop);
				}
				if (!hit || power > hit.power) hit = contact(at, type, power, span, x, y);
			}
			if (!hit) continue;
			const prev = hits.at(-1);
			if (prev && (hit.at - prev.at) * s.duration < .29) {
				if (prev.power < hit.power) hits[hits.length - 1] = hit;
			} else hits.push(hit);
		}
		return hits;
	};
}
//#endregion
//#region src/packs/mythos/pack.js
var pack_default$27 = definePack({
	key: "mythos",
	label: "Arcane Summons",
	search: {
		collection: true,
		reference: [
			"Arcane Summons",
			"Summons · High Magic",
			"summons magic"
		],
		theme: ["heroes", 2]
	},
	catalog: mythosCatalog,
	kinds: [defineKind({
		kind: "mythos",
		cueStarts: () => [
			0,
			.155,
			.338,
			.579
		],
		search: { taxonomy: {
			type: "summon",
			role: "support",
			archetype: "vortex-gravity"
		} },
		contacts: spellContacts()
	})]
});
//#endregion
//#region src/packs/gesture/contacts.js
const strokeCues = {
	fist: [
		.6,
		"impact",
		1.01
	],
	slash: [
		.341,
		"cut",
		.58,
		.82,
		.57
	],
	claws: [
		.341,
		"cut",
		.63,
		.88,
		-.47
	],
	sword: [
		.341,
		"cut",
		.62,
		.82,
		.57
	],
	crossing: [
		.341,
		"cut",
		.72
	],
	crash: [
		.15,
		"quake",
		1.09,
		0,
		-1
	],
	cracks: [
		.16,
		"quake",
		.75,
		0,
		-1
	],
	blast: [
		.13,
		"blast",
		1.24
	],
	reverberate: [
		.16,
		"wave",
		.67
	],
	stalagmites: [
		.19,
		"quake",
		.6,
		0,
		1
	],
	lance: [
		.49,
		"impact",
		.58,
		1
	],
	wave: [
		.36,
		"wave",
		.43,
		.68
	],
	storm: [
		.19,
		"impact",
		.59,
		0,
		-1
	]
};
const gestureContacts = (s) => s.loop ? [] : foldCues(s, phrases(gestureBeatWindows(s), strokeCues, .022));
//#endregion
//#region src/packs/gesture/pack.js
var pack_default$26 = definePack({
	key: "gesture",
	label: "Kinetic Gestures",
	search: {
		collection: true,
		reference: [
			"Kinetic Gestures",
			"Motion · Counters",
			"motion counter"
		],
		theme: ["heroes", 0]
	},
	catalog: gestureCatalog,
	kinds: [defineKind({
		kind: "gesture",
		controls: { measure: "sweep" },
		cueStarts: () => [
			0,
			.14,
			.31,
			.57
		],
		search: { taxonomy: {
			type: "slash",
			role: "attack",
			archetype: "slash-blade"
		} },
		contacts: gestureContacts
	})]
});
//#endregion
//#region src/packs/grimoire/catalog.js
function grimoireCatalog() {
	const ink = {
		gold: ["Light", "82371c ffab35 fff8be"],
		mint: ["Arcane", "163663 47efd2 fff8c0"],
		frost: ["Ice", "293381 51caff e5fffc"],
		fire: ["Fire", "921635 ff622c fff388"],
		leaf: ["Nature", "104839 74de66 fff1a6"],
		void: ["Shadow", "120a31 7449db ffad73"],
		wave: ["Water", "121954 1faec4 adffe7"],
		rose: ["Arcane", "701649 ff6996 ffeba1"],
		star: ["Cosmos", "231356 705eff 9efff8"],
		ore: ["Earth", "62232c cc793c ffe58f"],
		storm: ["Lightning", "260961 6968fd fff2b0"],
		wind: ["Air", "2a5777 70d6b7 f3fff7"]
	};
	const scores = [
		"Amber Bastion|gold 5.3 wand hive lens gild",
		"Shelter in the Snow|frost 6.4+ basin crystal hive veil",
		"Closing the Rift|mint 3.8 rip quilt hive knot",
		"Scribe’s Nullification|void 4.7 books hive erode well",
		"Beam Refraction|star 3.6 ray hive mirror dart",
		"Lantern Spire|wave 5.8+ tower lens hive sun",
		"Pollen Ward|leaf 6.1+ tree hive blossom moths",
		"Gateless Keep|ore 5.7 fault blocks hive nest",
		"A Thousand Splinters|storm 4.1 hive storm cross crystal",
		"Cushioned Blow|wind 3.5 comet tide hive feathers",
		"Silver Comma|mint 2.8 wand dart moon flareline",
		"Record of the Blaze|fire 3.7 books ray dart embers",
		"Sky Stitch|frost 4.4 quilt steps dart arrow",
		"Sunlit Dispatch|gold 3.4 sun lens ray gild",
		"Reversed Flight|star 3.9 arrow mirror dart sphere",
		"Piercing the Plate|ore 3.5 blocks ray fault erode",
		"Course Correction|storm 3.3 wand lens dart storm",
		"Upstream Thread|wave 3.7 veil dart tide knot",
		"Shadow Inquiry|void 3.9 moon ray well rip",
		"Wind from the South|wind 4.6 flock flareline dart spiral",
		"Alchemy of Ruins|gold 5.1 blocks erode gild sun",
		"Summer Effigy|gold 5.7 tower tree gild moths",
		"Coin of Fate|gold 4.4 lens altar mirror gild",
		"Golden Shroud|gold 6.1+ veil quilt gild embers",
		"Copper Root|ore 4.2 wand fault tree gild",
		"Feast of Sparks|fire 3.5 crown gild moths comet",
		"Light Beneath the Crust|gold 4.8 sphere crystal erode gild",
		"Noon Shard|gold 3.1 gild dart cross flareline",
		"Thawing Memory|frost 4.6 books crystal gild tide",
		"Brass Stair|gold 5.3 steps chimes gild blades",
		"Bottomless Well|void 6.8+ knot well sphere flareline",
		"Missing Chapter|star 5.3 books tower well erode",
		"Silence After the Storm|storm 4.9 storm well knot basin",
		"Stone Heavier Than Night|ore 4.3 fault blocks well comet",
		"Division of Space|void 4.9 mirror rip well cross",
		"Equinox|star 6.5+ sun mirror moon well",
		"Calling the Void|void 5.7 wand knot well hands",
		"Sourceless Falls|wave 6.1+ well veil chimes basin",
		"Chimney Wind|wind 4.4 tower well spiral feathers",
		"Last Ink|void 4.7 quilt well ray erode",
		"Spring in Midwinter|leaf 5.6 crystal blossom tree moths",
		"Lights on the Path|mint 6.4+ steps moths chimes flareline",
		"Whisper in Leaves|leaf 6.8+ tree knot moths flock",
		"Fabric of Rain|wave 5.1 chimes quilt veil tide",
		"Compass Rose|rose 5.9+ wand blossom star spiral",
		"Twilight Glade|star 7.4+ moon tree chimes moths",
		"House of Mist|wind 5.9 arch quilt tower veil",
		"Garden on the Cliff|leaf 5.3 blocks fault blossom lilies",
		"Unravelling Thorns|rose 4.6 knot rose erode moths",
		"Meadow Breeze|wind 4.1 blossom tide flock flareline",
		"Palace of the North|frost 6.3+ basin tower crystal crown",
		"Splitting the Geode|ore 4.6 sphere fault crystal dart",
		"Cloud Anvil|storm 4.4 storm blocks smite flareline",
		"Glass Thaw|wave 5.2 mirror crystal erode basin",
		"Obsidian Arch|void 4.9 arch crystal bow arrow",
		"Continental Shift|ore 5.7 fault steps blocks tide",
		"Ice Lute|frost 5.6+ harp chimes crystal star",
		"Inverted Mountain|ore 5.1 tower blocks hour comet",
		"Firing Clay|fire 4.8 blocks smite erode embers",
		"Glacier Wreath|frost 5.3 lilies knot crystal moon",
		"Mirror Gallery|mint 6.8+ arch mirror lens steps",
		"Storm Lens|storm 4.8 sphere lens storm smite",
		"Beyond the Water Wall|wave 5.7+ veil mirror basin moths",
		"Crooked Looking Glass|void 4.4 mirror knot rip sickle",
		"Light Interception|gold 4.1 dart lens chains star",
		"Bending the Horizon|star 5.2 tide lens mirror sphere",
		"Last Ray of Winter|frost 4.3 crystal lens ray moon",
		"Reflected Bloom|rose 6.7+ basin blossom mirror rose",
		"Spark Magnification|fire 3.8 embers lens sun comet",
		"Line of Sight|wind 3.9 wand mirror bow flareline",
		"Windborne Library|wind 6.9+ books tower flock quilt",
		"Sealing Wax|rose 4.4 wand quilt altar gild",
		"Endless Page|star 7.2+ books knot hour spiral",
		"Spell Written in Rain|wave 4.9 veil books wand ray",
		"Burnt Parchment|fire 4.1 books quilt erode embers",
		"Stellar Manuscript|star 6.1 wand books lens star",
		"Ice Lace|frost 5.1 knot quilt crystal cross",
		"Forest Tale|leaf 5.8 books tree blossom chimes",
		"Black Margin|void 4.6 books mirror erode rip",
		"Ciphered Map|mint 4.8 quilt sphere steps dart",
		"Midday Bell|gold 5.5 hour chimes sun flareline",
		"A Minute to Dawn|rose 6.4+ moon hour lens blossom",
		"Last Drop Echo|wave 5.3 basin chimes sphere tide",
		"Loop of Seasons|mint 7.8+ hour tree crystal blossom",
		"Night Clock|star 7.6+ sphere hour knot chimes",
		"Sand of Memories|ore 4.6 hour erode steps gild",
		"Storm Between Pages|storm 4.5 books chimes storm dart",
		"Enchanted Monsoon|wave 5.8 knot spiral veil ray",
		"Solstice Fire|fire 5.6 star tower sun embers",
		"Orchard Reborn|leaf 6.5 erode tree moths blossom",
		"Citadel of a Thousand Mirrors|mint 6.8 tower mirror hive ray",
		"Death of a Constellation|void 6.4 star well erode gild",
		"Porcelain Sky|frost 6.5 quilt arch crystal fault",
		"Grand Revision|star 7.1 books knot lens flareline",
		"March of Giants|ore 5.8 steps blocks tower storm",
		"Timeless Garden|leaf 8.2+ hour blossom tree quilt",
		"Final Bulwark|storm 6.3 chains hive storm erode",
		"Solar Library|gold 7.3 books sun tower gild",
		"Falling Ocean|wave 6.7 well sphere veil crystal",
		"Dawn After a Thousand Winters|rose 7.8 crystal chimes blossom sun"
	];
	const cues = {
		wand: "Wand",
		hive: "Hex ward",
		lens: "Lens",
		gild: "Gold dust",
		crystal: "Crystals",
		quilt: "Woven runes",
		knot: "Knot",
		erode: "Disintegration",
		well: "Well",
		ray: "Beam",
		mirror: "Mirrors",
		dart: "Volley",
		tower: "Tower",
		blossom: "Bloom",
		moths: "Moths",
		blocks: "Blocks",
		flareline: "Flash",
		chimes: "Chimes",
		basin: "Vortex",
		veil: "Curtain",
		rip: "Rift",
		books: "Books",
		sun: "Sun",
		tree: "Tree",
		fault: "Cracks",
		nest: "Cage",
		storm: "Storm",
		cross: "Slash",
		comet: "Comet",
		tide: "Wave",
		feathers: "Feathers",
		moon: "Moon",
		embers: "Embers",
		steps: "Stairs",
		arrow: "Arrows",
		sphere: "Orbit",
		flock: "Flight",
		spiral: "Spiral",
		altar: "Seal",
		crown: "Crown",
		blades: "Blades",
		hands: "Hands",
		star: "Star",
		arch: "Gate",
		lilies: "Lilies",
		rose: "Rose",
		smite: "Smite",
		bow: "Bow",
		harp: "Harp",
		hour: "Hourglass",
		sickle: "Sickle",
		chains: "Chains"
	};
	return scores.map((s, i) => {
		const [short, config] = s.split("|"), [key, len, ...score] = config.split(" ");
		const [element, colors] = ink[key], duration = parseFloat(len);
		const describe = score.map((x) => cues[x]).join(" → ");
		return {
			id: 3401 + i,
			cat: "ancient-grimoire",
			kind: "grimoire",
			short,
			name: describe,
			colors: colors.split(" ").map((x) => "#" + x),
			mods: [],
			size: 1,
			energy: 1,
			duration,
			loop: len.endsWith("+"),
			variant: i,
			element,
			scaleTag: i >= 90 || duration >= 5.2 ? "epic" : "medium",
			inspiration: "Ancient Grimoire",
			score
		};
	});
}
//#endregion
//#region src/packs/grimoire/pack.js
var pack_default$25 = definePack({
	key: "grimoire",
	label: "Ancient Grimoire",
	search: {
		collection: true,
		reference: [
			"Ancient Grimoire",
			"Circles · Beam Arrays",
			"grimoire beams magic"
		],
		theme: ["arcane", 0]
	},
	catalog: grimoireCatalog,
	kinds: [defineKind({
		kind: "grimoire",
		cueStarts: () => [
			0,
			.088,
			.29,
			.505
		],
		search: { taxonomy: {
			type: "seal",
			role: "support",
			archetype: "rune-seal"
		} },
		contacts: scoreContacts
	})]
});
//#endregion
//#region src/packs/curse/catalog.js
const palette$1 = {
	flux: "Arcane 07011c a313ff 69fcff",
	red: "Blood 100110 f11838 ffad7c",
	force: "Cosmos 000419 3954fb 05ffef",
	ion: "Lightning 0e002c 744af8 f7fbff",
	noir: "Shadow 02031d 224a9b 8dfff1",
	acid: "Poison 091e26 72db26 c6ffb1",
	amber: "Earth 100920 d85910 ffc935",
	shrine: "Light 170108 d6a749 fff49e",
	ember: "Fire 160816 f13808 ffde76",
	scar: "Shadow 080014 8e1743 f481cd",
	jade: "Arcane 011a26 00b184 a7ffef",
	edge: "Metal 050925 83a5dd fbf9ec"
};
const words$1 = {
	sink: "gravity well",
	repel: "repulsion",
	lens: "lens",
	split: "fission",
	spark: "plasma arc",
	cage: "cage",
	boil: "boil",
	fault: "fault",
	null: "hollow core",
	tooth: "jaws",
	cuff: "manacles",
	grid: "grid",
	punch: "punch",
	nail: "nail",
	ink: "ink blot",
	sigil: "sigil",
	sting: "sting",
	rift: "displacement",
	eclipse: "eclipse",
	spine: "spine",
	veilwall: "wall",
	divide: "breakup"
};
const rows$4 = `Weight of Absence|force 3.8 L 00glint 10sink 23lens 32null 48spark 59repel 69shards
Broken Poles|flux 3.25 L 00split 17cuff 28spark 37drain 49punch 61divide
Floating Cobblestones|amber 3.71 M 00quake 09lift 22shards 33sink 45press 56fault 65plume
Pressure Fold|jade 2.8 M 00wave 14lens-22 26rift 38line 52repel 68gust
Anchor of Matter|noir 3.84 L 00orb 13nail 29cuff 41chain 50sink 64scar
Endless Exhale|ion 4.7 L 00spiral 13lens 26dome 37null 50helix 60repel 71mist
Pulse in a Vacuum|red 3.49 M 00floor 15punch 26eclipse 39sink 49roar 61spark
Reversed Plumb|force 4.01 L 00spine 11press 24invert 32lift 46split+90 56repel 71sky
Scale of Shadows|scar 3.41 M 00mirror 12cuff 22hour 32ink 48sink 64veil
Bent Horizon|flux 4.5 L 00line 14fault 21lens 37null 49rift 61divide 69flare
Storm Knuckles|ion 2.43 M 00spark 15palm 25punch 44bolt 54spray 65roar
Buried Fist|amber 2.94 L 00pool 09fault 19spires 35punch+55 46lift 61quake
Serpentine Reprisal|acid 3.18 M 00wisp 12spine 25hook 36sting 50tooth 68mist
Collision of Scars|red 3.36 L 00scar 15split 23punch-35 33punch+35 43cross 53ink 67repel
Second of Silence|noir 2.86 M 00clock 12null 26hour 39nail-49 57punch 67glint
Palm Ignition|ember 2.75 M 00boil 21palm 34spark 47punch 54flame 70plume
Strike from the Mirror|jade 3.08 M 00square 13mirror 23rift 34punch+20 51fork 61shards
Ram Elbow|edge 2.55 M 00bars 16cuff 30hook-28 41punch+12 53fault 69spray
Midnight Kick|flux 2.67 M 00mist 13scoop 25arc+29 34spark 47repel 62ribs
Fifth Bone|scar 3.41 L 00spine 16ribs 25tooth 41punch 50ink 60shards 73veil
Signed Sentence|scar 4.75 L 00pages 14quill 25ink 33script 48sigil 59nail 68lock
Black Tide|noir 4.02 L 00pool 12ink 23wave 34veilwall 47tooth 61spray
Spilled Testament|red 3.31 M 00seal 12fault 24drain 32ink 43pages 58divide 69mist
Drop on Glass|flux 3.72 M 00mirror 09droplet 22ink 32web 42lens 56scar 68shards
Lightning Graffiti|ion 3.98 L 00grid 13brush+19 21ink 37spark 49zig 59sigil 70bolt
Squid Eye|noir 4.24 L 00mist 10braid 23ink 35eye 46spine 55sting 69sink
Ink Lips|scar 3.65 M 00brush 13brush+180 26tooth 35ink 47roar 61needles
Blurred Map|jade 4.23 L 00pages 12grid 24pool 36ink 48rift 61gate 73invert
Night Blister|acid 3.44 M 00thorn 13boil 26ink 39orb 50divide 63swarm
Fire Calligraphy|ember 3.7 L 00glint 11script 25ink 38flame 46sigil 61sun 73spray
Oath of Six Walls|shrine 5.41 L 00polygon 11floor 20cage 33veilwall 45sigil 59lock 71halo
Doorless Cell|force 4.48 L 00grid 11bars 24box 32cuff 45null 54press 65divide
Courtyard of Whispers|scar 4.96 L 00mist 13gate 23veilwall 34wisp 45eye 57cage 67seal
Cornered Flame|ember 3.85 L 00flame 12ribs 22cage 35boil 48sun 58split 68plume
Great Clamp|edge 4.54 L 00chain 12twin 24cuff 36tooth 47lock 57nail 68shards
Mirror Loop|jade 4.19 L 00mirror 11lasso 22rift 36cage 44lens 56invert 66sky
Buried Altar|amber 4.9 L 00spires 12gate 24sigil 37press 48fault 58quake 70mist
Double Partition|ion 4.02 L 00line 14grid 27split 39veilwall 50spark 63shards
Acid Chamber|acid 4.28 M 00pool 14boil 25bars 37dome 48tooth 59mist 71rain
Membrane Beyond|flux 4.87 L 00veil 12eclipse 23web 36lens 48sting 58rift 70waves
Venom Stitch|acid 2.91 M 00scar 16zig 24sting 34thorn 48boil 63spray
Raven Rib|noir 3.45 M 00quill 13spine 27ribs 40wings 54sink 68ink
Avalanche Teeth|edge 3.8 L 00rain 12spires 23tooth 34fall 47shards 58fault 70quake
Salamander Crest|ember 3.74 M 00comet 13boil 24spine 38flame 50crown 63fan
Beast Beneath|red 4.19 L 00orb 13ribs 21palm 37tooth 47ink 58spine 72roar
Copper Bird|amber 3.82 L 00quill 14wings 26lift 36spark 49sting-32 58fall 70plume
Tongue of Dusk|scar 3.11 M 00eye 14tooth 26braid 40sting+12 51hook 64ink
Mantis Armor|jade 3.69 M 00polygon 12cage 24fork 36hook-30 47sting 60split 74shards
Tempest Scales|ion 4.1 L 00spine 11spark 20ribs 36helix 44bolt 58divide 69mist
Gravity Maw|force 4.69 L 00lens 10orb 22sink 35tooth 47null 56drain 68eclipse
Zenith Nail|shrine 3.5 L 00sun 13nail 28seal 41bolt 53quake 66halo
Two-Sided Knife|edge 2.58 S 00line 15split 29dart 38cross 52spark 64scar
Wall Piercer|force 3.44 M 00veilwall 14arrow 23lens 37nail-90 49rift 64shards
Three Sentences|scar 3.34 L 00tri 13nail-29 20nail+29 27nail 39ink 52sigil 65press
Orbital Puncture|flux 3.97 L 00clock 12spiral 22lens 32sting+45 42eclipse 55comet 68divide
Long Reckoning|red 3.5 M 00chain 15nail-40 29cuff 42drain 55tooth 68spray
Shrapnel Threads|edge 3.75 M 00web 15needles 27spark 39split 53shards 61fan 72roar
Overload Blade|ion 3.02 M 00reed 13spark 25line+18 39fault 49bolt 64repel
Ember Harpoon|ember 3.22 M 00flame 13nail-70 25hook 38chain 51press 65boil
Dead Light Javelin|noir 3.48 L 00halo 12null 26dart 37sting-20 47scar 60ink 69sky
Vacuum Equation|force 5.2 L 00pages 11grid 23lens 32hour 45null 56sink 68divide
Division by Shadow|noir 4.51 L 00eclipse 12mirror 26split 39rift 50divide 64sky
Curve of Time|jade 4.42 M 00clock 13hour 27spine 37invert 47lens 58sigil 70glint
Fatal Chessboard|scar 4.7 L 00floor 12grid 24square 36nail 48ink 60cage 72press
Echo Cube|ion 4.08 L 00roar 12box 25spark 33grid 46repel 58dome 71waves
Axis Sever|edge 3.6 M 00grid 12line 25reed 35cross 47divide 56split 67shards
Clock of Captives|shrine 4.9 L 00halo 14cuff 22clock 34bars 43hour 56lock 69sigil
Between Points|flux 4.3 L 00twin 11spark 24knot 33lens 45rift 57punch 70spray
Broken Continuum|force 4.67 L 00gate 09rift 21line 34fault 46grid 59divide 71mist
Prayer of Numbers|jade 4.32 L 00script 11sigil 23polygon 36grid 47spiral 55lotus 68glint
Well Beneath the City|noir 4.85 L 00spires 12quake 25sink 36fault 46hole 57invert 69plume
Molten Fissure|ember 3.81 L 00scar 11fault 25boil 37jet 48flame 59divide 71spray
Thunder Wall|ion 4.12 L 00bolt 13spark 23veilwall 35press 47roar 60fault 69rain
Desert Tribunal|amber 4.52 L 00gust 14gate 25tooth 37sigil 47nail 58quake 68plume
Heart Pillar|red 3.52 M 00glint 11punch+90 24spine 34lift 48jet 56ink 70rain
Blight Bloom|acid 4.29 L 00floor 12boil 26lotus 38thorn 47sting 60swarm 70mist
Far Bank|jade 4.71 L 00pool 12rift 25mirror 38wave 48veilwall 59drain 72sky
Shard Underfoot|edge 2.85 S 00glint 14shards 28fault 40sting+90 56spray 69floor
Black Star Rising|flux 5.08 L 00floor 10lift 23null 35eclipse 47sun 58spark 70sky
Sacrificial Chasm|scar 4.8 L 00seal 14nail 26fault 35ink 46tooth 56hole 70mist
Betrothed to Shadow|scar 4.02 M 00wreath 13cuff 26mirror 38ink 49sigil 61lock
Torn Ribbon Curse|red 3.6 M 00braid 14knot 26split 39scar 49divide 63spray
Oath of Thorns|acid 3.98 M 00thorn 13cuff 25sting 36seal 48ink 58swarm 69veil
Ash Witness|amber 4.23 L 00plume 12eye 22spine 34sigil 45press 58divide 69gust
Untouchable Vault|shrine 4.62 L 00box 12chain 26lock 34cage 46repel 58sun 71seal
Fire Pact|ember 4.41 L 00palm 13sigil 25flame 37cuff 49spark 59crown 71plume
Witness of the Void|noir 3.98 M 00eye 10grid 22cuff 36null 50nail 60eclipse 73mist
Liar's Noose|jade 3.72 M 00script 12lasso 25cuff 37chain 48sink 61knot 69glint
Law of Lightning|ion 4.33 L 00pages 11sigil 24bolt 35spark 45polygon 55nail 70seal
No Return|force 4.78 L 00gate 11null 22veilwall 35cuff 48seal 60rift 71repel
Dimensionless Night|flux 5.97 L 00grid 09drain 18lens 28split 37null 47spark 57eclipse 66divide 74sky
Cathedral of Teeth|scar 5.63 L 00gate 10spires 19ribs 29tooth 40dome 53ink 62roar 72quake
Storm Devourer|ion 5.62 L 00rain 10bolt 19spark 28sink 38cage 49boil 58repel 69flare
Burnt Geometry|ember 5.85 L 00square 11grid 21box 28boil 38fault 47flame 57divide 70plume
Red Circle of Guilt|red 5.91 L 00floor 11sigil 20chain 31cuff 39punch 49ink 60eclipse 71rain
Heart of a Heavy Star|force 6.1 L 00sky 10orb 18sink 29lens 38null 49spine 59sun 69repel
Leaden Sanctuary|edge 5.64 L 00bars 10veilwall 22cage 31nail 40press 51shards 61fault 70quake
Garden of Final Sleep|jade 6.04 L 00mist 10pool 21lotus 31spine 41eye 51rift 61eclipse 70swarm
Womb of Shifting Earth|amber 5.55 L 00fault 11quake 22tooth 32boil 40lift 50spires 60divide 69plume
Beyond Zero|noir 6.45 L 00glint 08split 17rift 26hour 36sink 43null 52invert 61repel 70sky`;
const descriptor$1 = {
	palette: palette$1,
	words: words$1,
	kind: "curse",
	category: "cursed-seals",
	firstId: 3501,
	inspiration: "Cursed Seals"
};
function curseCatalog() {
	return techniqueRows(rows$4, descriptor$1);
}
//#endregion
//#region src/packs/curse/pack.js
var pack_default$24 = definePack({
	key: "curse",
	label: "Cursed Seals",
	search: {
		collection: true,
		reference: [
			"Cursed Seals",
			"Dark Sigils · Domains",
			"cursed energy dark domain"
		],
		theme: ["shadows", 0]
	},
	catalog: curseCatalog,
	kinds: [defineKind({
		kind: "curse",
		search: { taxonomy: {
			type: "seal",
			role: "support",
			archetype: "rune-seal"
		} },
		contacts: spiritContacts
	})]
});
//#endregion
//#region src/packs/pyre/pack.js
var pack_default$23 = definePack({
	key: "pyre",
	label: "Pyrokinesis",
	search: {
		collection: true,
		reference: [
			"Pyrokinesis",
			"Flame · Ignition",
			"pyrokinesis fire flame"
		],
		theme: ["elements", 1]
	},
	catalog: pyreCatalog,
	kinds: [defineKind({
		kind: "pyre",
		controls: { measure: "fire" },
		cueStarts: (s) => s.variant >= 50 && s.variant < 60 ? [
			0,
			.126,
			.29,
			.7
		] : [
			0,
			.126,
			.29,
			.531
		],
		search: { taxonomy: {
			type: "fire",
			role: "attack",
			archetype: "fire-plume"
		} },
		contacts: spellContacts({ hold: true })
	})]
});
//#endregion
//#region src/packs/prism/pack.js
var pack_default$22 = definePack({
	key: "prism",
	label: "Neon Geometry",
	search: {
		collection: true,
		reference: [
			"Neon Geometry",
			"Prisms · Faceted Burst",
			"neon geometry prism"
		],
		theme: ["elements", 2]
	},
	catalog: prismCatalog,
	kinds: [defineKind({
		kind: "prism",
		search: { taxonomy: {
			type: "crystal",
			role: "attack",
			archetype: "debris-fracture"
		} },
		contacts: forceContacts((s, tools) => {
			if (s.script) prismScore(s.script, tools);
		})
	})]
});
//#endregion
//#region src/packs/breath/catalog.js
const palette = {
	wave: "Water 02185a 008cd6 bbfff9",
	ice: "Ice 163a68 55dbfb f7ffff",
	spray: "Water 09113a 00bba4 cbfff6",
	fog: "Air 182552 8abee8 f1ffef",
	peach: "Nature 521049 f16081 ffe3bb",
	grove: "Nature 11211f 5ab14d ffef7c",
	sun: "Fire 4a071d ff3706 ffef5f",
	dawn: "Light 3a0d26 ff8a31 ffffbc",
	storm: "Lightning 2d1456 8659ff c6ffff",
	volt: "Lightning 45201c ffa721 fffff7",
	ore: "Metal 11223d aab9ce fff6dd",
	dusk: "Shadow 140934 7632b5 f5bbff",
	sand: "Earth 3d180c c9763a ffd48a",
	wind: "Air 073234 19d69b ebffcd",
	rose: "Poison 341441 ae49d9 ffbded",
	ruby: "Blood 4d0828 e31b38 ffc8ac"
};
const words = {
	crest: "breaker",
	fin: "fin",
	river: "current",
	ripple: "ripple",
	cascade: "cascade",
	coil: "water coil",
	oar: "oar",
	talon: "talons",
	scorch: "scorch",
	cinder: "firebrands",
	blaze: "ring of fire",
	mane: "mane",
	rush: "dash",
	sparkline: "electric edge",
	strike: "lightning strike",
	rail: "lightning trail",
	fern: "fern",
	petal: "petals",
	leaf: "leaf",
	cliff: "cliff",
	silk: "silk",
	drift: "drift",
	lunar: "crescent",
	furrow: "furrow"
};
const rows$3 = `Rising Breaker|wave 3.65 L 00pool 09river 21crest 35foam 44arc+22 54fin 67spray
Current at My Back|spray 3.04 M 00wisp 14river-17 28rush 42scoop 55ripple 67mist
Waterfall Edge|wave 3.38 L 00rain 12cascade 27reed 38pool 49crest 62foam
Cup of the Spring|spray 3.96 M 00droplet 12ripple 25oar 36lotus 48jet 62mist
Coiled River|wave 3.6 M 00river 14coil 24drain 39hook 51foam 65spray
Azure Fin|ice 2.72 M 00pool 13fin 26line+12 39rush 49slice 66ripple
Steaming Cut|spray 3.02 M 00mist 15oar-23 27wave 37sparkline 48foam 64plume
Twin Harbors|wave 3.44 L 00twin 10oar 20oar+180 33crest 47cross 56ripple 69spray
Wheel of the Deep|wave 4.27 L 00drain 14coil 26halo 37fin 47arc-45 60cascade 71pool
Ocean Floor|spray 4.61 L 00mist 10river 21dome 31press 44quake 56jet 64crest 73foam
Campfire Claw|sun 2.72 M 00glint 15talon 26scorch-12 42cinder 56fan 69plume
Split Torch|sun 3.41 L 00flame 13fork 24mane 37twin 48scorch+25 60spray
Kindling Circle|dawn 3.28 M 00floor 14cinder 28blaze 40lift 50palm 66sun
Flame Gallop|sun 2.96 L 00rush 10mane 26hook 36scorch 52flare 65plume
Hearth Dance|sun 4.31 L 00pool 12flame 26scorch+36 36arc-32 44blaze 56cinder 68mist
Sun Leap|dawn 3.57 L 00scoop 10lift 23rush+32 38sun 51fall 61cinder 72quake
Glowing Trail|sun 3.02 M 00furrow 12rush 27scorch 38line 49flame 62gust
Forge Roar|dawn 3.81 M 00glint 12cinder 28roar 39mane 50fan 62blaze 72spray
Meteor Trace|sun 3.43 L 00sky 12comet 23scorch-43 36quake 48cinder 60spires 71plume
Scarlet Wildfire|ruby 4.57 L 00brush 11scorch 21cross 34blaze 43wings 54mane 65cinder 74mist
Raindrop Dash|volt 2.57 M 00rain 13rush 25sparkline 38dart 49strike 65spray
Cloud Edge|storm 3.62 L 00mist 12rail 24line 36sparkline+25 45fork 59bolt 71roar
Thunder Trident|volt 3.14 M 00tri 14rail 27fork 36strike 51needles 66quake
Lightning in the Sheath|volt 2.34 S 00glint 17line 29sparkline 43rush 59flare 69scar
Tempest Arch|storm 3.47 L 00bolt 13scoop 25sparkline-14 40dome 52rail 64rain
Grass Spark|volt 3.12 M 00fern 12glint 27rail 39furrow 54cinder 64gust
Divided Sky|storm 3.98 L 00sky 12scar 25strike 34cross 45sparkline 57shards 70mist
Return Current|storm 3.28 M 00river 11sparkline 25invert 34rail+180 49hook 62bolt
Silver Lightning Rod|ore 3.65 L 00reed 10lift 24strike 33helix 48bars 60sparkline 70spray
Chain of Sparks|volt 3.74 L 00glint 11rush-18 20rail+26 31zig 43rush+19 51sparkline 62strike 73roar
Moorland Streak|fog 3.19 M 00mist 11drift 26wisp 39silk 51line-15 66gust
Turning Fern|wind 3.61 M 00leaf 11fern 23spiral 33arc 47swarm 58drift 69mist
Wind Wedge|wind 2.74 M 00gust 14rush 24fork 37talon 51fan 65drift
Unseen Step|fog 3.76 M 00floor 10mist 24rush 34veil 44lunar 54wisp 67ripple
Migration Arc|wind 3.92 L 00quill 14swarm 25leaf 37wings 48scoop 61drift 71sky
Cloud Ribbon|fog 4.22 L 00mist 11silk 25braid 38drift 52helix 63dome 72rain
Quiet Circle|wind 4.11 M 00pool 14ripple 26wreath 39leaf 48lasso 60silk 72mist
Swallow Curtain|fog 3.23 M 00veil 14talon 27twin 42wings 51rush+25 67quill
Vertical Squall|wind 3.62 L 00furrow 11jet 21drift+60 36lift 49reed 62gust 72swarm
Silent Eye of the Gale|fog 4.65 L 00drift 12spiral 25eye 38hole 49silk 58invert 69roar
Petals After Rain|peach 3.83 M 00rain 11ripple 23leaf 34petal 49lotus 61gust 73swarm
Bud in a Closed Palm|peach 3.32 S 00palm 15knot 27lotus 37petal 52fan 67glint
Orchid Venom|rose 3.69 M 00thorn 13leaf 26needles 37dart 46petal 58spray 70mist
Fern on Stone|grove 3.85 L 00cliff 12scar 25fern 39lift 50leaf 63scoop 71swarm
Bough Turn|grove 3.14 M 00reed 14fork 23fern 38hook 51arc 65leaf
Late Summer Fragrance|peach 4.13 L 00wisp 13silk 26wreath 37petal 49drift 60sky 69mist
Twilight Sting|rose 2.78 M 00glint 11wings 25rush-29 34needles 44talon 56petal 68veil
Rose Maze|peach 4.4 L 00floor 12thorn 23fern 36spiral 49petal 57cross 70lotus
Green Rain|grove 3.86 M 00leaf 14swarm 25rain 38furrow 50fern 62wreath 73glint
Nectar Trap|rose 4.25 L 00droplet 12petal 24pool 37drain 47thorn 57ribs 69swarm
First Fault|sand 3.32 L 00quake 13furrow 28cliff 42palm 53shards 65plume
Iron Trail|ore 2.75 M 00chain 14rush 27furrow 38line 49sparkline 65scar
Avalanche Edge|ice 3.88 L 00cliff 14flake 27fall 38drift 48shards 59arc 71mist
Broken Looking Glass|ore 3.33 M 00mirror 13talon 29cross 39shards 53lunar 66spray
Dune Wall|sand 4.01 L 00gust 12drift 26cliff 40wave 54scoop 64plume 74mist
Steel Cable Knot|ore 3.67 M 00braid 15knot 24chain 37lasso 49rush 58sparkline 69lock
Precipice Edge|sand 3.47 L 00cliff 13line 24scar 39fall 47furrow 58quake 70shards
Wolf Teeth|ore 3.24 M 00roar 14talon+24 24fork 36hook 52twin 65spray
Snow Shelf|ice 3.63 L 00drift 11furrow 24cliff 34spires 48flake 58shards 68rain
Column of Dust|sand 4.17 L 00floor 12furrow 25plume 36helix 49lift 61drift 72sky
Crescent on Water|dusk 3.96 M 00pool 11lunar 23mirror 37oar 51ripple 62sky 71mist
Sickle Glint|ore 2.49 S 00glint 11hook 24lunar-36 37rush 50line 67spray
Silver Full Moon|ice 4.41 L 00sky 12lunar 24halo 36orb 50cascade 62flake 71mist
Comet Braid|dusk 4.25 L 00quill 12silk 22braid 35comet 48lunar 59shards 70sky
Shadow on the Summit|dusk 4.12 L 00cliff 13veil 25lunar 38fall 50talon 62plume 72mist
New Moon Mirror|dusk 3.59 M 00mirror 14hole 24lunar 39invert 52scar 68glint
Severed Constellation|storm 4.51 L 00sky 13lunar 26cross 37sparkline 49shards 58rail 70spray
Night Under Snow|ice 4.08 L 00mist 12drift 27lunar 41flake 54ripple 67pool
Clock of Clear Skies|dawn 4.56 L 00clock 12lunar 24hour 36silk 48sun 61lift 73sky
Crown Eclipse|dusk 4.9 L 00crown 10halo 25lunar 37veil 47hole 60talon 70roar
Acrobat's Ribbon|peach 3.25 M 00silk 16scoop 27invert 37rush-15 47lasso 63petal
Spinning Whip|ruby 3.47 M 00knot 11silk 24spiral 36hook 51scorch 65scar
Dancing Sleeves|peach 4.45 L 00twin 10silk 23mirror 34wings 45silk+180 58lotus 69petal
Vine Braid|grove 3.96 M 00fern 11braid 23silk 36knot 49leaf 60swarm 71gust
Stream Serpent|spray 3.83 L 00river 13silk 26coil 40dart 51fin 61crest 71foam
Thread of Fire|sun 3.29 M 00glint 13wisp 26silk 37scorch 52cinder 66mist
Wind Beneath the Cloak|wind 3.56 M 00veil 15gust 24silk 39lift 51rush 67drift
Scarlet Knot|ruby 3.84 M 00silk 12lasso 25knot 39palm 50cross 61petal 70spray
Nine Bends|rose 3.49 L 00zig 11silk 26thorn 36chain 48dart 58talon 70swarm
Scarf in a Blizzard|ice 4.38 L 00rain 12silk 26drift 37helix 49flake 62rush 71mist
Rainbow Over the Falls|spray 4.52 L 00cliff 11cascade 23foam 32halo 43lunar 52crest 67spray
Baptism by Lightning|storm 4.19 L 00pool 11ripple 22strike 34jet 47sparkline 57cascade 70mist
Magma River|sun 4.05 L 00furrow 13river 24flame 37crest 47scorch 60cinder 70plume
Water Lily|peach 4.43 L 00pool 10ripple 21leaf 34oar 45lotus 56foam 68petal
Sandstorm|sand 4.65 L 00gust 12furrow 22drift 34helix 46cliff 56talon 67plume
Sunlit Thunder|volt 4.24 L 00sun 12strike 22rail 36mane 48sparkline 59blaze 71roar
Bloom on Ice|ice 4.74 L 00flake 10cliff 23fern 35shards 47petal 57cascade 69mist
Flower in Moonshadow|dusk 4.96 L 00lunar 12veil 24leaf 37lotus 50talon 59petal 71sky
Northern Lights|wind 4.46 L 00sky 11silk 22drift 33wave 44sparkline 57wings 67mist
Forge Awakening|ore 4.51 L 00cliff 12reed 25cinder 37strike 49scorch 59chain 68shards
Great Ocean Arc|wave 5.79 L 00pool 09river 20crest 29coil 38fin 47arc+24 57cascade 68foam 74spray
Day of Burning Skies|sun 5.98 L 00sky 10sun 20mane 31rush 39scorch 49blaze 56wings 68cinder 74plume
Storm Hunter|volt 5.28 L 00rain 10rail 19rush 26strike 35talon 43sparkline 52zig 61bolt 71roar
Flowers on Four Winds|peach 5.72 L 00fern 10leaf 20gust 33silk 42petal 54wings 61drift 70lotus
Ridge of the Earth|sand 5.97 L 00furrow 10quake 21cliff 31spires 41rush 51cross 60shards 71plume
Moon Between Worlds|dusk 6.04 L 00sky 10mirror 19lunar 31drain 41veil 52arc-23 61lunar+170 70spray
White Gorge|ice 5.67 L 00cliff 10cascade 21drift 31flake 42talon 50fall 59shards 70mist
Torn Silk Sky|ruby 5.39 L 00wisp 11silk 20braid 30rush 37sparkline 47scorch 57scar 68petal
Forest Spirit Vortex|grove 5.95 L 00floor 10fern 21leaf 32swarm 41helix 50drift 61wreath 70sky
Breath of First Light|dawn 6.37 L 00glint 09lunar 18lift 28sun 38rush 46mane 56blaze 64sparkline 72wings`;
const descriptor = {
	palette,
	words,
	kind: "breath",
	category: "elemental-swordplay",
	firstId: 3801,
	inspiration: "Elemental Swordplay"
};
function breathCatalog() {
	return techniqueRows(rows$3, descriptor);
}
//#endregion
//#region src/packs/breath/pack.js
var pack_default$21 = definePack({
	key: "breath",
	label: "Elemental Swordplay",
	search: {
		collection: true,
		reference: [
			"Elemental Swordplay",
			"Fluid Cuts · Forms",
			"swordplay forms water fire"
		],
		theme: ["blades", 1]
	},
	catalog: breathCatalog,
	kinds: [defineKind({
		kind: "breath",
		controls: { measure: "sweep" },
		search: { taxonomy: {
			type: "slash",
			role: "attack",
			archetype: "slash-blade"
		} },
		contacts: spiritContacts
	})]
});
//#endregion
//#region src/shared/cueScores.js
function biomeScores(start, cat, kind, inspiration, swatches, scores) {
	const lexicon = Object.fromEntries(`creep ground veins
lotus energy bloom
stamen luminous filaments
swarm spark swarm
trunk twisted columns
arch ward arch
hanging hanging strands
fern feather fan
jaws snapping jaws
spit debris arc
fall falling seeds
grove rising spires
mushroom cloud bloom
web web
hood dome
lance straight thrust
spray spray
petals falling petals
braid double braid
tide surge
branch branching streams
lattice grid
tether coiled thread
cocoon cocoon
burst detonation
crown spiked crown
bow drawn bow
dart converging darts
shards shard volley
spine rising spikes
sickle crescent
twin twin slashes
coil coil
whip whip
snare closing snare
basket woven cage
inward compression
cut cleave
split rift
spiral spiral
needles needle volley
claw claw marks
crash vertical strike
fork fork
frond spreading fronds
surf breaking wave
wing wingspan
wakes ground wake
bell bell
trident trident
spring jet
shelf shelf
cataract waterfall
rib vault
helix double helix
veil veil
fountain fountain
fan fan
shoal shoal
pool pool
knot knot
auger auger
break breakup
rain rain
twister funnel
fissure fissure
geysers geysers
plates breach
islands levitation
field force field
crush recoil
glass hourglass
dunes dunes
tremor vibration
comet comet
stairs staggered ledges
leaves foliage
plume smoke column
bolt lightning
prism prism
dew dew condensation
funnel mist intake
cap storm front
hail hail
orbit satellite orbit
slug projectile strike
ash ash gust
pressure pressure wave
river river current
flare plasma flare
cross weapon clash
edge blade arc
ward spell shield
drill rush
parry parry
axe axe
wedge ice wedge
sabre running cut
counter riposte
steel steel storm`.split("\n").map((s) => [s.slice(0, s.indexOf(" ")), s.slice(s.indexOf(" ") + 1)]));
	const fast = new Set("spit lance dart burst spray shards cut twin sickle whip split needles claw crash wakes fan shoal auger break tremor comet bolt slug pressure flare cross edge drill parry axe sabre counter steel".split(" "));
	return scores.trim().split("\n").filter(Boolean).map((line, variant) => {
		const [short, plan] = line.split("|");
		const [pigment, length, direction, ...parts] = plan.split(" ");
		const [element, hex] = swatches[pigment];
		const path = parts.map((part) => {
			const [, shape, onset, angle = "0", scale = "1"] = part.match(/^([a-z]+)(\d+)(?:\/(-?\d+))?(?:\/([.\d]+))?$/);
			return {
				shape,
				start: +onset,
				angle,
				scale
			};
		});
		const describe = path.map((p) => lexicon[p.shape]).join(" → ");
		const cues = path.map(({ shape, start, angle, scale }, i) => {
			const next = path[i + 1]?.start ?? 100;
			return [
				shape,
				start,
				Math.min(100, next + (fast.has(shape) ? 23 : shape === "dew" || shape === "funnel" ? 32 : 43)),
				scale,
				angle
			].join(":");
		}).join(" ");
		const duration = Math.abs(length);
		return {
			id: start + variant,
			cat,
			kind,
			short,
			name: short + " — " + describe,
			colors: hex.split(" ").map((s) => "#" + s),
			mods: [],
			size: 1,
			energy: 1,
			duration,
			loop: +length < 0,
			variant,
			element,
			scaleTag: duration > 4.65 ? "epic" : duration < 3.12 ? "small" : "medium",
			inspiration,
			cues,
			tilt: +direction
		};
	});
}
//#endregion
//#region src/packs/tempest/catalog.js
function tempestCatalog() {
	return biomeScores(3901, "high-sorcery", "tempest", "High Sorcery", {
		mist: ["Water", "0a1a39 42b2cf dcfefe"],
		deep: ["Water", "081744 3654d3 5be9fc"],
		jade: ["Water", "033a42 0da59a bfffde"],
		ice: ["Ice", "0e2454 5faaf9 ecffff"],
		rime: ["Ice", "261958 9e8eea d5ffff"],
		sand: ["Earth", "351620 c76b36 fff0a3"],
		clay: ["Earth", "22130e ac5738 ffba72"],
		ore: ["Metal", "141c2b 889ab8 ffd180"],
		ember: ["Fire", "511212 f65319 ffffac"],
		sun: ["Fire", "44121a f59123 fff3bb"],
		blue: ["Fire", "200c50 2577ff 9affeb"],
		ash: ["Air", "2a1c24 a07a77 ffddb0"],
		gale: ["Air", "112247 499cb4 b6ffee"],
		white: ["Air", "152d41 92b8cf ffffee"],
		bolt: ["Lightning", "160852 5236ec d7f1ff"],
		spark: ["Lightning", "422115 eeb844 fffbd4"],
		iris: ["Arcane", "210e52 bc4fe5 fff4ad"],
		leaf: ["Nature", "173123 51b977 d9ff9e"],
		dawn: ["Light", "633044 ff9456 fffbc2"],
		night: ["Shadow", "110e24 5746ab f490ce"],
		venom: ["Poison", "202712 99bc3c dbff93"],
		sky: ["Cosmos", "180c40 4f29c8 80fff7"]
	}, `
Dewshot|mist 3.85 8 dew0 cocoon15/0/.6 slug38/8 spray58
Living Spring|jade -5.8 90 pool0 fountain16 river43
Aquifer Trail|deep 5.2 0 river0 fissure18 spring37 wakes61
Tidal Charge|deep 4.65 12 tide0 dew14 auger34/12 surf54
Captive Drop|mist 3.72 -90 tether0 dew17 snare29 crash49 pool66
Dam Breach|jade 5.5 -4 plates0 river14 tremor35 break51 cataract63
Twin Shore Vortex|deep 5.1 90 wakes0 funnel18 braid32 pressure53 shoal66
Reverse Falls|mist 4.68 90 cataract0 hood24 needles39 cap58
Foam Bloom|jade 4.3 66 pool0 dew19 lotus35 fan50 petals61
Deepwater Chime|deep 5.75 -90 bell0 hanging12 inward28 crash44 burst58 tide67
First Frost|ice 3.7 80 dew0 lattice22 wedge38 fall62
Crystal Denial|rime 4.2 -20 field0 dart17 prism29 split49 shards59
Hail Blades|ice 5.2 -86 cap0 dew12 hail35 steel51 fissure66
Glacier Upended|ice 5.33 97 river0 shelf19 plates38/180 break56 spring68
Frozen Mist Needle|rime 2.96 1 veil0 snare14 lance38 tremor51
Rime Trap|ice 4.15 90 pool0 creep13 jaws33 wedge44 crown60
Glass Thaw|mist 4.94 -90 prism0 glass22 split39 rain56 river65
Bay Freeze|ice 6.1 30 tide0 lattice16 shelf32 spine48 shards68
Icicle Roof|rime -6.75 -90 hood0 hanging19 hail47
Polar Roller|ice 4.91 -9 orbit0 coil14/90 auger39/-9 wedge54 break72
Fired Clay|clay 4.13 90 creep0 funnel15 plume35 plates49 burst67
Stone Round|sand 3.11 20 dunes0 inward12 slug36/20 crush61
Quicksand|sand -5.2 90 dunes0 funnel17 glass37/0/.71
Vein Mining|ore 4.78 60 fissure0 branch17 tremor32 split46 geysers60
Escarpment Shard|clay 4.8 -27 stairs0 islands19 comet39 wedge54 ash67
Stone Rib|sand 5.26 64 plates0 rib16 trident32 shards51 arch65
Mine Siege|ore 5.8 -90 arch0 steel16 drill37/180 crash50 pressure65
Silence Beneath Stone|clay 4.4 90 hood0 snare17 jaws35 fissure59
Golden Canyon Dust|sand -5.37 8 spine0 ash15 swarm35
Wandering Bluff|clay 6.25 90 plates0 islands13 lattice32 tremor46 crush58 dunes71
Ember Scratch|ember 2.95 26 inward0 cut25 flare40 ash56
White Heat Bolt|sun 4.27 0 funnel0 cocoon19 slug36 pressure55 flare66
Furnace Chimney|ember -5.9 90 creep0 plume17 ash45
Blue Fire Tongues|blue 4.02 78 dew0 trident26 whip41/75 flare62
Ignition Trail|sun 3.68 8 fissure0 ash14 lance35 geysers51
Searing Ribs|ember 5.3 90 rib0 inward17 glass32 crash49 crown61
Torch Wake|sun 3.43 33 tether0/125 cut31/2 wakes50 swarm60
Lava Glaze|ember 5.69 90 river0 plates19 tremor35 fissure53 fountain65
Ashland Verge|ash 4.84 -10 ash0 dunes14 fan34 counter47 shards63
Storm Furnace|blue 6.23 90 rain0 funnel18 coil31 bolt46 flare58 cap69
Pressure Tower|white 5.21 90 pool0 funnel13 helix34 cap52 pressure67
Feather Turn|gale 3.03 15 fern0 sickle23 wing43 leaves60
Silence Fracture|white 4.05 0 veil0 split21 inward34 lance52
Gust Trail|gale -4.7 18 ash0 shoal19 leaves38
Jet Deflection|white 3.8 52 river0 parry22 spring42/34 spray58
Air Cushion|gale 4.93 -90 fall0 field19 crash35 pressure50 plume63
Isthmus Wind|white 5.1 5 plates0 ash17 auger33 break55 wing65
Captive Gale|gale 5.17 90 twister0 basket17 snare35 knot49 burst65
Vertical Shear|white 3.82 90 helix0 twin22/90 sabre43/90 needles56
Supercell Rupture|gale 7.3 90 cap0 twister12 tether23 bolt41 split52 spray67 ash74
Dry Storm Roar|spark 5.8 -70 dunes0 ash13 cap29 bolt43/160 fissure58 flare69
Lightning Eye|bolt 4.41 90 orbit0 field15/0/.64 inward28 bolt44 burst56
Charge Network|bolt -5.31 14 branch0 web19 tremor37
Leaping Spark|spark 2.78 17 tremor0 whip24 fork41 swarm61
Parallel Thunder|bolt 5.54 -90 cap0 lattice24 bolt38/180 bolt51/165 pressure66
Water Conductor|bolt 4.76 90 river0 dew17 spring29 bolt43 branch57
Amber Flash|spark 4.64 0 prism0 inward26 lance42 split54 flare68
Faraday Cage|bolt 6.4 120 basket0 lattice16 bolt31/114 arch47 crown63
Arc Shock|spark 4.29 -8 fork0 twin17 tremor35 slug46/-8 spray61
Spire Attraction|bolt 5.36 90 spine0 snare18 steel34 geysers46 bolt61
Seed of Spring|leaf 4.84 90 dew0 fall16 creep28 lotus42 stamen61
Spore Harvest|leaf 5.7 -3 mushroom0 swarm21 inward39 ash58
Root Sap|leaf -6.1 90 river0 trunk14 branch36 hanging52
Venom Breath|venom 4.66 -14 hood0 spit22 tide40 plume59
Vine Weave|leaf 4.28 90 braid0 basket16 snare38 petals57
Bark Scar|leaf 4.46 35 trunk0 cut25 split41 swarm57
Fetid Marsh|venom -5.38 90 pool0 frond19 plume35/0/.64
Forest Grip|leaf 5.04 74 grove0 branch17 jaws35 tether48 spine60
Poison Barb|venom 3.12 5 fern0 dart21 lance38 spit56
Rain Rite|leaf 6.93 -90 dunes0 cap17 rain31 dew46 fountain54 lotus68
Prism Breaker|iris 4.84 15 orbit0 prism18 drill35/15 break51 burst65
Pocket Nebula|sky -6.2 90 orbit0 field17 swarm39 helix51/0/.6
Space Twist|iris 5.33 0 lattice0 knot19 snare36 auger47 split61
Curse Dispersal|dawn 5.17 90 cocoon0 ward19 wing39 pressure54 fall69
Night Hunger|night 4.79 -90 cap0 funnel22 jaws37 inward55
Edge of Radiance|dawn 3.56 30 sabre0 cut21 twin38 flare56
Invisible Seam|iris 4.75 80 web0 split21 braid39 lattice55
Falling Orbit|sky 6.4 -45 islands0 orbit18 comet39 crush56 swarm69
Dream Loop|night -5.42 45 knot0 hanging16 spiral33
Noon Fracture|dawn 5.44 90 glass0 tether21 split35 burst47 wing58 petals70
Underwater Blaze|blue 5.86 90 river0 funnel19 flare32 fountain46 cap59 rain70
Eclipse Fragments|night 5.77 90 field0 orbit12 sickle29 shards44 islands57
Sand Lightning|spark 4.61 85 ash0 twister16 bolt33 prism47 break63
Crystal River|rime 5.62 0 river0 wedge18 lattice31 shoal46 fall64
Vapor Spiral|mist -5.35 90 fountain0 dew14 twister33 plume51
Dome Eruption|sun 4.91 90 hood0 snare21 bolt37 flare51 shards65
Glass Storm|ore 5.78 0 dunes0 ash17 prism32 steel46 auger58
Snow Ash|rime 5.04 -87 plume0 cap19 hail37 ash52 pool68
Spark in the Fumes|venom 4.7 60 plume0 tether15 tremor34/60 burst47 pressure58
Lodestone|ore 5.36 90 islands0 snare16 field31 inward47 needles59
Seven Estuaries|deep 6.47 -90 cap0 cataract13 pool31 fork43 river53 shoal67
Cracking Sky|bolt 6.19 110 cap0 web14 prism27 lance41/110 split55 rain69
Ocean Crater|jade 6.67 -55 tide0 pool12 comet29 pressure46 spray58 funnel71
Red Drought|ember 5.94 90 pool0 dew18 ash33 fissure48 plume64
Gale Elevator|white 5.01 90 wakes0 funnel14 stairs29 islands46 leaves65
Dusk of the Elements|dawn 7.52 -90 grove0 petals13 field24 crash41 pressure52 frond65 swarm76
Glass Needle Valley|ice 6.5 90 cap0 rain16 glass29 wedge41 needles55 steel68
Prison of Time|sky 6.34 0 orbit0 lattice14 glass29 snare44 counter55 break68
Deep Mantle Pulse|clay 7.1 90 creep0 fissure17 tremor30 plates42 geysers55 crush68
Starbirth|sun 7.8 90 ash0 orbit11 inward24 cocoon36 flare48 pressure57 burst68 fall77`);
}
var pack_default$20 = definePack({
	key: "tempest",
	label: "High Sorcery",
	search: {
		collection: true,
		reference: [
			"High Sorcery",
			"Storms · Elemental Craft",
			"storms elemental magic"
		],
		theme: ["arcane", 2]
	},
	catalog: tempestCatalog,
	kinds: [defineKind({
		kind: "tempest",
		search: { taxonomy: {
			type: "wind",
			role: "attack",
			archetype: "weather-sky"
		} },
		contacts: cueContacts({
			quiet: [
				3902,
				3909,
				3911,
				3917,
				3929,
				3961,
				3962,
				3963,
				3965,
				3966,
				3970,
				3974,
				3977,
				3985,
				3996
			],
			lead: (s, cues, direction, mass) => {
				if (cues.some(([key]) => hasArrival(key))) direction(.43, "blast", mass * .36, .21, s.tilt || 0);
			}
		})
	})]
});
//#endregion
//#region src/packs/psyche/pack.js
var pack_default$19 = definePack({
	key: "psyche",
	label: "Psychic Force",
	search: {
		collection: true,
		reference: [
			"Psychic Force",
			"Telekinesis · Pressure",
			"telekinesis psychic force"
		],
		theme: ["shadows", 1]
	},
	catalog: psycheCatalog,
	kinds: [defineKind({
		kind: "psyche",
		search: { taxonomy: {
			type: "shockwave",
			role: "attack",
			archetype: "vortex-gravity"
		} },
		contacts: forceContacts((s, tools) => {
			if (s.script) psycheScore(s.script, tools);
		})
	})]
});
//#endregion
//#region src/packs/umbra/catalog.js
function umbraCatalog() {
	const ink = {
		dusk: ["Shadow", "04061a 4147ce a8f9ff"],
		elder: ["Shadow", "100523 832ec4 b9caff"],
		deep: ["Arcane", "070927 155ec6 7efdee"],
		void: ["Cosmos", "09031c 4d33bd f2aeff"],
		fang: ["Blood", "28041f bc174a ffc088"],
		steel: ["Metal", "0f112c 6079ba c6fffb"],
		rot: ["Poison", "001725 06a783 d5ff75"],
		grave: ["Earth", "21102a a45143 ffcb75"],
		spark: ["Lightning", "0b052d 4b44ff 9afffd"],
		winter: ["Ice", "0b123a 1f81d5 e2fdff"],
		flame: ["Fire", "2d041c dc3346 ffd278"],
		rotor: ["Air", "121537 287f98 aeffe8"]
	};
	const scores = [
		"Shadow’s First Breath|dusk 5.2 pitch wisp mask smoke",
		"Crypt Whisper|elder 6.7+ grave smoke eyes rib",
		"Smouldering Battlefield|flame 4.7 fault wisp march embers",
		"Dusk Messenger|dusk 4.3 pitch mask wings comet",
		"Wraith Core|deep 5.8+ smoke rib orb spark",
		"Poisoned Seams|rot 4.9 fissure pitch hands smoke",
		"Watch Awakens|steel 5.2 steps march mask blades",
		"Grave Lights|deep 6.4+ grave lantern wisp flock",
		"Sunless City|void 6.9+ eclipse spire grave smoke",
		"Blood Trace|fang 4.1 claw pitch eyes wolf",
		"Gaping Night|elder 4.7 eyes jaw smoke bite",
		"Pack Call|dusk 5.1 moon eyes wolf march",
		"Buried Hook|grave 3.9 fault claw sickle rib",
		"Glacier Talon|winter 3.6 fissure claw cross arrow",
		"Night Tracker|deep 5.7+ pitch eyes steps flock",
		"Viper Nest|rot 5.6+ nest coils jaw smoke",
		"Raptor Flight|rotor 3.7 void eyes comet claw",
		"Twin Bite|fang 3.2 sickle jaw bite cross",
		"Fangs Beneath the Ice|winter 4.4 basin rib wolf fissure",
		"Deepwater Fiend|elder 5.5 tide coils eyes jaw",
		"Bastion of Seals|deep 6.7+ altar ward mask crown",
		"Thorn Cordon|rot 4.8 fault spire ward chains",
		"Gate for a Night|dusk 6.2+ arch ward lantern rip",
		"Broken Order|spark 4.5 march ward storm cross",
		"Giant’s Cage|steel 5.7 shrine rib chains ward",
		"Cursed Ring|void 5.6+ moon knot ward orb",
		"Red Watch Sigil|fang 4.2 mask ward cross claw",
		"Dawn Trap|grave 3.6 snare steps ward smite",
		"Oathbreaker|elder 4.7 ward shield fissure smoke",
		"Knight’s Trial|steel 5.3 shield duel mask blades",
		"Weight of Heaven|void 5.9 sphere weight fissure pitch",
		"Moon Collision|deep 4.8 moon orb weight spark",
		"Whorl in the Armour|steel 4.2 mask coils weight blades",
		"Gravity Pendulum|elder 6.4+ chains orb hour weight",
		"Vacuum Leap|dusk 3.7 steps rip weight comet",
		"Sealed Sky|spark 5.3 storm ward weight smite",
		"Swallowed Spear|void 3.9 spear weight orb eclipse",
		"Space Bend|void 6.7+ arch coils weight rip",
		"Subterranean Star|grave 4.9 fissure weight star spire",
		"Lunar Well|winter 6.5+ basin pitch orb moon",
		"Crossed Daggers|steel 3.1 mask duel cross spark",
		"Throat Mark|fang 2.9 eyes sickle duel bite",
		"Upwind Cut|rotor 3.4 flock dart duel spiral",
		"Blades Behind the Veil|dusk 3.8 veil smoke duel arrow",
		"Black Knife Flight|elder 3.3 duel dart moon rip",
		"Sickle Underfoot|rot 3.2 snare pitch sickle coils",
		"Wing Piercer|steel 4.3 void dart spear feathers",
		"Blade Wake|deep 3.5 dart fissure blades tide",
		"Thunder Unstitched|spark 3.7 storm duel rip spark",
		"Cut Through the Shroud|winter 3.3 smoke claw veil cross",
		"Restless Mound|grave 6.2+ grave rib lantern hands",
		"Wraith Harvest|elder 5.7 grave sickle march wisp",
		"Bone Path|dusk 5.1 steps rib jaw pitch",
		"Ossuary Gate|steel 6.6+ arch rib mask chains",
		"Poison Bones|rot 4.7 grave coils rib bite",
		"Soul in a Lantern|deep 6.3+ smoke lantern orb nest",
		"Grave Watch|winter 5.8+ grave mask spear veil",
		"Crypt Under Ice|winter 5.4 basin grave spire fissure",
		"Funeral Flame|flame 5.1 grave wisp smite embers",
		"Book of the Dead|elder 7.3+ books lantern ward march",
		"Step Through the Crack|dusk 3.7 fissure steps rip duel",
		"Fog Hunt|rotor 4.4 veil smoke eyes dart",
		"Crystal Bait|winter 3.9 orb snare spire jaw",
		"Bridge Ambush|steel 4.3 steps chains snare spear",
		"Strangler’s Loop|rot 4.7 pitch snare coils hands",
		"Under the Shield|deep 3.8 shield pitch dart claw",
		"Hunter’s Brand|fang 3.5 eyes altar snare bite",
		"Spark Vanish|spark 3.2 mask spark smoke rip",
		"Lightning Net|spark 4.1 snare storm ward chains",
		"Exitless Trap|void 5.3 arch snare weight eclipse",
		"Faceless Parade|dusk 7.3+ pitch march ward smoke",
		"Halberd Charge|steel 4.8 march spear dart spark",
		"Crown of Spears|deep 6.7+ spire march spear crown",
		"Watchtower Siege|grave 5.7 shrine march comet fissure",
		"Rear Guard|winter 5.2 march shield ward arrow",
		"Armoured Wings|steel 5.3 rib mask wings blades",
		"Crypt Archers|elder 4.9 grave bow arrow wisp",
		"Venom Spill|rot 5.5 march fissure pitch coils",
		"Blade Avalanche|winter 4.8 spire blades arrow tide",
		"Assault Throne|fang 5.8 march crown mask duel",
		"Sea of Burning Shade|flame 6.1+ pitch wisp tide embers",
		"Gale in the Abyss|rotor 5.8+ spiral coils smoke feathers",
		"Permafrost|winter 6.5+ fault spire rib veil",
		"Venom Breath|rot 4.9 jaw smoke dart tide",
		"Dark Voltage|spark 4.2 pitch spark storm orb",
		"Fire in the Seam|flame 4.6 fissure wisp rip sun",
		"Stone Hunger|grave 4.9 fault jaw weight bite",
		"Stellar Soot Rain|void 6.2+ sphere lantern smoke arrow",
		"Shackled Thunder|spark 5.4 chains spark spire storm",
		"Red Tides|fang 5.1 tide claw wisp moon",
		"Eclipse Above the Crypt|void 7.2 grave eclipse jaw wisp",
		"Hunger of the Black Crown|elder 6.6 crown mask weight pitch",
		"Last Gate Breach|steel 6.3 arch march duel fissure",
		"Eyes Over the Battlefield|dusk 8.3+ march eyes smoke moon",
		"Giant from the Depths|grave 7.1 fissure hands rib mask",
		"Storm’s Last Breath|spark 6.3 storm orb void spark",
		"Underground Cataclysm|flame 6.5 weight comet spire wisp",
		"Flight of the Dead|deep 7.5 grave lantern wings flock",
		"Rite of Decay|rot 7.3+ altar rib coils eyes",
		"Extinguishing the Firmament|void 8.4 star orb eclipse fissure"
	];
	const cues = {
		pitch: "Ground shadow",
		wisp: "Ghost flame",
		mask: "Helmet",
		smoke: "Smoke",
		grave: "Gravestones",
		eyes: "Gaze",
		rib: "Ribs",
		march: "March",
		orb: "Singularity",
		spark: "Discharge",
		fissure: "Fissure",
		lantern: "Lanterns",
		spire: "Spires",
		claw: "Claws",
		jaw: "Jaws",
		bite: "Bite",
		coils: "Coils",
		ward: "Runes",
		snare: "Snare",
		duel: "Daggers",
		weight: "Compression",
		dart: "Throw",
		knot: "Knot",
		fault: "Cracks",
		embers: "Embers",
		wings: "Wings",
		comet: "Comet",
		hands: "Hands",
		steps: "Stairs",
		blades: "Blades",
		flock: "Flight",
		eclipse: "Eclipse",
		wolf: "Fangs",
		moon: "Moon",
		sickle: "Sickle",
		cross: "Slash",
		arrow: "Arrows",
		nest: "Cage",
		void: "Membranes",
		basin: "Vortex",
		tide: "Wave",
		altar: "Seal",
		crown: "Crown",
		chains: "Chains",
		arch: "Gate",
		rip: "Rift",
		storm: "Storm",
		shrine: "Pillars",
		smite: "Bolt",
		shield: "Shield",
		sphere: "Orbit",
		hour: "Hourglass",
		spear: "Spear",
		star: "Star",
		spiral: "Spiral",
		veil: "Curtain",
		feathers: "Feathers",
		books: "Books",
		bow: "Bow",
		sun: "Sun"
	};
	return scores.map((s, i) => {
		const [short, config] = s.split("|"), [key, len, ...score] = config.split(" ");
		const [element, colors] = ink[key], duration = parseFloat(len);
		const describe = score.map((x) => cues[x]).join(" → ");
		return {
			id: 4101 + i,
			cat: "shadow-monarch",
			kind: "umbra",
			short,
			name: describe,
			colors: colors.split(" ").map((x) => "#" + x),
			mods: [],
			size: 1,
			energy: 1,
			duration,
			loop: len.endsWith("+"),
			variant: i,
			element,
			scaleTag: i >= 90 || duration >= 5.2 ? "epic" : "medium",
			inspiration: "Shadow Monarch",
			score
		};
	});
}
//#endregion
//#region src/packs/umbra/pack.js
var pack_default$18 = definePack({
	key: "umbra",
	label: "Shadow Monarch",
	search: {
		collection: true,
		reference: [
			"Shadow Monarch",
			"Shadows · Risen Blades",
			"shadow blades spectral"
		],
		theme: ["shadows", 2]
	},
	catalog: umbraCatalog,
	kinds: [defineKind({
		kind: "umbra",
		cueStarts: () => [
			0,
			.088,
			.29,
			.505
		],
		search: { taxonomy: {
			type: "summon",
			role: "attack",
			archetype: "aura-trail"
		} },
		contacts: scoreContacts
	})]
});
//#endregion
//#region src/packs/ritual/pack.js
var pack_default$17 = definePack({
	key: "ritual",
	label: "Grand Rituals",
	search: {
		collection: true,
		reference: [
			"Grand Rituals",
			"Incantations · Runes",
			"ritual runes incantation"
		],
		theme: ["arcane", 1]
	},
	catalog: ritualCatalog,
	kinds: [defineKind({
		kind: "ritual",
		cueStarts: () => [
			0,
			.185,
			.387,
			.627
		],
		search: { taxonomy: {
			type: "seal",
			role: "support",
			archetype: "rune-seal"
		} },
		contacts: spellContacts()
	})]
});
//#endregion
//#region src/packs/duel/catalog.js
function duelCatalog() {
	const pigments = {
		forge: ["Fire", "328fe3 ff621c fff19b"],
		ice: ["Ice", "ee5528 24b8ed e7feff"],
		smoke: ["Fire", "3c7b9b e2361d ffc682"],
		lava: ["Fire", "7564f1 fc560e ffe87d"],
		pearl: ["Ice", "bf4f87 5ba1ed d3fffb"],
		winter: ["Ice", "ffc259 698dff e5fcff"],
		steel: ["Metal", "cf8435 7496b6 fffbdb"],
		silver: ["Metal", "9853ce 80c7d9 ffffff"],
		light: ["Light", "765de0 ffbd44 fff8c2"],
		sun: ["Light", "23789d ff8a42 fffeb6"],
		dusk: ["Shadow", "d58a48 7140cb f0b0ff"],
		ruin: ["Shadow", "ae366f 494bbd b8dfff"],
		flash: ["Lightning", "ffd05a 5165ff bbfaff"],
		arc: ["Lightning", "9b5bde 24dfd3 fffed3"],
		wind: ["Air", "d97755 7ebfc4 fff6d9"],
		earth: ["Earth", "61bad2 cc733d fff1ac"],
		sea: ["Water", "d5413e 168faf 9ffff2"],
		iris: ["Arcane", "f69341 985ce8 ffcaff"],
		ivy: ["Nature", "e55495 28b55e e9ffab"],
		blood: ["Blood", "83b4da d51c47 ffe49b"],
		void: ["Cosmos", "bd489f 6139ce 95fffa"]
	};
	const scores = `Tempering Trial|forge 4.12 27 ls edge0 wedge18 cross33 burst47 steel59
Under Ice|ice 3.79 -13 sr shelf0 sabre16 split34 flare47 hail61
Frost on the Guard|winter 3.42 65 ll dew0 ward17 parry36 shards51
Thermal Divide|forge 4.87 5 ap plume0 wedge14 tremor29 axe42 pressure54 spray64
Thaw Charge|ice 4.1 -22 pb spine0 drill18 flare33 break48 river60
Glacial Guillotine|ice 4.72 -74 ah arch0 hail12 crash29 axe40 fissure53 burst65
Blade Ignition|smoke 2.98 33 fl ash0 cut17 bolt35 flare50
Ice and Coal|forge 4.24 42 th hanging0 steel14 fan33 crush45 plume61
Forge Trap|lava 4.65 -35 ba jaws0 lattice16 parry28 pressure42 basket62
Solstice Collision|winter 5.86 9 lf orbit0 inward14 cross32 flare41 wedge52 rain67
Fencing Master’s Feint|steel 2.71 -9 rr bow0 lance14 parry29 counter43
Second Wrist|silver 2.93 37 dr dart0 twin15 sickle30 lance44/20
Blade from Behind|steel 3.55 160 ds coil0 claw17 sabre35/180 shards53
Fountain Lunge|steel 3.26 5 rp fountain0 drill19 split37 spray51
Overhead Feint|silver 3.93 48 sl edge0 sickle13 twin31/-45 counter47 burst61
Half Circle Step|wind 3.52 23 sr wakes0 sickle17 parry35 wing54
Retreating Slash|steel 3.07 159 sk cut0/145 counter19/180 wakes34 leaves54
Blind Fencing|silver 3.82 17 rf veil0 dart21 lance36 lattice51
Pommel Lock|steel 3.1 68 dd snare0 parry17 jaws34 shards54
Broken Line|steel 4.65 -16 lp stairs0 drill18 tremor31 counter42 break57 pressure69
Miner’s Roller|earth 4.73 55 hb dunes0 coil17/90 axe34 crush45 ash62
Armor Breach|steel 4.16 -33 bp plates0 drill16 split31 shards48 lance60
Weight of the Vault|earth 5.63 -80 ha rib0 tether13 crash31 fissure44 break55 plume69
Avalanche Axe|winter 5.36 -57 ab wedge0 shelf15 axe31 hail48 crush61
Rivet Burst|steel 3.81 10 hl basket0 tremor13 cross32 burst48 steel62
Stone Vise|earth 4.59 -17 bh plates0 snare19 jaws36 crash47 spine61
Foundry Bell|forge 5.12 66 hf bell0 bolt18 trident34 pressure48 flare61
Hammer Aflame|forge 4.54 -88 hh plume0 comet21 crush39 fissure52 geysers64
Split Anvil|lava 5.34 43 ah shelf0 split15 axe31 burst43 ash59
Marching Wall|earth 5.55 3 bp spine0 stairs13 drill28 plates43 pressure58 dunes71
Scorched Rune|iris 4.44 17 lf web0 knot14 cut29 flare42 ash58
School of Reflection|light 3.97 0 rr ward0 dart15 parry29 dart43/180 swarm59
Shield Ricochet|flash 3.55 29 rl field0 lance14 tremor27 bolt40/58 burst59
Radiant Guard|light -5.56 40 ll ward0 wing21 orbit39
Enchanter’s Blades|iris 5.14 -11 ft prism0 tether16 trident28 steel42 counter57 petals70
Edge Enchantment|iris -4.73 33 fk cocoon0 ward19 helix34/26
Open Grimoire|light 4.67 74 lp wing0 lattice17 bolt32 split47 spray62
Fractured Seal|ruin 4.32 12 br ward0 orbit12 claw28 split43 break59
Trial Without Magic|steel 3.9 -35 ld veil0 parry17 sabre32 cross46 crush60
Sword Against Storm|flash 6.43 70 lt cap0 rain13 bolt29/180 ward43 cross51 flare64 shards74
Tidecleaver|sea 4.86 17 st tide0 edge17 split33 wakes45 shoal59
Three Blades Bay|sea 4.92 45 ts pool0 trident16 claw33 spray49 fountain63
Captive Spear|ice 4.27 8 pk dew0 lance19 cocoon31 wedge44 break63
Tidewater Duel|wind 4.78 28 rs river0 frond14 cross31 surf46 leaves59
Storm Shaft|flash 4.11 66 pt twister0 lance18/66 bolt31 trident45 spray61
Abyssal Jab|sea 3.78 -57 pr snare0 lance18/-57 crash32 pressure44 burst58
Copper Beneath the Wave|sun 4.32 -25 tb surf0 hood15 drill31 geysers47 field60
Shattered Pier|sea 5.16 7 at stairs0 cataract13 axe33 split46 tide59
Squall on Steel|wind 4.75 -13 sk ash0 shoal19 sabre33 twin43 wing56
Reef Ring|sea -5.27 31 tt pool0 crown21 orbit39 shoal53
Dagger Under the Rib|blood 2.86 21 dr rib0 dart16 cut31 spit49
Price of Shadow|dusk 4.33 163 kd tether0 snare16 claw31 sickle47 swarm61
Twilight Scar|ruin 3.75 -16 dl veil0 sabre19/165 split35 ash54
Stolen Thrust|blood 3.44 4 dk lance0 snare13 parry26 counter44 pressure59
Crimson Wound|blood 4.29 38 sk cross0 split15 fork32 fountain46 fall63
Nocturnal Order|dusk 5.8 -70 fp arch0 hanging18 steel28 crash42 pressure53 hood66
Silent Executioner|ruin 4.33 -84 ak coil0 sickle16 axe35 crush46 shards59
Last Dodge|wind 2.93 13 ds drill0 edge16 wakes33 leaves48
Veil Ripper|dusk 4.91 -6 kk veil0 jaws17 twin29 split44 spiral59
Hunter’s Oath|blood -5.49 61 dd web0 claw18 field33 swarm55
Hilt Lightning|flash 3.81 6 rl tremor0 tether12 dart28 bolt39/93 parry57
Blade Tension|arc -4.6 37 rr orbit0 cross16 tremor33 bolt46
Conductive Pair|flash 4.63 32 ss braid0 fork16 twin31 bolt42 cross57
Divided Thunder|flash 4.81 -26 ft cap0 trident18 bolt30/180 split43 pressure57
Magnetic Retreat|arc 4.48 146 pb steel0 field19 inward36 drill49/180 fall62
First Thunder|flash 2.83 80 rh lance0/80 bolt17 flare33 pressure49
Spark in the Fissure|arc 4.9 73 hl fissure0 branch13 tremor26 cross37 bolt51 plume64
Double Short|flash 4.45 15 ds dart0 parry12 burst28 twin42 flare58
Arc Between Spears|arc 4.78 6 pp fork0 lance15 tremor29 whip42 spray61
Crown of Thunder|flash 5.94 78 th crown0 field14 orbit28 trident41 bolt54 shards69
Garden Verdict|ivy 4.63 12 kr creep0 frond17 sabre32 jaws47 petals61
Bramble and Silk|ivy 4.71 22 fr braid0 spine17 whip30 parry46 leaves61
Enchanted Leaf|ivy 3.6 -25 sd leaves0 edge17 dart35 swarm51
Petal Blade|pearl 4.54 -9 sf lotus0 petals14 inward26 sabre43 wing58
Living Blade|ivy -6.31 27 kl trunk0 branch16 fern34 swarm47
Freezing Roses|pearl 5.64 72 rp lotus0 dew16 prism31 needles44 hail59
Broken Dance|wind 4.11 38 sr helix0 twin14 parry31 counter45 petals63
Dagger Garden|ivy 5.14 -66 dd grove0 steel17 crown32 jaws45 spray61
Orchard Gale|wind 5.38 5 pa leaves0 twister14 lance34 axe45 crush61
Petals on Steel|pearl 4.13 161 ss petals0 sickle14/180 cross33 counter49/180 fall64
The Space Between|void 5.51 -21 kf knot0 split19 orbit31 sabre44 spiral62
Eclipse Duel|dusk 5.41 37 lb orbit0 field13 sickle29 cross44 flare58
Comet Fang|void 4.98 -44 kp cap0 comet23 claw36 crash48 steel63
Horizon Spear|sun 4.19 0 pr shelf0 dew14 drill33 pressure49 wing61
Against Gravity|void 5.66 88 hp islands0 inward17 axe31 needles44 stairs58 fall71
Star Seam|void 4.89 44 rf lattice0 twin17 knot33 bolt46 swarm64
Dawnbreak Strike|light 4.11 28 lf hood0 cut18 flare33 fan46 spray60
Double Moon|pearl -6.81 31 kk orbit0 sickle19 sickle38/180 dew56
Shattered Hourglass|void 5.8 33 hb glass0 tether13 cross31 split47 shards59 dunes72
Night Breaker|light 6.36 45 bl veil0 field15 axe27 flare41 wing55 pressure67
The Last Tower|steel 5.75 -67 bh stairs0 arch15 crash28 break41 cross53 ash67
Guardian Awakening|light 5.91 37 tt ward0 helix16 trident31 edge44 pressure55 leaves69
War of the Poles|winter 6.28 0 fa wedge0 plume14 lance29 axe41 flare53 hail68
Vanguard|steel 5.14 7 pl plates0 drill15 parry29 counter43 steel58
Storm Legacy|arc 6.44 70 sp rain0 bolt16 fork31 snare44 cut56 shards70
Ash Coronation|smoke 5.83 -51 ak ash0 inward15 axe29 plume43 crown56 swarm70
Timeless Cleave|iris 6.33 37 sr glass0 orbit14 sabre31 field47 split57 petals69
Trial of Three Blades|forge 5.97 14 tf trident0 twin16 ward29 parry43 flare55 pressure68
Winter’s Last Ray|ice 6.14 -37 rp hail0 wedge12 lance29 break41 spray56 wing70
Summit Finale|forge 7.12 25 lb stairs0 edge14 parry26 cross39 flare47 wing55 steel67 burst76`;
	const forms = [];
	return biomeScores(4301, "spellblade-duels", "duel", "Spellblade Duels", pigments, scores.replace(/ ([-\d]+) ([a-z]{2}) /g, (_, angle, pair) => {
		forms.push(pair);
		return " " + angle + " ";
	})).map((e, i) => ({
		...e,
		arms: forms[i]
	}));
}
var pack_default$16 = definePack({
	key: "duel",
	label: "Spellblade Duels",
	search: {
		collection: true,
		reference: [
			"Spellblade Duels",
			"Fencing · Elemental Clashes",
			"fencing duel sword magic"
		],
		theme: ["blades", 2]
	},
	catalog: duelCatalog,
	kinds: [defineKind({
		kind: "duel",
		search: { taxonomy: {
			type: "slash",
			role: "attack",
			archetype: "slash-blade"
		} },
		contacts: cueContacts({ lead: (s, cues, direction, mass) => direction(.444, "impact", mass * (/[hab]/.test(s.arms) ? .92 : .63), .24, s.tilt || 0) })
	})]
});
//#endregion
//#region src/packs/babylon/contacts.js
const hardFlights = /* @__PURE__ */ new Set([
	"lance",
	"zig",
	"bite",
	"spear",
	"drill",
	"rake",
	"cut",
	"chain",
	"refract"
]);
const landings = {
	crater: [
		"quake",
		1.02,
		.46
	],
	wall: [
		"quake",
		.81,
		.36
	],
	lava: [
		"blast",
		.97,
		.41
	],
	cuts: [
		"cut",
		.67,
		.22
	],
	rift: [
		"cut",
		.78,
		.31
	],
	cross: [
		"impact",
		.65,
		.27
	],
	prison: [
		"impact",
		.58,
		.25
	],
	fence: [
		"impact",
		.51,
		.17
	],
	wave: [
		"splash",
		.43,
		.31
	],
	shard: [
		"impact",
		.44,
		.24
	],
	crown: [
		"impact",
		.53,
		.21
	],
	net: [
		"impact",
		.38,
		.18
	]
};
function gateContacts(s) {
	if (s.loop) return [];
	const hit = landings[s.impact];
	if (!hit || !hardFlights.has(s.flight) && ![
		"crater",
		"wall",
		"lava",
		"wave",
		"cuts"
	].includes(s.impact)) return [];
	const [type, power, span] = hit;
	const side = s.flight === "rake" ? Math.sin(gateContact * 15) : s.flight === "bite" ? -.5 : type === "cut" ? .86 : .08;
	const out = [contact(gateContact, type, power, span, side, -.72)];
	if ((s.impact === "wall" || s.impact === "crater") && s.duration >= 4.8) out.push(contact(.65, "wave", power * .41, .33, -side * .4, .66));
	return out;
}
//#endregion
//#region src/packs/babylon/pack.js
const babylonFlight = {
	lance: {
		type: "beam",
		role: "attack",
		archetype: "beam-ray"
	},
	spear: {
		type: "beam",
		role: "attack",
		archetype: "beam-ray"
	},
	drill: {
		type: "beam",
		role: "attack",
		archetype: "beam-ray"
	},
	refract: {
		type: "beam",
		role: "attack",
		archetype: "beam-ray"
	},
	flute: {
		type: "beam",
		role: "attack",
		archetype: "beam-ray"
	},
	cut: {
		type: "slash",
		role: "attack",
		archetype: "slash-blade"
	},
	rake: {
		type: "slash",
		role: "attack",
		archetype: "slash-blade"
	},
	bite: {
		type: "slash",
		role: "attack",
		archetype: "slash-blade"
	},
	arc: {
		type: "slash",
		role: "attack",
		archetype: "slash-blade"
	},
	rain: {
		type: "volley",
		role: "attack",
		archetype: "projectile-volley"
	},
	zig: {
		type: "lightning",
		role: "attack",
		archetype: "lightning-arc"
	},
	chain: {
		type: "seal",
		role: "support",
		archetype: "rune-seal"
	},
	pendulum: {
		type: "seal",
		role: "support",
		archetype: "rune-seal"
	},
	spiral: {
		type: "aura",
		role: "support",
		archetype: "vortex-gravity"
	},
	orbit: {
		type: "aura",
		role: "support",
		archetype: "vortex-gravity"
	},
	braid: {
		type: "trail",
		role: "attack",
		archetype: "aura-trail"
	},
	ribbon: {
		type: "trail",
		role: "attack",
		archetype: "aura-trail"
	},
	vein: {
		type: "growth",
		role: "environment",
		archetype: "aura-trail"
	},
	arch: {
		type: "water-flow",
		role: "environment",
		archetype: "water-fluid"
	}
};
function classifyBabylon(e) {
	if (e.impact === "rift") return {
		type: "rift",
		role: "attack",
		archetype: "vortex-gravity"
	};
	if (e.impact === "fence" || e.impact === "wall" || e.impact === "prison") return {
		type: "barrier",
		role: "defense",
		archetype: "shield-barrier"
	};
	if (e.impact === "well" && e.source === "abyss") return {
		type: "rift",
		role: "attack",
		archetype: "vortex-gravity"
	};
	if (e.impact === "tree") return {
		type: "growth",
		role: "environment",
		archetype: "aura-trail"
	};
	if (e.impact === "wave" && e.source === "tidal") return {
		type: "water-flow",
		role: "environment",
		archetype: "water-fluid"
	};
	return babylonFlight[e.flight] ?? {
		type: "beam",
		role: "attack",
		archetype: "beam-ray"
	};
}
var pack_default$15 = definePack({
	key: "babylon",
	label: "Astral Arsenal",
	search: {
		collection: true,
		reference: [
			"Astral Arsenal",
			"Golden Gates · Blade Rain",
			"golden arsenal portals blades"
		],
		theme: ["sieges", 1]
	},
	catalog: babylonCatalog,
	kinds: [defineKind({
		kind: "babylon",
		preview: { delivery: "world" },
		cueStarts: () => [
			0,
			.18,
			.526,
			.8
		],
		search: {
			taxonomy: {
				type: "beam",
				role: "attack",
				archetype: "beam-ray"
			},
			classify: classifyBabylon
		},
		contacts: gateContacts,
		interface: {
			inputs: { size: {
				type: "number",
				min: .4,
				max: 2.4,
				default: 1,
				bind: ["render.params.size"]
			} },
			anchors: {
				origin: [
					0,
					0,
					0
				],
				source: [
					0,
					2.5,
					-2
				],
				flight: [
					0,
					2,
					0
				],
				impact: [
					0,
					.4,
					3
				],
				muzzle: [
					0,
					2.5,
					-2
				],
				target: [
					0,
					.4,
					3
				]
			},
			events: [
				"contact",
				"impact",
				"blast"
			],
			actions: [
				"launch",
				"start",
				"stop"
			]
		}
	})]
});
//#endregion
//#region src/packs/bastion/contacts.js
const barrierContacts = (s) => ["break", "impact"].includes(s.shieldMode) && s.force > 0 ? [{
	at: .36,
	type: "impact",
	power: .76 * s.force,
	span: .27,
	x: s.impactX ?? 0,
	y: s.impactY ?? 0
}] : [];
//#endregion
//#region src/packs/bastion/catalog.js
const forms = `Sovereign mirror|0|1|0.08|Convex buckler with concentric gold filigree
Dawn crest|1|3|0.22|Crowned kite shield with a central ridge
Last watch|2|0|0.8|A glass wall splits along the impact front
Thousand scales|3|0|0.25|A hemisphere woven from cells of light
Magnetosphere|4|2|0.08|Curved magnetic lines enclose a sphere
Sealed well|5|1|0|Inlaid seals guard a cylindrical tower
Raven wings|6|5|0.22|Twin swept fans with serrated edges
Garden arch|7|4|0.15|A high arch contains an opalescent membrane
Glass phalanx|8|0|0.6|Five interlocked pavises
Glacier curtain|9|4|0.95|Fractured ice spires bear a crushing weight
Observer cage|10|3|0.05|Metallic ribs enclose a hollow core
Sixfold keep|11|0|0.35|Six moving walls protect a central point
Time vault|12|5|0.17|Prismatic edges split light across a cube
Hourglass|13|2|0|A pinched waist concentrates magnetic pulses
Vernal lotus|14|4|0.1|Eight closing petals fold over the sanctuary
Double helix|15|5|0|Two elastic ribbons protect a vertical axis
Atlantean ring|16|2|0|A levitating torus absorbs incoming waves
Three orbits|17|1|0.1|Intersecting hoops form a defensive gyroscope
Vanguard wedge|18|3|0.4|A pointed prow deflects strikes to the sides
Rose window|19|1|0.08|A twelve-lobed stained glass rosette
Breakwater|20|2|0.24|A concave tidal wall divides the surge
Dusk boundary|21|5|0.63|Two opposing crescent blades
Crown of thorns|22|3|0.1|Forward-facing spikes protect the perimeter
Sanctuary|23|1|0.24|Four gold faces meet at the summit of a pyramid
Void diamond|24|5|0.61|Eight crystal facets trap the charge
Storm pavilion|25|2|0.35|A wide canopy flares above a narrow stem
Carapace|26|0|0.15|Overlapping carapace segments unfold along an axis
Silk snare|27|1|1|Radial fractures cross an octagonal web
Light cathedral|28|4|0.18|A sanctuary of six lancet arches
Cyclone arc|29|5|0|A spinning rim crowns a flaring vortex
Titan ribs|30|3|0.59|Arcing ribs form a vaulted tunnel
Endless ribbon|31|4|0|A one-sided ribbon with a Möbius twist
Light shutter|32|3|0.15|Pivoting shutters intercept the wave
Mirror flower|33|5|0.2|Seven mirrors surround a convex central lens
Twin bastion|34|0|0.78|Two concentric domes receive a strike
Avalanche|35|4|0.95|Twelve slanting crystals form a bulwark
Sunshade|36|1|0|Scalloped parasol with a solar crown
Iris shutter|37|3|0.46|Eight shutter leaves surround a narrow aperture
Rolling wave|38|2|0.19|A crest of water curls above the protected zone
Broken sky|39|0|1|Individual shield fragments separate after a direct hit`.trim().split("\n");
const palettes$1 = [
	"1941b7 36caff d5fdff",
	"923415 ffb434 fff3ca",
	"074760 19d3a6 c5ffff",
	"85151e f76739 fff3ba",
	"2b3c96 87acff eeefff",
	"3a1077 c150ff e2ffff"
];
function bastionCatalog() {
	return forms.map((line, i) => {
		const [short, variant, finish, damage, name] = line.split("|");
		const sustained = +damage < .34;
		return {
			id: 4501 + i,
			kind: "bastion",
			cat: "barriers",
			short,
			name,
			variant: +variant,
			finish: +finish,
			damage: +damage,
			impactX: 0,
			impactY: .04,
			force: 1,
			colors: palettes$1[finish].split(" ").map((s) => "#" + s),
			shieldMode: "powered",
			loop: true,
			duration: sustained ? 6 : 5.2,
			shockRadius: 1,
			spall: 1,
			energy: 1,
			size: 1,
			scaleTag: "epic",
			inspiration: "Barriers",
			element: [
				"Arcane",
				"Light",
				"Water",
				"Fire",
				"Ice",
				"Shadow"
			][finish],
			mods: []
		};
	});
}
//#endregion
//#region src/packs/bastion/pack.js
const responses = {
	powered: "Energy flow",
	still: "Static",
	raise: "Build and dissolve",
	impact: "Hit and recover",
	break: "Hit and break"
};
function parse(s, data) {
	if (Number.isFinite(data.impactZ)) s.impactZ = Math.min(12, Math.max(-12, data.impactZ));
	s.shieldMode = Object.hasOwn(responses, data.shieldMode) ? data.shieldMode : "powered";
	s.loop = !["break", "raise"].includes(s.shieldMode);
	if (s.shieldMode === "still") s.repeat = true;
}
var pack_default$14 = definePack({
	key: "bastion",
	label: "Barriers",
	catalog: bastionCatalog,
	kinds: [defineKind({
		kind: "bastion",
		controls: {
			rigid: true,
			steady: true,
			shieldModes: Object.keys(responses),
			title: "Barrier",
			extraKeys: ["impactZ"],
			parse,
			fields: [
				select("shieldMode", "Behavior", responses),
				hint("Tap the surface to strike it. Drag to move the view."),
				select("finish", "Material", [
					"Hex cells",
					"Seals",
					"Magnetic",
					"Metal",
					"Ice",
					"Prism"
				]),
				range("damage"),
				...when((s) => ["break", "impact"].includes(s.shieldMode), range("force"), range("shockRadius"), range("spall"), pair("impactX", "impactY"))
			]
		},
		marks: (s) => [
			[0, "Protective field"],
			[.36, "Impact"],
			[.52, "Response"],
			[.8, s.loop ? "Recovery" : "Fade-out"]
		],
		score: { barrier: true },
		search: {
			families: ["bastion"],
			taxonomy: {
				type: "barrier",
				role: "defense",
				archetype: "shield-barrier"
			}
		},
		contacts: barrierContacts,
		interface: {
			inputs: {
				shieldMode: {
					type: "enum",
					enum: Object.keys(responses),
					default: "powered",
					bind: ["render.params.shieldMode"]
				},
				finish: {
					type: "integer",
					min: 0,
					max: 5,
					default: 0,
					bind: ["render.params.finish"]
				},
				damage: {
					type: "number",
					min: 0,
					max: 2,
					default: .5,
					bind: ["render.params.damage"]
				},
				strength: {
					type: "number",
					min: .1,
					max: 10,
					default: 1,
					bind: ["render.params.strength"]
				},
				force: {
					type: "number",
					min: .1,
					max: 3,
					default: 1,
					bind: ["render.params.force"]
				}
			},
			anchors: {
				origin: [
					0,
					0,
					0
				],
				impact: [
					0,
					1.5,
					0
				],
				ground: [
					0,
					0,
					0
				]
			},
			events: [
				"contact",
				"impact",
				"break"
			],
			actions: [
				"impact",
				"break",
				"raise",
				"still",
				"powered"
			]
		}
	})]
});
//#endregion
//#region src/packs/tide/contacts.js
function tideContacts(s) {
	switch (s.variant) {
		case 2: return [contact(.16, "splash", .48, .37, 0, .91)];
		case 3: return [contact(.46, "impact", .61, .27, .39, -.54), contact(.745, "quake", 1.04, .46, -.15, -1)];
		case 4: return [contact(.107, "splash", .65, .3, 0, .93), contact(.789, "splash", .32, .29, .12, -.7)];
		case 5: return [contact(.49, "wave", .36, .63, .94, .18), contact(.665, "splash", .52, .47, .69, -.74)];
		case 6: return [contact(.48, "cut", .66, .25, .84, .48)];
		default: return [];
	}
}
//#endregion
//#region src/packs/tide/catalog.js
function tideCatalog() {
	return [
		[
			"Throat of the Ocean",
			"Breaking crests spiral down a deep funnel as spray rises from the foam.",
			8,
			true,
			"03133b 0b9fd1 bffbff"
		],
		[
			"Waterspout",
			"A narrow vortex lifts rotating streams of mist from the sea.",
			6,
			true,
			"041e38 168eae d2ffff"
		],
		[
			"Hot Springs",
			"A pressure wave fans a geyser into separate jets. Droplets fall back to the surface.",
			3.8,
			false,
			"043455 13bad3 f5fbff"
		],
		[
			"Glacial Calving",
			"Ice columns rise out of water and split into a cloud of falling crystals.",
			5.2,
			false,
			"101c4f 5298dd dcfbff"
		],
		[
			"Splash Crown",
			"An impact lifts a crown of water that breaks into droplets and concentric waves.",
			3.2,
			false,
			"042456 148fc5 e7feff"
		],
		[
			"Breaking Swell",
			"A curling wave rolls into a hollow barrel. Foam runs down its sloping face.",
			7,
			true,
			"001c35 03aaac dcfff1"
		],
		[
			"Tidal Sabre",
			"A crescent blade of water cuts the air and scatters into a rain of shards.",
			2.6,
			false,
			"0a1956 258adc c5ffff"
		],
		[
			"Cataract",
			"Uneven streams spill over a ledge and fall into clouds of mist.",
			6,
			true,
			"012b45 189cae f5ffff"
		]
	].map(([short, name, duration, loop, colors], variant) => {
		const entry = {
			id: 4541 + variant,
			cat: "ocean",
			kind: "tide",
			short,
			name,
			colors: colors.split(" ").map((x) => "#" + x),
			mods: [],
			size: 1,
			energy: 1,
			duration,
			loop,
			variant,
			element: variant === 3 ? "Ice" : "Water",
			scaleTag: "epic",
			inspiration: "Ocean"
		};
		if (variant === 0) entry.whirlpoolRig = true;
		return entry;
	});
}
//#endregion
//#region src/packs/tide/pack.js
var pack_default$13 = definePack({
	key: "tide",
	label: "Ocean",
	catalog: tideCatalog,
	kinds: [defineKind({
		kind: "tide",
		controls: { measure: "water" },
		search: {
			families: ["fluids"],
			taxonomy: {
				type: "water-flow",
				role: "environment",
				archetype: "water-fluid"
			}
		},
		contacts: tideContacts
	})]
});
//#endregion
//#region src/effects/ballistics/pack.js
var pack_default$12 = definePack({
	key: "combinations",
	label: "Combinations",
	search: {
		combined: true,
		words: "arrows projectile shield impact barrier"
	},
	catalog: combinedCatalog
});
//#endregion
//#region src/packs/judgment/catalog.js
const schools = [
	[
		"Light",
		"Gold rays carve a solar disc",
		"dawn spreads along the ground",
		12,
		.45,
		.12,
		8
	],
	[
		"Ice",
		"Crystal needles weave a snowflake",
		"ice splinters cut the air",
		6,
		.49,
		.115,
		8.4
	],
	[
		"Lightning",
		"Jagged runes conduct lightning",
		"sparks race along the fault lines",
		9,
		.394,
		.096,
		6.8
	],
	[
		"Shadow",
		"Eclipse rings close around the core",
		"a dark crater consumes the light",
		7,
		.466,
		.15,
		9.2
	],
	[
		"Nature",
		"Luminous petals unfold overhead",
		"the earth scatters a cloud of seeds",
		8,
		.426,
		.16,
		8.7
	],
	[
		"Light",
		"Gothic arches focus the light",
		"a corona rises from the ground",
		10,
		.515,
		.092,
		8.2
	],
	[
		"Fire",
		"Toothed rings heat to white",
		"molten rock erupts from the crater",
		16,
		.423,
		.127,
		7.4
	],
	[
		"Water",
		"Swirling wave crests form a seal",
		"a breaker dissolves into spray",
		5,
		.432,
		.141,
		7.95
	]
];
const flights = [
	"A lance pierces the earth",
	"Two blades cross",
	"The helical braid tightens",
	"Pillars of light surround the target",
	"A double strike ruptures the crust"
];
const titles = `Judgment from Heaven|1463eb f8a833 fff7ce
Twin solstice|db440e ffc251 c7f9ff
Helix at dawn|ae3242 ff9553 fffbc2
Meridian halo|192bb4 f5b137 fff4ca
Second sun|cf2212 ffb013 fffbd4
Rime column|1048ce 4ad8fb ffffff
Glacier shears|903cec 80e2ff faffff
Heart of permafrost|2546da 7ac3ff f2ffff
Aurora splinters|0679dc 5cf6cb ddffff
Splitting floes|4730c3 7f9dff fdfbff
Wrath of the clouds|6411f5 4cafff d0fcff
Polar short circuit|122bc2 488fff ffd7af
Storm coil|8633d5 9383ff fffad9
Thunder towers|157ea5 48fdfa fffbcc
Thunderclap echo|3447ff ffd257 fffde4
Black meridian|6c0aca ce50ee f9e0ff
Moonless nights|5c0ba3 fc416b ffb6e3
Oblivion spiral|3311a1 c35bff dde2ff
Twilight prison|5349f9 b867ff ece5ff
Hunger of the abyss|4d127e de3159 ffc3f9
Spring spindle|039861 88f254 f8ffd6
Forking roots|12986c d3ec52 fefff4
Star ivy|247ad6 27e5bf dfffea
Comet garden|168758 ffaf82 fff7d7
Two seasons|148d96 83fc80 fbffd1
The great nave|fb7820 f6de88 f5ffff
Stained-glass blades|3153cf ffa877 ffffff
Prayer of light|bc63f5 fba9d5 ffffc8
Heavenly cloisters|7654fc b0cfff fffcdf
Dawn bell|178ccb ffce41 ffefbe
Star forge hammer|b71705 ff701c fffdb3
Smith’s tongs|a2122a fb602e fff2ab
Caldera drill|ae2616 eb9d1c fff5a9
Magma pillars|cd1e04 fa814a fff29b
Heart of the furnace|ba2338 ff5432 ffd891
Skyfall cataract|183dbc 2fcfff ddffff
Colliding currents|1b7abe 6dffdb efffff
Gale vortices|093cd2 5bbdfd ffffff
Tidal cage|105ac9 51fdd1 f6ffff
Second breaker|3a4ab2 2fbded ccf6ff`.trim().split("\n");
function judgmentCatalog() {
	return titles.map((entry, i) => {
		const [short, hex] = entry.split("|"), school = Math.floor(i / 5), form = i % 5;
		const [element, start, finish, order, charge, dive, length] = schools[school];
		const launch = +(charge + [
			0,
			.02,
			-.018,
			.025,
			-.03
		][form]).toFixed(3);
		const hit = +(launch + dive + [
			0,
			.012,
			.024,
			.01,
			.002
		][form]).toFixed(3);
		const wave = +(hit + .07).toFixed(3), echo = +(hit + .092).toFixed(3);
		const duration = +(length + [
			0,
			.15,
			.45,
			.75,
			.22
		][form]).toFixed(2);
		const phases = [
			[0, "Incantation"],
			[.11, "Closing the seal"],
			[launch * .56, "Convergence"],
			[launch * .87, "Condensation"],
			[launch, "Beam flight"],
			[hit, "Impact"],
			[wave, "Shock wave"],
			...form === 4 ? [[echo, "Second pulse"]] : [],
			[.82, "Aftermath"]
		];
		const contacts = [{
			at: hit,
			type: school === 7 ? "splash" : school === 1 ? "quake" : "blast",
			power: 1.55,
			span: .38,
			x: 0,
			y: -1
		}, {
			at: wave,
			type: "wave",
			power: 1.02,
			span: .53,
			x: .4,
			y: .4
		}];
		if (form === 4) contacts.push({
			at: echo,
			type: "blast",
			power: 1.12,
			span: .31,
			x: .12,
			y: -1
		});
		const record = {
			id: 4561 + i,
			kind: "judgment",
			variant: i,
			cat: "sky-judgments",
			short,
			element,
			inspiration: "Sky Judgments",
			name: start + ". " + flights[form] + " and " + finish + ".",
			duration,
			loop: false,
			size: 1,
			energy: 1,
			scaleTag: "epic",
			mods: [],
			colors: hex.split(" ").map((x) => "#" + x),
			phases,
			contacts,
			cine: {
				rig: "judgment",
				height: 14,
				launch,
				hit,
				wave,
				echo,
				school,
				form,
				order,
				turn: [
					0,
					.9,
					1.7,
					-1.36,
					-.57
				][form] * Math.PI,
				angle: i * 2.39,
				lateral: [
					0,
					.46,
					.78,
					.28,
					.18
				][form] + [
					0,
					.25,
					.43,
					.27,
					.39,
					.18,
					.15,
					.37
				][school]
			}
		};
		if (i === 0) record.previewAt = 1.18;
		return record;
	});
}
//#endregion
//#region src/packs/judgment/pack.js
var pack_default$11 = definePack({
	key: "judgment",
	label: "Sky Judgments",
	search: { fresh: true },
	catalog: judgmentCatalog,
	kinds: [defineKind({
		kind: "judgment",
		controls: { rigid: true },
		score: { direct: (s, i, key, lines) => i === 1 ? 0 : i === 5 && lines[1] ? 1 : null },
		search: {
			tags: "sky judgment heavenly beam incantation spell circle ray charge",
			taxonomy: {
				type: "beam",
				role: "attack",
				archetype: "beam-ray"
			}
		},
		interface: {
			anchors: {
				origin: [
					0,
					0,
					0
				],
				muzzle: [
					0,
					6,
					0
				],
				impact: [
					0,
					0,
					0
				]
			},
			events: [
				"contact",
				"blast",
				"impact"
			],
			actions: [
				"launch",
				"start",
				"stop"
			]
		}
	})]
});
//#endregion
//#region src/packs/bolide/catalog.js
const scores$2 = [
	[
		"Heart of the asteroid",
		"A glowing iron core tears through the atmosphere and excavates a crater.",
		-6,
		-1.7,
		0,
		1,
		0,
		0,
		.92
	],
	[
		"Grazing strike",
		"A glancing approach from the right sheds a second mass past the crater.",
		8,
		4,
		0,
		2,
		2.8,
		.03,
		.77
	],
	[
		"Giant clinker",
		"A massive monolith and two fragments hurtle in from the northwest.",
		-8,
		-4.1,
		0,
		3,
		2.2,
		.026,
		1.22
	],
	[
		"Dead vertical",
		"A nearly vertical free fall tears the air over one point.",
		0,
		.12,
		0,
		1,
		0,
		0,
		1.1
	],
	[
		"Caravan of ash",
		"Four falling fragments describe diverging arcs.",
		5,
		-5,
		0,
		4,
		3.8,
		.034,
		.68
	],
	[
		"Comet tear",
		"A frozen nucleus erupts in a ring of needles.",
		-3,
		-2.5,
		0,
		1,
		0,
		0,
		1
	],
	[
		"Three polar nights",
		"Three dry ice fragments detonate in sequence.",
		6,
		2,
		0,
		3,
		2.2,
		.053,
		.91
	],
	[
		"Stratosphere crystal",
		"A narrow spike follows a shell of ice.",
		.2,
		3.7,
		0,
		2,
		1.7,
		0,
		.76
	],
	[
		"Boreal mantle",
		"A green wake rises over five frozen craters.",
		-7,
		1.3,
		0,
		5,
		3.6,
		.02,
		.87
	],
	[
		"White pulse",
		"A near-vertical comet punches out a snow rosette.",
		.9,
		.05,
		0,
		1,
		0,
		0,
		1.15
	],
	[
		"Double perigee",
		"Two entangled orbits cross above the target.",
		-4,
		2,
		8,
		2,
		1.8,
		.045,
		.78
	],
	[
		"Sirius braid",
		"Three large cores pass on steep arcs.",
		3,
		-1,
		12,
		3,
		2.5,
		.034,
		.66
	],
	[
		"Split heavens",
		"Twin shots hit distant points simultaneously.",
		0,
		.3,
		5,
		2,
		3.3,
		0,
		.96
	],
	[
		"Scarlet pursuit",
		"The second meteor pursues the wake of the first.",
		8,
		1,
		14,
		2,
		.81,
		.099,
		.81
	],
	[
		"Little chariot",
		"Four arcing trajectories cut a crescent into the ground.",
		-5,
		-2,
		7,
		4,
		3.2,
		.036,
		.69
	],
	[
		"Vacuum collapse",
		"A dark lens pulls dust into the crater.",
		-1,
		0,
		11,
		1,
		0,
		0,
		1.12
	],
	[
		"Twin singularities",
		"Twin spinning shadows leave violet afterglows.",
		-6,
		1,
		7,
		2,
		2.4,
		.02,
		.84
	],
	[
		"Light bending",
		"A spiralling descent ends in a vortex of dust.",
		1,
		1,
		-17,
		1,
		0,
		0,
		.81
	],
	[
		"Empty triangle",
		"Three lenses compress matter into a narrow zone.",
		4,
		-2,
		13,
		3,
		1.7,
		.04,
		.74
	],
	[
		"Dark cluster",
		"Five spirals descend as a field folds inwards.",
		-.5,
		3,
		-7,
		5,
		3,
		.019,
		.68
	],
	[
		"Shrapnel rain",
		"The core ruptures in flight and peppers a ring with eight fragments.",
		-4,
		-2,
		5,
		9,
		3.1,
		.015,
		1
	],
	[
		"Equatorial furrow",
		"A line of craters cleaves the ground diagonally.",
		6,
		2,
		2,
		8,
		4.2,
		.02,
		.84
	],
	[
		"Ember archipelago",
		"Craters spiral outward from a central impact.",
		2,
		-3,
		9,
		9,
		4.5,
		.018,
		.96
	],
	[
		"Zero hour",
		"A primary strike followed by six simultaneous hits.",
		0,
		0,
		1,
		7,
		3,
		.013,
		1.22
	],
	[
		"Orbital breach",
		"A short sequence of four explosions follows a wide arc.",
		-8,
		-3.3,
		7,
		4,
		3.7,
		.047,
		.73
	],
	[
		"Golden meridian",
		"Twin satellites orbit a glowing boulder.",
		-4,
		1,
		6,
		3,
		2,
		.05,
		.97
	],
	[
		"Heliocentrism",
		"Six bodies enclose the core in a glowing swarm.",
		4,
		-2,
		10,
		7,
		3.3,
		.04,
		.82
	],
	[
		"Copper nebula",
		"Four dust streams braid a cloud of copper fire.",
		-2,
		-3,
		-9,
		5,
		2.7,
		.07,
		1.12
	],
	[
		"Saturn ring",
		"Eight circling satellites land around the central impact.",
		0,
		.25,
		3,
		9,
		3.6,
		.025,
		1.04
	],
	[
		"Near moon",
		"A single companion orbits a meteor on a steep descent.",
		6,
		1,
		-13,
		2,
		1.2,
		.1,
		.76
	],
	[
		"Ion storm",
		"Blue plasma bridges two searing cores.",
		-6,
		0,
		14,
		2,
		1.65,
		.03,
		.85
	],
	[
		"Volta arc",
		"Current leaps across three passing stones.",
		3,
		-2,
		8,
		3,
		2.7,
		.042,
		.82
	],
	[
		"Ball lightning",
		"One magnetic projectile in a corona of discharges.",
		0,
		.2,
		16,
		1,
		0,
		0,
		.97
	],
	[
		"Field cascade",
		"Six charges mark two opposing banks.",
		-4,
		-1,
		-11,
		6,
		3.3,
		.021,
		.63
	],
	[
		"Blue barrage",
		"Four sudden impacts with discharges linking the trails.",
		8,
		2,
		5,
		4,
		3.4,
		.046,
		.74
	],
	[
		"Sun fang",
		"A long point pierces the atmosphere and raises a column of flame.",
		-3,
		1,
		4,
		1,
		0,
		0,
		.86
	],
	[
		"Coronal spears",
		"Three spindles sweep the sky as a fan.",
		-1,
		0,
		7,
		3,
		3.8,
		.05,
		.75
	],
	[
		"Crimson nail",
		"A dense core with an incandescent axis nails the ground.",
		0,
		0,
		2,
		1,
		0,
		0,
		1.17
	],
	[
		"Zenith scratch",
		"Twin needles of flame land far apart in time.",
		5,
		2,
		-9,
		2,
		3,
		.139,
		.81
	],
	[
		"Flare bouquet",
		"Five solar spires trace a ring in the air.",
		-6,
		1,
		8,
		5,
		4,
		.034,
		.76
	]
];
const palettes = [
	"de2608 ff8c28 fff1ac",
	"0b46b3 52e3fe f5fdff",
	"932128 ff6926 fff899",
	"4e1fbc af5cff e8edff",
	"bd3515 ffac42 fff7df",
	"cc4c0c ffc553 fffccb",
	"2542cb 2dbdff e5fffe",
	"d51903 ff6725 fff5ae"
];
const accents = [
	"",
	"e55523 ff9e44 fcf4ce",
	"",
	"",
	"9b273a ff6540 fff6d9",
	"",
	"",
	"",
	"076575 49ffce ccffff",
	"667bbc bcefff ffffff",
	"",
	"e23d0c ffab28 fff5d7",
	"4952d0 9ef4ff fbf8ff",
	"b5060c fa3d20 fff4c4",
	"",
	"",
	"382b79 6666ea ffb6fc",
	"",
	"",
	"08257a 566cfe 77dffc",
	"",
	"cc3d23 f29d19 ffc7ad",
	"",
	"581bcc f258af fff9ea",
	"",
	"",
	"c35910 ffba21 fffadc",
	"c34825 ec9264 fffad5",
	"",
	"754628 dca858 f9deca",
	"",
	"4660e8 91c6ff edfff9",
	"5436c8 928cff fff7ff",
	"",
	"",
	"",
	"ff8711 fac528 fffff3",
	"900c19 ff3022 ffd479",
	"",
	"ca1f36 fd8b42 fffffe"
];
function bolideCatalog() {
	return scores$2.map(([short, name, drift, curve, spin, count, spread, pace, radius], variant) => {
		const school = Math.floor(variant / 5);
		const duration = [
			8.6,
			8.2,
			9.3,
			8.7,
			8.4,
			9.1,
			7.8,
			8.5
		][school] + [
			0,
			.13,
			.45,
			-.16,
			.22
		][variant % 5];
		const launch = [
			.23,
			.212,
			.2,
			.26,
			.23,
			.22,
			.21,
			.24
		][school];
		const hit = [
			.63,
			.606,
			.591,
			.609,
			.584,
			.617,
			.587,
			.603
		][school];
		const wave = hit + .07;
		const cine = {
			rig: "bolide",
			height: 28,
			launch,
			hit,
			wave,
			count,
			spread,
			pace,
			radius,
			drift,
			curve,
			spin
		};
		const marks = [
			0,
			launch,
			launch + .125,
			hit,
			wave,
			.84
		];
		const phases = [
			"Orbit",
			"Atmospheric entry",
			school === 4 ? "Separation" : "Ablation",
			"Impact",
			"Shock front",
			"Ash and dust"
		];
		const e = {
			id: 4601 + variant,
			kind: "bolide",
			cat: "meteors",
			variant,
			short,
			name,
			cine,
			duration: +duration.toFixed(2),
			colors: (accents[variant] || palettes[school]).split(" ").map((x) => "#" + x),
			element: [
				"Fire",
				"Ice",
				"Fire",
				"Shadow",
				"Earth",
				"Light",
				"Lightning",
				"Fire"
			][school],
			loop: false,
			mods: [],
			size: 1,
			energy: 1,
			inspiration: "Meteors",
			scaleTag: "epic",
			phases: marks.map((x, i) => [x, phases[i]])
		};
		e.contacts = flights$1(e).map((b, i) => ({
			at: b.hit,
			type: i ? "impact" : "blast",
			power: i ? .54 * b.radius : 1.28 + .18 * radius,
			span: i ? .18 : .38,
			x: i ? b.sign * .4 : -.052 * drift,
			y: -.88
		}));
		e.contacts.push({
			at: wave,
			type: school === 3 ? "wave" : "quake",
			power: .58,
			span: .57,
			x: .1,
			y: -.9
		});
		return e;
	});
}
//#endregion
//#region src/packs/bolide/pack.js
var pack_default$10 = definePack({
	key: "bolide",
	label: "Meteors",
	search: { fresh: true },
	catalog: bolideCatalog,
	kinds: [defineKind({
		kind: "bolide",
		controls: { rigid: true },
		score: { direct: (s, i, key) => key === "Separation" ? "The core breaks into fragments in mid-flight." : null },
		search: {
			tags: "meteor meteorite asteroid cosmic orbital descent space comet",
			taxonomy: {
				type: "projectile",
				role: "attack",
				archetype: "projectile-volley"
			}
		}
	})]
});
//#endregion
//#region src/packs/siege/score.js
const { sin, cos, PI, max, min, hypot } = Math, tau = PI * 2;
const clamp = (x) => max(0, min(1, x));
const smooth = (x, a, b) => {
	const u = clamp((x - a) / (b - a));
	return u * u * (3 - 2 * u);
};
const P = (x, y, z = 0) => [
	x,
	y,
	z
];
const G = (x = 0, z = 0) => P(x, .14, z);
const circle = (n, r, h, rot = 0) => Array.from({ length: n }, (_, i) => P(r * cos(rot + i * tau / n), h, r * sin(rot + i * tau / n)));
const ring = (n, r, h = 2.86, rot = PI / 2) => Array.from({ length: n }, (_, i) => P(r * cos(rot + i * tau / n), h + r * sin(rot + i * tau / n), .48 * sin(i * 2)));
const row = (n, w, h) => Array.from({ length: n }, (_, i) => P(w * (i / (n - 1) - .5), h));
const signs = [-1, 1];
const names = [
	"lance",
	"beam",
	"shell",
	"bolt",
	"hook",
	"shard",
	"arc",
	"vortex"
];
const families = [
	interception,
	convergence,
	bombardment,
	bounces,
	penetration,
	transfer,
	transit,
	infall
];
function score(v) {
	const nodes = [], paths = [], hits = [];
	const family = Math.floor(v / 5), m = v % 5;
	const core = P(0, 2.77), L = P(-4.15, 2.31, .21), R = P(4.15, 2.31, .21);
	function node(kind, o, r = .75, tilt = 0, mode = 0) {
		nodes.push({
			kind,
			o,
			r,
			tilt,
			mode
		});
		return o;
	}
	function hit(at, o, power = 1, type = "impact", dir = [0, -1]) {
		hits.push({
			at,
			o,
			power,
			type,
			dir
		});
		return o;
	}
	function shoot(a, b, from, to, { kind = "beam", arc = 0, bank = 0, curl = 0, power = .46, width = 1 } = {}) {
		const dx = b[0] - a[0], dy = b[1] - a[1], d = hypot(dx, dy) || 1;
		paths.push({
			a,
			b,
			from,
			to,
			kind,
			arc,
			bank,
			curl,
			width
		});
		if (power) hit(to, b, power, b[1] < .3 ? "quake" : "impact", [dx / d, dy / d]);
	}
	const muzzle = (o, t = 0, r = .86) => node("cannon", o, r, t);
	const lens = (o, t = 0, r = .66) => node("lens", o, r, t);
	const well = (o, r = .7) => node("well", o, r);
	const gate = (o, t, r = 1.03) => node("gate", o, r, t);
	const ground = (o) => node("mine", o, .68);
	const chain = (list, from, to, kind = "beam") => {
		list.forEach((a, i) => {
			if (i) shoot(list[i - 1], a, from + (to - from) * (i - 1) / (list.length - 1), from + (to - from) * i / (list.length - 1), {
				kind,
				arc: 0,
				bank: 0,
				curl: 0,
				power: .53
			});
		});
	};
	const first = .225 + .014 * (v % 4);
	const { focus, main, hinge } = (families[family] ?? infall)({
		m,
		core,
		L,
		R,
		node,
		shoot,
		muzzle,
		lens,
		well,
		gate,
		ground,
		chain,
		first,
		focus: core,
		main: .654,
		hinge: .44
	});
	for (const h of hits) h.at = Math.round(h.at * 1e7) / 1e7;
	hit(main, focus, 1.42, "blast");
	hits.sort((a, b) => a.at - b.at || b.power - a.power);
	const marks = hits.filter((h, i) => {
		for (let j = i - 1; j >= 0 && h.at - hits[j].at < .001; j--) {
			const other = hits[j].o;
			if (hypot(h.o[0] - other[0], h.o[1] - other[1], h.o[2] - other[2]) < .13) return false;
		}
		return true;
	});
	const wave = main + .078;
	const contacts = marks.map(({ at, o, power, type, dir }) => ({
		at,
		point: o,
		power,
		type,
		x: dir[0],
		y: dir[1],
		span: power > 1 ? .39 : .18
	}));
	contacts.push({
		at: wave,
		type: "wave",
		point: focus,
		power: .39,
		x: 0,
		y: -1,
		span: .38
	});
	contacts.sort((a, b) => a.at - b.at);
	return {
		nodes,
		paths,
		hits: marks,
		contacts,
		cine: {
			rig: "siege",
			launch: first,
			hit: main,
			wave,
			origin: paths[0].a,
			focus
		},
		hinge
	};
}
function interception({ m, L, node, shoot, muzzle, ground, first, focus, main, hinge }) {
	const wall = node("wall", P(2.31, 2.7), 2.26, -.77, m === 3 ? 1 : 0);
	const guns = m === 2 ? [muzzle(P(-3.85, 4.52), -.33), muzzle(P(-3.85, 1.12), .33)] : [muzzle(L, .08, 1.14)];
	focus = guns[0];
	if (m === 3) {
		hinge = .39;
		for (let j = 0; j < 3; j++) shoot(L, wall, first + .067 * j, hinge + .067 * j, {
			kind: "shell",
			arc: .28 + j * .2,
			bank: (j - 1) * .76,
			curl: 0,
			power: .54
		});
		focus = ground(G(4.16));
		shoot(wall, focus, hinge + .134, main, {
			kind: "shell",
			arc: .25,
			bank: 0,
			curl: 0,
			power: 0,
			width: 1.4
		});
	} else {
		guns.forEach((a, i) => shoot(a, wall, first + i * .025, hinge, {
			kind: "lance",
			arc: m === 2 ? i ? -.59 : .64 : .9,
			bank: 1.3,
			curl: 0,
			power: .9,
			width: 1.5
		}));
		const n = [
			1,
			3,
			1,
			1,
			7
		][m];
		for (let j = 0; j < n; j++) {
			const x = j - (n - 1) * .5;
			if (m === 2) focus = G(-3.85);
			shoot(wall, m === 4 && x !== 0 ? P(-3.8, 2.44 + x * .68, .55) : focus, hinge + .022, main + Math.abs(x) * .016, {
				kind: m === 4 ? "shard" : m === 1 ? "arc" : "beam",
				arc: m === 1 ? x * 2 : m === 2 ? .77 : -.54,
				bank: x * .81 + .42,
				curl: m === 0 ? 1 : 0,
				power: x ? .28 : 0,
				width: n === 1 ? 2 : 1
			});
		}
	}
	return {
		focus,
		main,
		hinge
	};
}
function convergence({ m, core, L, R, shoot, muzzle, well, ground, first, focus, main, hinge }) {
	const guns = [
		[L, R],
		[
			L,
			R,
			P(0, 5.46)
		],
		[L, R],
		[P(-3.9, 1), P(3.9, 4.8)],
		ring(5, 2.54)
	][m];
	const goal = well(core, 1);
	if (m === 2) {
		hinge = .515;
		for (let i = 0; i < 2; i++) {
			const a = muzzle([L, R][i]), b = muzzle(P(-a[0] * .78, 4.5), i ? .5 : -.5);
			shoot(a, b, first, .405, {
				kind: "beam",
				arc: 0,
				bank: i ? .7 : -.7
			});
			shoot(b, goal, .411, hinge, {
				kind: "beam",
				arc: .28
			});
		}
	} else guns.forEach((o, j) => {
		muzzle(o, Math.atan2(core[1] - o[1], -o[0]), m === 4 ? .61 : .89);
		shoot(o, goal, first + j * .011, hinge, {
			kind: "beam",
			arc: m === 3 ? j ? 1 : -1 : 0,
			bank: 0,
			curl: m === 4 ? .74 : 0,
			power: .42,
			width: 1.25
		});
	});
	if (m === 1) for (const q of ring(7, 2.12)) shoot(q, core, .47, main, {
		kind: "vortex",
		arc: .38,
		bank: 1.18,
		curl: 1,
		power: 0
	});
	else {
		focus = ground(G(m === 3 ? 3.9 : 0));
		shoot(goal, focus, .509, main, {
			kind: "beam",
			arc: m === 3 ? 1.31 : 0,
			bank: 1.04,
			curl: m === 4 ? 1.23 : 0,
			power: 0,
			width: 2.45
		});
	}
	return {
		focus,
		main,
		hinge
	};
}
function bombardment({ m, L, shoot, muzzle, well, ground, chain, first, focus, main, hinge }) {
	main = .705;
	if (m === 0) {
		const mines = row(5, 5.4, .15).map(([x, y]) => ground(P(x + 1.29, y)));
		shoot(muzzle(P(-4.61, .98), .97), mines[0], first, hinge, {
			kind: "shell",
			arc: 3.76
		});
		chain(mines, hinge, main, "arc");
		focus = mines[4];
	} else if (m === 1 || m === 4) {
		for (const s of signs) {
			const a = muzzle(P(s * 4.44, .95), s > 0 ? 2.36 : .73), b = ground(G(s * (m === 4 ? 2.49 : -1.98)));
			shoot(a, b, first, hinge, {
				kind: "shell",
				arc: 3.31,
				bank: s * .65
			});
			if (m === 1) shoot(b, G(), hinge, main, {
				kind: "arc",
				arc: .73,
				bank: 0,
				curl: .43
			});
			else for (let j = 0; j < 5; j++) shoot(b, G(), hinge + j * .013, main, {
				kind: "vortex",
				arc: 2.4 + j * .48,
				bank: j * .52 - .98,
				curl: 0,
				power: 0
			});
		}
		focus = ground(G());
	} else if (m === 2) {
		const top = P(0, 5.4);
		shoot(muzzle(L, 1.1), top, first, hinge, {
			kind: "shell",
			arc: .91
		});
		focus = G();
		circle(10, 3.55, .18, .27).forEach((q, j) => shoot(top, ground(q), hinge, main + (j - 5) * .009, {
			kind: "shell",
			arc: 1,
			bank: 0,
			curl: 0,
			power: .36
		}));
		shoot(top, focus, hinge + .08, main, {
			kind: "lance",
			arc: 0,
			bank: 0,
			curl: 0,
			power: 0
		});
	} else {
		const a = muzzle(P(-4.65, 1.05), 1.16);
		row(5, 5.6, .15).forEach(([x], j) => {
			const b = well(P(x + 1, .32 + j * .96), .55);
			shoot(a, b, first + j * .052, hinge + (main - hinge) * j / 4, {
				kind: "shell",
				arc: 3.2 - .36 * j,
				bank: .1 * j
			});
			focus = b;
		});
	}
	return {
		focus,
		main,
		hinge
	};
}
function bounces({ m, core, shoot, lens, ground, chain, first, focus, main, hinge }) {
	main = .704;
	if (m === 3) {
		const a = lens(P(0, 5.23));
		focus = ground(G());
		for (const s of signs) {
			const b = lens(P(s * 3.23, 3.61), s * .62);
			shoot(a, b, first, hinge);
			shoot(b, focus, hinge, main, {
				kind: "beam",
				arc: 0,
				bank: 0,
				curl: .53
			});
		}
	} else {
		const star = ring(5, 2.56);
		const list = [
			[
				P(-4, 1),
				P(-2.87, 4.69),
				P(0, 1.13),
				P(2.79, 4.9),
				P(4, 1.45)
			],
			[
				P(-3, 1),
				P(0, 5.18),
				P(3, 1),
				P(-3, 1),
				core
			],
			[...Array.from({ length: 6 }, (_, i) => star[i * 2 % 5]), core],
			[],
			[
				P(-4, 1.6),
				P(-2.86, 3.82),
				P(-.12, 2.7),
				P(2.63, 4.51),
				G(4.1)
			]
		][m];
		const key = /* @__PURE__ */ new Set();
		for (const q of list) if (!key.has(q.join())) {
			key.add(q.join());
			lens(q, q[0] * .16, .65);
		}
		focus = list.at(-1);
		hinge = first + (main - first) / (list.length - 1);
		chain(list, first, main, "beam");
	}
	return {
		focus,
		main,
		hinge
	};
}
function penetration({ m, L, node, shoot, muzzle, lens, gate, ground, first, focus, main, hinge }) {
	if (m === 0 || m === 1) {
		const wall = node("wall", P(1.37, 2.71), 2.29, -.71, 1);
		const n = m === 0 ? 3 : 5;
		for (let j = 0; j < n; j++) {
			const y = (j - (n - 1) / 2) * (m === 0 ? 1.46 : .79);
			shoot(gate(P(-3.93, 2.71 + y), .88, m === 0 ? .81 : .61), m === 0 ? wall : P(wall[0], 2.71 + y, 0), first + j * .026, hinge + j * .03, {
				kind: "lance",
				arc: 0,
				bank: .66,
				curl: 0,
				power: .52,
				width: 1.36
			});
		}
		focus = m === 0 ? ground(G(4.39)) : wall;
		if (m === 0) shoot(wall, focus, hinge + .066, main, {
			kind: "lance",
			arc: .2,
			bank: 0,
			curl: 0,
			power: 0,
			width: 1.58
		});
		else shoot(L, wall, .487, main, {
			kind: "lance",
			arc: 0,
			bank: 0,
			curl: 0,
			power: 0,
			width: 2.65
		});
	} else if (m === 3) {
		const a = muzzle(P(-4.2, 3.32), .11, 1.19), b = lens(P(1.4, 4), -.49, .87);
		shoot(a, b, first, hinge, {
			kind: "lance",
			arc: .21,
			bank: 0,
			curl: 0,
			power: .98,
			width: 2.46
		});
		row(7, 5.71, .19).forEach(([x, y], j) => {
			const q = P(x + 1.4, y);
			shoot(b, q, hinge + .028, main + .012 * Math.abs(j - 3), {
				kind: "shard",
				arc: .64,
				bank: 0,
				curl: 0,
				power: .24
			});
		});
		focus = G(1.4);
	} else {
		focus = m === 2 ? G() : P(0, 5.1);
		for (const s of signs) {
			const base = gate(P(3.55 * s, m === 2 ? 4.59 : 1.04), s * .52, 1.22);
			for (let j = 0; j < 5; j++) shoot(P(base[0] + s * (j - 2) * .35, base[1] + (j - 2) * .41, .63 * sin(j)), focus, first + j * .043, hinge + (main - hinge) * j / 4, {
				kind: "lance",
				arc: .27,
				bank: s * .46,
				curl: 0,
				power: .27,
				width: 1.21
			});
		}
	}
	return {
		focus,
		main,
		hinge
	};
}
function transfer({ m, core, shoot, lens, well, ground, chain, first, focus, main, hinge }) {
	main = .705;
	if (m === 0 || m === 2) {
		const rail = row(5, 7.88, 3.63).map(([x, y], j) => well(P(x, y + (m === 0 ? sin(j * 2.15) * 1.4 : 0)), .54));
		hinge = first + .069;
		chain(rail, first, first + .276, "arc");
		for (let j = m === 0 ? 4 : 1; j <= 4; j++) {
			const q = ground(G(rail[j][0]));
			shoot(rail[j], q, first + j * .069, main - (4 - j) * .069, {
				kind: "arc",
				arc: 0,
				bank: .53,
				curl: 0,
				power: .56,
				width: 1.58
			});
			focus = q;
		}
	} else if (m === 3) {
		const q = well(core, .95);
		ring(5, 2.41).forEach((v, i) => {
			lens(v, .42 * sin(i), .55);
			shoot(q, v, first, hinge, {
				kind: "arc",
				arc: .31,
				bank: 0,
				curl: 0,
				power: .25
			});
			shoot(v, q, hinge, main, {
				kind: "arc",
				arc: -.43,
				bank: .72,
				curl: 1,
				power: 0
			});
		});
	} else for (const s of signs) {
		const points = [
			P(0, 5.26),
			P(2.77 * s, 3.71),
			P(1.62 * s, 1.27),
			m === 1 ? G() : G(-s * 4.13)
		];
		points.forEach((p, j) => {
			if (j || s < 0) well(p, .52);
		});
		chain(points, first, main, "arc");
		hinge = first + (main - first) / 3;
		focus = points.at(-1);
	}
	return {
		focus,
		main,
		hinge
	};
}
function transit({ m, core, shoot, muzzle, gate, ground, first, focus, main, hinge }) {
	if (m === 0 || m === 2) {
		const enter = gate(P(-1.28, 1.88), -.71, 1.17);
		shoot(muzzle(P(-4.52, 1.72), .08), enter, first, hinge, {
			kind: "lance",
			arc: .36
		});
		focus = ground(G(1.72));
		for (const z of m === 0 ? [0] : [
			-1,
			0,
			1
		]) shoot(gate(P(1.62 + z * 2.47, 5.12), z * .49, .99), focus, hinge + .036, main, {
			kind: "lance",
			arc: .18,
			bank: z * .86,
			curl: 0,
			power: 0,
			width: m === 0 ? 1.61 : 1
		});
	} else if (m === 3) {
		const a = gate(P(-3.35, 3.84), .83, 1.46), b = gate(P(3.35, 3.84), -.83, 1.46);
		for (let j = 0; j < 2; j++) shoot(a, b, first + j * .151, first + .14 + j * .151, {
			kind: "bolt",
			arc: j ? 1 : -1,
			bank: 1.49,
			curl: 0,
			power: .57
		});
		hinge = first + .14;
		focus = ground(G());
		shoot(a, focus, first + .3, main, {
			kind: "bolt",
			arc: .35,
			bank: .97,
			curl: .56,
			power: 0,
			width: 1.83
		});
	} else {
		const top = gate(P(0, 5.1), 0, 1);
		for (const s of signs) {
			const a = gate(P(s * 3.45, 1.64), -s * .71, 1.22);
			shoot(P(-s * 1.41, .38), a, first, hinge, {
				kind: "bolt",
				arc: 1.64,
				bank: s * .67
			});
			if (m === 1) {
				focus = G(-s * 4.33);
				shoot(a, focus, hinge + .03, main, {
					kind: "bolt",
					arc: 1.35,
					bank: -s * .7
				});
			}
		}
		if (m === 4) {
			focus = G();
			for (const [x, y] of row(5, 6.17, .23)) shoot(top, P(x, y), hinge + .03, main, {
				kind: "lance",
				arc: .96,
				bank: 0,
				curl: 0,
				power: .32,
				width: 1.48
			});
		} else shoot(top, core, hinge + .035, main, {
			kind: "arc",
			arc: 0,
			bank: .65,
			curl: 0,
			power: .42
		});
	}
	return {
		focus,
		main,
		hinge
	};
}
function infall({ m, core, shoot, lens, well, first, focus, main, hinge }) {
	const a = well(core, 1.33), n = [
		7,
		2,
		3,
		4,
		6
	][m];
	ring(n, 2.46, 2.95, m * .66).forEach((o, j) => {
		if (m === 4) lens(o, sin(j) * .42);
		shoot(o, a, first + j * .017, hinge + .038 * j / n, {
			kind: "vortex",
			arc: .68,
			bank: 1.28,
			curl: m === 0 ? 1.4 : .94,
			power: .28,
			width: 1.13
		});
	});
	if (m === 0) {
		focus = G();
		shoot(a, focus, .52, main, {
			kind: "beam",
			arc: 0,
			bank: 0,
			curl: 0,
			power: 0,
			width: 2.81
		});
	}
	if (m === 1 || m === 2) for (const s of signs) {
		focus = P(4.38 * s, 2.64 + (m === 1 ? .3 : 2.31) * s);
		shoot(a, focus, .51, main, {
			kind: m === 1 ? "beam" : "shard",
			arc: .21,
			bank: 0,
			curl: 0,
			power: .69,
			width: 2
		});
	}
	if (m === 3) {
		focus = G();
		for (const [x, y] of row(9, 8, .14)) shoot(a, P(x, y), .52, main + .012 * Math.abs(x), {
			kind: "shell",
			arc: 1.04,
			bank: 0,
			curl: 0,
			power: .27
		});
	}
	if (m === 4) {
		shoot(P(0, 5.91, -.77), a, .499, main, {
			kind: "beam",
			arc: 0,
			bank: 0,
			curl: .42,
			power: 0,
			width: 1.34
		});
		for (const q of circle(10, 4, .13)) shoot(a, q, .49, main, {
			kind: "vortex",
			arc: 1.04,
			bank: 0,
			curl: .5,
			power: .26
		});
	}
	return {
		focus,
		main,
		hinge
	};
}
//#endregion
//#region src/packs/siege/catalog.js
const inks = {
	fire: "Fire 561416 ff5919 fff3a8",
	ice: "Ice 112c71 40c7ff e3fffe",
	sun: "Light 512009 ffb538 fff5cf",
	jade: "Nature 06383d 1be69f e7ffa5",
	void: "Cosmos 1f0854 885cff 8afffa",
	rose: "Arcane 581036 fd4683 fff5b4",
	wave: "Water 143076 119eeb 83fff0",
	iron: "Metal 213554 79aada ffebaf",
	ash: "Shadow 431655 b856eb ffc38d",
	plasma: "Lightning 2a1975 5286ff dbfcff"
};
const actions = [
	["Interception", "Reflection"],
	["Convergence", "Overload"],
	["Bombardment", "Detonation"],
	["Bounces", "Focus"],
	["Release", "Penetration"],
	["Arc transfer", "Discharge"],
	["Transit", "Exit"],
	["Infall", "Ejection"]
];
const rows$2 = `sun 6.4|Aegis reversal|A convex aegis turns a lance back on its launcher.
plasma 5.9|Battery splitter|A single pulse rebounds in three arcs at the battery.
rose 6.1|Double guard|Twin volleys meet on the shield before a single counterstrike.
fire 5.7|Broken bulwark|Shots score the ward before a final shell breaks through to the ground.
ice 6.7|Ice fan|A wall freezes at the contact point, then fans out a volley of splinters.
plasma 6.2|Storm pincers|Opposing cannons trap a core and drive it straight down.
fire 5.8|Siege furnace|Three barrels compress a charge that bursts at gun height.
iron 6.6|Fortress scissors|Crossed trails connect lower and upper cannons. Shots return to the axis.
void 6.5|Escape the vise|Two guns trap a sphere before it deflects toward a flank.
jade 6.9|Artillery crown|Five suspended cannons feed a core. A secondary shot spirals down.
fire 6.6|Powder train|A mortar shell starts a five-mine chain reaction across the field.
rose 6.4|Crossfire at the keep|Two opposing barrages join in a central charge.
sun 6.8|Golden umbrella|A shell opens at its apex. Submunitions trace a ring on the ground.
ash 7.1|Rampart staircase|A barrage climbs the levels of a trap and blasts its crown.
wave 6.2|Harbor defense|Shells on both sides raise fountains that converge in the middle.
ice 6.9|Mirror zigzag|A ray skips between four mirrors and burns through the final lens.
sun 6.7|Solar triangle|A ray tours three lenses before bouncing into the triangle.
jade 6.3|Defensive rosette|Five star points route a beam to a central mirror.
rose 6.1|Broken axis|Twin lenses split the shot and cross their fire near the ground.
plasma 6.4|Moat crossing|Tilted gates carry the beam over a moat and direct it downward.
iron 6.5|Spirit stake|Three lances hit a single seal in turn. A breach exposes a second target.
sun 6.4|Pike wall|A vertical rank of spears cuts through a veil and strikes a shield.
ash 6.7|Castle fangs|Two wings of lances descend into one fissure.
ice 6.8|Ballista frost|A giant bolt lodges in a charm and releases smaller blades downward.
jade 6.3|Sylvan trap|Javelins spring from the ground and close above the target.
plasma 6.7|Five conductors|A discharge connects five relays in a wave. The last fires downward.
void 7.1|Tempest knot|Lightning branches down two arms and braids under the junction.
rose 6.2|Fractured crest|A suspended rail feeds four ground strikes.
fire 6.6|Ember cage|Five hooks collect current from the center, then squeeze it back into the core.
wave 6.7|Bay serpents|Twin currents skip between cradles and strike opposite ends.
void 6.4|The far gate|A bolt vanishes into a low gate and falls vertically from the vault.
sun 6.6|Flank exchange|Gates redirect shots toward the opposite flanks.
jade 7.2|Well of arrows|An inlet captures one bolt. Three exits fire a curved volley.
ash 6.9|False loop|A projectile slips through a rift twice. Its third flight ends in a strike.
ice 6.3|Frost spire|Twin low gates take a charge. An upper gate ejects ice lances.
void 7.2|Heart of collapse|Orbiting fragments fall into a dark core. Rebound strikes the ground.
rose 6.9|Rose pulsar|A double spiral feeds opposing jets.
ice 6.5|Shattered orbit|Frozen rings feed the oblique ejection of two ice cores.
fire 7.1|Coronal eruption|Four tongues of flame hit a sun that ejects a molten shower.
sun 7.6|Fall of the citadel|Six beacons collapse into the center. The final shock radiates outward.`.trim().split("\n");
function siegeCatalog() {
	return rows$2.map((line, variant) => {
		const [key, short, name] = line.split("|");
		const [tone, length] = key.split(" "), [element, ...colors] = inks[tone].split(" ");
		const { cine, contacts, hinge } = score(variant);
		const [b, d] = actions[Math.floor(variant / 5)];
		const phases = [
			[0, "Deployment"],
			[cine.launch, b],
			[hinge, d],
			[cine.hit, "Impact"],
			[cine.wave, "Shock wave"],
			[.88, "Decay"]
		];
		return {
			id: 4641 + variant,
			kind: "siege",
			cat: "sieges",
			variant,
			short,
			name,
			element,
			colors: colors.map((x) => "#" + x),
			inspiration: "Sieges",
			scaleTag: "epic",
			loop: false,
			mods: [],
			shockRadius: 1,
			spall: 1,
			size: 1,
			energy: 1,
			duration: +length,
			cine,
			contacts,
			phases
		};
	});
}
//#endregion
//#region src/packs/siege/pack.js
var pack_default$9 = definePack({
	key: "siege",
	label: "Sieges",
	search: {
		fresh: true,
		combined: true
	},
	catalog: siegeCatalog,
	kinds: [defineKind({
		kind: "siege",
		controls: {
			rigid: true,
			fields: [range("shockRadius"), range("spall")]
		},
		score: { direct: (s, i, key, lines) => i === 2 ? lines[1] ? 1 : 0 : null },
		search: {
			tags: "siege defense defence attack barrage shield",
			taxonomy: {
				type: "volley",
				role: "attack",
				archetype: "projectile-volley"
			}
		}
	})]
});
//#endregion
//#region src/packs/conflux/catalog.js
const scores$1 = [
	[
		"Clash of Tides",
		"Surf hits a fire jet, erupting into a fan of scalding steam.",
		0,
		2.1,
		6.4,
		23,
		52,
		61,
		"13bff5 ff4918 fffadb"
	],
	[
		"Rime Channel",
		"Converging currents heave up a comb of ice.",
		1,
		.9,
		5.5,
		19,
		46,
		57,
		"235dff 10d7a8 cfefff"
	],
	[
		"Storm on the Levee",
		"Two swells break into a branching electrical storm.",
		2,
		2.8,
		5.2,
		28,
		59,
		64,
		"0897ff 947dff f2ffff"
	],
	[
		"Solstice Eye",
		"Gold fire winds an oncoming current into a storm column.",
		3,
		1.4,
		6.8,
		26,
		48,
		57,
		"24d5c9 f7a027 fffaea"
	],
	[
		"Crown of Geysers",
		"Two hot springs unfurl a flower of foam.",
		5,
		2.45,
		5.8,
		21,
		54,
		64,
		"19bed4 fa617c ffe7be"
	],
	[
		"Caldera Rupture",
		"Glacial blades pierce a lava bed and erupt from the crater.",
		1,
		.48,
		5.7,
		23,
		47,
		55,
		"7feeff ff5112 fff9e7"
	],
	[
		"Glacial Siphon",
		"An under-ice tremor releases tall plumes of water.",
		0,
		.35,
		5.2,
		28,
		56,
		67,
		"317fce ff833b e4ffff"
	],
	[
		"Aurora in Ash",
		"Ice splinters discharge through hot volcanic dust.",
		2,
		1.2,
		6.1,
		32,
		51,
		59,
		"41c9ff e63f15 fdf9b4"
	],
	[
		"Obsidian Sword",
		"Fire and frost forge diagonal blades of obsidian.",
		4,
		1.25,
		4.7,
		24,
		46,
		58,
		"61adff cd3307 ffb754"
	],
	[
		"Sun Crystal",
		"A refracting crystal condenses inside ruptured magma.",
		6,
		.76,
		6.3,
		22,
		57,
		65,
		"96f9ff db4313 fff397"
	],
	[
		"Giant’s Conductor",
		"Lightning hits a basalt spire and forks through the cracks.",
		2,
		1.65,
		4.5,
		28,
		42,
		49,
		"6887ff eba862 fcf5ff"
	],
	[
		"Peak Crusher",
		"A discharge splits a rocky tooth into smaller columns.",
		1,
		2.65,
		5.7,
		31,
		53,
		62,
		"af85ff b17b67 fffadb"
	],
	[
		"Cyclone Grit",
		"A dust funnel lifts stones loosened by a strike.",
		3,
		1.1,
		5.1,
		21,
		44,
		55,
		"4acbe1 dc7642 fff7bb"
	],
	[
		"Thunder Under the Skin",
		"Crimson arcs scythe across the slope after a strike.",
		4,
		1.98,
		4.9,
		25,
		48,
		54,
		"f04d71 987a6b ffecb2"
	],
	[
		"Mine Collapse",
		"A lightning-struck pillar draws rubble into its collapsing core.",
		7,
		2.45,
		6.4,
		27,
		51,
		60,
		"4574ff a37e5e fbf6df"
	],
	[
		"Fang of Winter",
		"A frost cyclone drives a crown of icicles into the ground.",
		1,
		.63,
		6.6,
		18,
		55,
		66,
		"befdff 258add ebf3ff"
	],
	[
		"Snow Flare",
		"Arcs ignite where two spiralling winds intersect.",
		2,
		2.2,
		5.7,
		24,
		50,
		59,
		"21c7f5 4549ff efd7ff"
	],
	[
		"Northern Needles",
		"Pressurised frost unleashes a crosswind of cutting needles.",
		4,
		2.87,
		5.3,
		18,
		49,
		57,
		"c4f8ff 566bdb ffecff"
	],
	[
		"Pole Star",
		"Compressed snow blooms into six petals.",
		5,
		2.59,
		6.2,
		19,
		46,
		56,
		"50f3de 3263ee f4ffff"
	],
	[
		"Blizzard Prism",
		"Ray-splitting amber crystallises in a whirling blizzard.",
		6,
		2.42,
		6.8,
		23,
		53,
		60,
		"abe8ff 357ac3 ffca67"
	],
	[
		"Monsoon Sickles",
		"Opposing crescents release a plume of water.",
		0,
		1.5,
		4.8,
		20,
		45,
		54,
		"32d8be 2b84fe ffdf87"
	],
	[
		"Split Sky",
		"Crossing cuts tear open the sky with lightning.",
		2,
		2.55,
		4.5,
		18,
		46,
		55,
		"f24d98 a855fd fff3ff"
	],
	[
		"Crimson Typhoon",
		"Two curved blades pull up a vortex of fire.",
		3,
		1.1,
		5.4,
		25,
		44,
		54,
		"ff3214 f59517 fffcc5"
	],
	[
		"Four Winds",
		"Four cutting wakes rebound from a collision of blades.",
		4,
		2.4,
		4.6,
		17,
		40,
		47,
		"25cfff ff9675 fdf4da"
	],
	[
		"Horizon Cut",
		"Twin arcs fold into a dark core that bursts with light.",
		7,
		2.84,
		5.8,
		23,
		50,
		59,
		"c12488 4348e5 fde9ef"
	],
	[
		"Mangrove Well",
		"Interlacing roots draw an eruption of water from the soil.",
		0,
		1.46,
		6.9,
		22,
		56,
		67,
		"b7ea41 1b9f82 8feaff"
	],
	[
		"Glass Thorn",
		"Sap from rising shoots freezes into pointed crystals.",
		1,
		1.18,
		6.2,
		20,
		54,
		62,
		"40e295 dfed65 ddffff"
	],
	[
		"Storm Veins",
		"Vines gather charge and pass it through forked veins.",
		2,
		3.18,
		6.7,
		18,
		52,
		61,
		"5ec54c 12cdb2 fff774"
	],
	[
		"Volcanic Bloom",
		"Flaming shoots unfold a blossom of embers.",
		5,
		2.32,
		7.2,
		22,
		53,
		64,
		"fb460b eaa329 ffffc1"
	],
	[
		"Forest Pearl",
		"Vines cradle a dewdrop that splits light into rays.",
		6,
		2.78,
		6.6,
		25,
		55,
		63,
		"319849 70ec8a fdeb8e"
	],
	[
		"Chalice of Light",
		"Droplets meet at the focus of a lens and jet out in arcs.",
		0,
		2.42,
		6.3,
		24,
		51,
		61,
		"1ea2f7 f4b632 e3fcff"
	],
	[
		"Amethyst Rift",
		"Concentrated rays split a shell of amethyst.",
		1,
		1.71,
		5.7,
		26,
		52,
		59,
		"8b35e6 ff93b3 d0faff"
	],
	[
		"Mirror Storm",
		"Reflections set a column of storm clouds in motion.",
		3,
		1.98,
		6.4,
		26,
		55,
		65,
		"4e84f7 67fae9 ffdf97"
	],
	[
		"Solstice Rosette",
		"Intersecting sunbeams open a golden rosette.",
		5,
		2.37,
		5.8,
		27,
		54,
		64,
		"f99936 ff5d4e fff6b0"
	],
	[
		"Spectral Split",
		"Crystal faces deflect coloured beams outward.",
		6,
		2.92,
		5.4,
		24,
		48,
		55,
		"ed427b 4bbaf8 fff782"
	],
	[
		"Black Spring",
		"Streams tighten their orbit and erupt under pressure.",
		0,
		1.8,
		6.2,
		20,
		56,
		64,
		"3e27c9 33bec9 e8fcff"
	],
	[
		"Star Entanglement",
		"Clashing spirals cast lightning across the orbits.",
		2,
		2.82,
		5.9,
		22,
		51,
		58,
		"7433f3 ff339d cffeff"
	],
	[
		"Pressure Chamber",
		"Collapsing rings channel energy vertically upward.",
		3,
		1.9,
		6.7,
		25,
		55,
		66,
		"2952cf 23efc7 d8f5ff"
	],
	[
		"Pericentre Tear",
		"At its narrowest point the orbit breaks into diagonal cuts.",
		4,
		2.53,
		5.2,
		19,
		52,
		60,
		"8117df f74146 fffcb8"
	],
	[
		"Well of Two Suns",
		"Twin stellar coronas collapse into a singularity and flare again.",
		7,
		2.54,
		7.1,
		26,
		54,
		67,
		"fe6734 4583fe fff2b5"
	]
];
const charge = [
	"Rising tide",
	"Uplift",
	"Ionisation",
	"Gale",
	"Wind-up",
	"Sprouting",
	"Refraction",
	"Orbit"
];
const reaction = [
	"Fountain",
	"Crystallisation",
	"Discharge",
	"Cyclone",
	"Severance",
	"Bloom",
	"Spectrum",
	"Collapse"
];
function confluxCatalog() {
	return scores$1.map(([short, name, response, h, duration, a, b, c, hex], variant) => {
		const source = Math.floor(variant / 5), launch = a / 100, hit = b / 100, wave = c / 100;
		const focus = [
			0,
			h,
			0
		];
		const origin = [
			[
				-5.1,
				.42,
				.3
			],
			[
				0,
				5.76,
				.18
			],
			[
				.6,
				6.35,
				-.3
			],
			[
				-1.95,
				5.7,
				0
			],
			[
				-4.7,
				h,
				.25
			],
			[
				-1.8,
				.2,
				.4
			],
			[
				-4.5,
				5,
				.3
			],
			[
				-4.3,
				h,
				.4
			]
		][source];
		const contacts = [{
			at: hit,
			type: [
				"blast",
				"quake",
				"impact",
				"wave",
				"cut",
				"impact",
				"blast",
				"blast"
			][source],
			power: [
				1.07,
				1.16,
				.83,
				.88,
				.95,
				.6,
				.77,
				.94
			][source],
			span: .31,
			x: source === 4 ? .93 : .12,
			y: source === 5 ? .73 : -.86
		}, {
			at: wave,
			type: [
				"splash",
				"quake",
				"impact",
				"wave",
				"cut",
				"wave",
				"blast",
				"blast"
			][response],
			power: [
				.62,
				.76,
				.53,
				.6,
				.8,
				.39,
				.61,
				1.06
			][response],
			span: response === 3 ? .46 : .28,
			x: response === 4 ? -.85 : 0,
			y: .84
		}];
		return {
			id: 4681 + variant,
			kind: "conflux",
			cat: "elemental-clashes",
			short,
			name,
			variant,
			size: 1,
			energy: 1,
			duration,
			loop: false,
			scaleTag: "epic",
			inspiration: "Elemental Clashes",
			mods: [],
			element: [
				"Water",
				"Ice",
				"Lightning",
				"Air",
				"Fire",
				"Nature",
				"Light",
				"Cosmos"
			][source],
			colors: hex.split(" ").map((x) => "#" + x),
			cine: {
				rig: "conflux",
				launch,
				hit,
				wave,
				origin,
				focus
			},
			contacts,
			phases: [
				[0, charge[source]],
				[launch, "Approach"],
				[hit, "Collision"],
				[wave, reaction[response]],
				[.845, "Dissipation"]
			],
			sourceMotion: source,
			reaction: response
		};
	});
}
//#endregion
//#region src/packs/conflux/pack.js
var pack_default$8 = definePack({
	key: "conflux",
	label: "Elemental Clashes",
	search: {
		fresh: true,
		combined: true
	},
	catalog: confluxCatalog,
	kinds: [defineKind({
		kind: "conflux",
		controls: { rigid: true },
		search: {
			tags: "elemental clashes element clash collision reactions",
			taxonomy: {
				type: "explosion",
				role: "attack",
				archetype: "burst-explosion"
			}
		}
	})]
});
//#endregion
//#region src/packs/fracture/catalog.js
const rows$1 = `Firmament cleaver|An oblique cut splits the sky over a frozen moon.|301769 8f4aff 8cfff9|5.6 25 48 59
Orion's belt|Parallel tears send three cuts through one point.|081c61 008dff fff3ac|5.1 26 52 59
World crossing|Crossed tears open and eject a spark.|54062e ff285e ffeecd|4.7 24 43 53
Storm spectrum|Slender fissures revolve around a shared blade.|1b0c56 ad3eff ffacf1|6.2 32 54 68
Equatorial scar|A long horizontal fault disgorges a heat front.|5d1209 ff5914 fff6b0|4.9 21 41 52
Accretion crown|A plasma belt spirals beyond the event horizon.|4e1405 ff6806 fff4ad|7.5 31 56 70
Gravity tides|Twin shadows collide on decaying orbits.|091246 4a55ff d9f5ff|6.8 23 55 65
Last pulsar|Polar jets erupt from a dying star.|052c5e 09c5f3 ffe3d2|7.1 29 59 71
Orbit jump|Bright currents recoil as tilted disks collide.|510c3a f75791 96ffe4|5.5 28 51 64
Light limit|A falling cloud curls around a black disk.|172255 9a7cef ffd7a6|7.8 36 61 74
Thirteenth hour|The hands meet in a blast and its sparks freeze in place.|51300e f6a542 c3faff|7.4 28 46 72
Second minute|Offset clock faces suspend flying shards.|16375b 40bbf5 ffe3a0|6.5 22 48 66
Contact second|A pendulum cuts the dial just before time stops.|28214c eac1af d1fcff|6.9 27 44 68
Retrograde|Hands running backwards arrest a ring of sparks.|45062c e73957 ffc973|5.9 32 51 73
Eclipse of hours|Three spinning dials collide and freeze moving glass.|100e5a 9b67fa ffc380|8.1 33 53 76
Tunnel threads|Two gates braid threads of light into a knot.|102863 377eff f7a7ff|6.2 32 55 66
Gates of zenith|A vertical discharge connects opposing mouths of a tunnel.|143045 22e1d4 fffcbc|5.4 29 53 64
Twin arc|Pairs of charges race in arcs over an abyss.|672104 fa9f19 ffc7d6|5.9 24 50 62
Serpent route|A ring rises where two twisting paths meet.|092a1f 09de8a fdffb6|6.3 33 58 67
Bridge collapse|The tunnels drift apart after their currents collide.|341357 c534f3 79f9ff|6.6 27 52 64
Abyssal gaze|An eye opens in a star cloud. Its pupil contracts on impact.|591228 f52246 ffc571|6.7 31 57 67
Seer's dream|A golden gaze tilts under the pressure of spirals.|70270b f1a819 fff9d5|7.3 36 61 71
Meridian eye|A vertical cleft focuses rays from both sides.|140946 b03ef6 8dfbf2|5.5 22 45 58
Great watcher|Lesser pupils orbit a central eye.|092336 2ccda1 fbe68a|7.5 24 59 70
Medusa's gaze|Winding beams converge on an ice-blue iris.|102c66 278cff b9f6ff|5.3 34 52 61
Star battery|Three portals fire a salvo into the heart of the formation.|2d064f dc37ff ffe194|5.3 27 51 61
Cross of fire|Four portal cannons close a fiery pincer.|5e1913 fc670f fffdb3|5.6 29 49 58
Needle constellation|Five blue needles pour into a common well.|181556 116dff 98ffda|6.1 30 55 65
Six poles|Six eddies eject projectiles along bent paths.|3e0a37 e84583 b8fff6|6.7 32 57 69
Siege wreath|Seven foci merge inside a single ring.|4e2305 eaa21d fff1da|7.2 33 59 70
Shattered mirror|A monolith splits radially, revealing glints of distant galaxies.|082340 30d2ef ffc7ac|5.6 24 47 61
Midnight triangle|Three sharp edges cross the void and shatter its surface.|1a1954 755aef 7effef|6.8 34 58 69
Astral prison|A cage enclosing a luminous core breaks into glass scales.|0e3827 20d190 fff7b5|5.7 23 50 64
Crown fault|The spires of a crystalline crown turn inward one by one.|552505 f0a03e fff2bb|6.3 31 54 65
Glass rose|A layered mirror flexes and scatters sharp petals.|59082a ff3d6c fcbbff|6.5 27 51 63
Nebula blossom|Streams of light grow around a blossoming rift.|22104e 9948ff ffa070|7.3 35 58 68
Tidal lily|Cold petals curl into a narrow strait of blue light.|063665 00d5fc ffb5f5|6.9 30 56 69
Union of suns|Twin star rosettes fuse in a single flash.|742b0e f97417 fff38b|7.1 36 60 72
Void fern|Emerald shoots curl between collapsing petals.|0c3150 11da83 eeffb2|6.2 31 52 64
Falling star garden|Open blossoms cast streamers beyond the garden.|480652 ff49bc 99fcff|8 36 61 74`.trim().split("\n");
const stages = [
	[
		"Incision",
		"Blades",
		"Cleave",
		"Breach"
	],
	[
		"Lensing",
		"Accretion",
		"Collapse",
		"Jet"
	],
	[
		"Dial",
		"Countdown",
		"Time stop",
		"Release"
	],
	[
		"Gates",
		"Crossing",
		"Collision",
		"Separation"
	],
	[
		"Eyelids",
		"Gaze",
		"Focus",
		"Recoil"
	],
	[
		"Portals",
		"Volley",
		"Collision",
		"Wave"
	],
	[
		"Mirror",
		"Stress",
		"Fracture",
		"Splinters"
	],
	[
		"Sprouting",
		"Petals",
		"Blossom",
		"Dispersal"
	]
];
function fractureCatalog() {
	return rows$1.map((row, variant) => {
		const [short, name, colors, clock] = row.split("|");
		const [duration, l, h, w] = clock.split(" ").map(Number);
		const launch = l / 100, hit = h / 100, wave = w / 100;
		const family = Math.floor(variant / 5), a = variant % 5;
		const phases = [
			0,
			launch,
			hit,
			wave,
			.866
		].map((time, i) => [time, i < 4 ? stages[family][i] : "Afterglow"]);
		const type = [
			"cut",
			"quake",
			"impact",
			"blast",
			"impact",
			"blast",
			"cut",
			"blast"
		][family];
		const angle = family === 3 ? [
			0,
			1.57,
			.14,
			.46,
			-.32
		][a] : [
			.86,
			.48,
			-.72,
			1.25,
			0
		][a];
		const focus = [
			0,
			2.7,
			0
		], origin = [
			-3.54 * Math.cos(angle),
			2.7 - 2.27 * Math.sin(angle),
			.47
		];
		if (family === 3 || family === 5) {
			const theta = family === 3 ? angle + Math.PI : Math.PI * .5;
			origin.splice(0, 3, 3.35 * Math.cos(theta), 2.7 + 1.93 * Math.sin(theta), .4 * Math.sin(theta * 2));
		}
		const contacts = [{
			at: hit,
			type,
			power: [
				1.56,
				1.26,
				.91,
				1.17,
				.82,
				1.23,
				1.21,
				.93
			][family],
			span: family === 2 ? .13 : .31,
			x: Math.cos(angle),
			y: Math.sin(angle)
		}, {
			at: wave,
			type: family === 2 ? "blast" : "wave",
			power: family === 2 ? 1.14 : .64,
			span: family === 2 ? .33 : .47,
			x: -Math.sin(angle),
			y: .7
		}];
		return {
			id: 4721 + variant,
			kind: "fracture",
			cat: "dimensional-fractures",
			short,
			name,
			variant,
			colors: colors.split(" ").map((c) => "#" + c),
			mods: [],
			duration,
			loop: false,
			size: 1,
			energy: 1,
			scaleTag: "epic",
			inspiration: "Dimensional Fractures",
			element: "Arcane",
			phases,
			contacts,
			cine: {
				rig: "fracture",
				launch,
				hit,
				wave,
				origin,
				focus
			}
		};
	});
}
//#endregion
//#region src/packs/fracture/pack.js
var pack_default$7 = definePack({
	key: "fracture",
	label: "Dimensional Fractures",
	search: { fresh: true },
	catalog: fractureCatalog,
	kinds: [defineKind({
		kind: "fracture",
		controls: { rigid: true },
		search: {
			tags: "spacetime rift dimensional fractures time warp",
			taxonomy: {
				type: "rift",
				role: "attack",
				archetype: "debris-fracture"
			}
		},
		interface: {
			anchors: {
				origin: [
					0,
					1.5,
					0
				],
				impact: [
					0,
					.4,
					0
				]
			},
			events: ["break", "blast"],
			actions: ["start", "stop"]
		}
	})]
});
//#endregion
//#region src/packs/aureole/pack.js
var pack_default$6 = definePack({
	key: "aureole",
	label: "Light Vaults",
	search: { fresh: true },
	catalog: aureoleCatalog,
	kinds: [defineKind({
		kind: "aureole",
		controls: {
			rigid: true,
			clip: studyClip(() => 4761)
		},
		search: {
			study: true,
			families: ["bastion"],
			tags: "golden dome barrier ward shield runes light sigils",
			taxonomy: {
				type: "barrier",
				role: "defense",
				archetype: "shield-barrier"
			}
		},
		interface: {
			anchors: {
				origin: [
					0,
					0,
					0
				],
				impact: [
					0,
					1.5,
					0
				]
			},
			events: ["impact", "break"],
			actions: [
				"impact",
				"break",
				"raise",
				"still",
				"powered"
			]
		}
	})]
});
//#endregion
//#region src/packs/current/breakers.js
const rows = [
	[
		"Undertow Well",
		"A hollow basin drains into a needle of water. The jet collapses into low radial ripples.",
		"01182e 008ba5 d6ffff",
		5.8,
		.17,
		.48,
		.56,
		"Intake",
		"Drawdown",
		"Cavity",
		"Rebound"
	],
	[
		"Broadside",
		"A breaking wall travels across the clearing. A hooked crest curls over the bank and throws a fan of spray.",
		"061c3f 0776bc c4edff",
		4.6,
		.24,
		.63,
		.69,
		"Gather",
		"Advance",
		"Break",
		"Backwash"
	],
	[
		"Fault Spring",
		"Three vents tear open along a buried fault. The floor erupts before the jets fold apart.",
		"041941 3dd9d7 eeffff",
		4.1,
		.09,
		.26,
		.42,
		"Tremor",
		"Seep",
		"Rupture",
		"Fountain"
	],
	[
		"Tidal Scissors",
		"Two scything currents cross at different heights. A blade of foam cuts down the seam.",
		"071341 377bea dcfaff",
		5.2,
		.23,
		.54,
		.67,
		"Parting",
		"Crosscut",
		"Shear",
		"Falls"
	],
	[
		"Glass Nautilus",
		"A rising spiral draws a shell in the air. Its spine unrolls and slams into the pool.",
		"061b29 13a184 e3ffed",
		6.3,
		.28,
		.67,
		.73,
		"Coil",
		"Unfurl",
		"Shell break",
		"Ripples"
	],
	[
		"Rain Harp",
		"A drifting curtain splits into falling cords. A pressure wave races beneath the drops.",
		"181442 786aea e5ecff",
		5.5,
		.32,
		.52,
		.78,
		"Mist",
		"Descent",
		"Downpour",
		"Resonance"
	],
	[
		"Manta Current",
		"Two translucent wings skim the surface. The tips fold inward and fling the wake backwards.",
		"06253d 26c2de fff9cd",
		5.9,
		.16,
		.58,
		.64,
		"Breach",
		"Glide",
		"Dive",
		"Wake"
	],
	[
		"Riptide Relay",
		"Three slanted crests rear up from separate pools. The last impact flings a spiral of spray overhead.",
		"04132d 2375ae b3fff1",
		6.8,
		.13,
		.38,
		.72,
		"Flood",
		"Race",
		"First crest",
		"Last crest"
	]
];
function breakerCatalog() {
	return rows.map(([short, name, hex, duration, launch, hit, wave, a, b, c, d], i) => {
		const contacts = [{
			at: hit,
			type: "splash",
			power: 1.04,
			span: .38,
			y: -1
		}, {
			at: wave,
			type: "wave",
			power: i === 2 ? 1.32 : .93,
			span: .42,
			y: 1
		}];
		if (i === 7) contacts.splice(1, 0, {
			at: (hit + wave) * .5,
			type: "splash",
			power: .81,
			span: .26,
			y: -1
		});
		return {
			id: 4805 + i,
			cat: "water-impacts",
			kind: "breaker",
			variant: i + 6,
			short,
			name,
			colors: hex.split(" ").map((x) => "#" + x),
			mods: [],
			element: "Water",
			scaleTag: "epic",
			inspiration: "Water Impacts",
			loop: false,
			duration,
			size: 1,
			energy: 1,
			phases: [
				[0, a],
				[launch, b],
				[hit, c],
				[wave, d],
				[wave + (1 - wave) * .61, "Settle"]
			],
			contacts,
			cine: {
				rig: "breaker",
				launch,
				hit,
				wave,
				origin: [
					i === 1 ? -2 : 0,
					i === 5 ? 4.7 : 2.08,
					0
				],
				focus: [
					0,
					i === 3 ? 1.76 : .86,
					0
				]
			}
		};
	});
}
//#endregion
//#region src/packs/current/pack.js
const water = studyClip(() => 4767, (e) => e.kind === "current" || e.kind === "breaker");
var pack_default$5 = definePack({
	key: "current",
	label: "Water Choreography",
	search: { fresh: true },
	catalog: currentCatalog,
	kinds: [defineKind({
		kind: "current",
		controls: {
			measure: "water",
			clip: water
		},
		search: {
			study: true,
			families: ["fluids"],
			tags: "water ribbons drop whirlpool splash vortex",
			taxonomy: {
				type: "water-flow",
				role: "environment",
				archetype: "water-fluid"
			}
		},
		interface: {
			anchors: {
				origin: [
					0,
					0,
					0
				],
				impact: [
					0,
					.2,
					0
				]
			},
			events: ["splash", "wave"],
			actions: ["start", "stop"]
		}
	})]
});
const breaker = definePack({
	key: "breaker",
	label: "Water Impacts",
	search: { fresh: true },
	catalog: breakerCatalog,
	kinds: [defineKind({
		kind: "breaker",
		controls: {
			measure: "water",
			clip: water
		},
		search: {
			families: ["fluids"],
			taxonomy: {
				type: "water-flow",
				role: "attack",
				archetype: "water-fluid"
			}
		}
	})]
});
//#endregion
//#region src/packs/kiln/catalog.js
const scores = [
	[
		"Cinder sphere",
		"A black glass shell traps fire while sparks fly from its molten rim.",
		12.28,
		"ba0509 ff390c ffc474",
		false,
		[
			[0, "Ignition"],
			[.054, "Burst"],
			[.098, "Heat wave"],
			[.23, "Plasma flow"],
			[.88, "Glass erosion"]
		]
	],
	[
		"Noon eclipse",
		"A dark sphere hides a plasma cloud. Prominences rise beyond its edge.",
		9.2,
		"b31a05 ff8c1a fff9ba",
		true,
		[
			[0, "Perigee"],
			[.25, "Ascent"],
			[.5, "Apogee"],
			[.75, "Descent"]
		]
	],
	[
		"Twin white dwarfs",
		"Two ice blue stars follow a tightening mutual orbit.",
		7.1,
		"163ec9 259ffe defcff",
		false,
		[
			[0, "Birth"],
			[.16, "Binary orbit"],
			[.62, "Convergence"],
			[.86, "Burnout"]
		]
	],
	[
		"Heart of collapse",
		"A burning sphere falls, collapses and ejects a ring of embers.",
		6.4,
		"790753 ff2753 fff293",
		false,
		[
			[0, "Expansion"],
			[.31, "Descent"],
			[.55, "Compression"],
			[.64, "Implosion"],
			[.681, "Recoil"],
			[.82, "Dust"]
		]
	],
	[
		"Lantern procession",
		"Three green flames lift off the ground in succession.",
		7.3,
		"015b68 0dffac f6ffb5",
		false,
		[
			[0, "Left lantern"],
			[.14, "Centre"],
			[.28, "Right lantern"],
			[.52, "Levitation"],
			[.82, "Dispersal"]
		]
	],
	[
		"Accretion disc",
		"A flattened trail of incandescent dust wraps around an indigo core.",
		8.8,
		"3a17cf 7cb9ff fde0ff",
		true,
		[
			[0, "Rotation"],
			[.25, "Bank"],
			[.5, "Transit"],
			[.75, "Return"]
		]
	],
	[
		"Windblown flame",
		"Wind bends a pale flame rising from a violet base and carries the curling smoke away.",
		8.6,
		"823cae ff8d38 fff0ae",
		false,
		[
			[0, "Kindling"],
			[.09, "Flare"],
			[.27, "Convection"],
			[.76, "Dying flame"],
			[.94, "Smoke"]
		]
	],
	[
		"Fire whirl",
		"Twin braids of flame turn around a central axis.",
		6.4,
		"b51a0c ff6826 fff899",
		true,
		[
			[0, "Turn"],
			[.25, "Twist"],
			[.5, "Exchange"],
			[.75, "Return"]
		]
	],
	[
		"Curtain of fire",
		"Flames erupt along a fissure and yield to gusts of wind.",
		7.7,
		"d32305 ff781e ffd586",
		true,
		[
			[0, "Fissure"],
			[.3, "Flare-up"],
			[.71, "Flow"]
		]
	],
	[
		"Wisp circle",
		"A turquoise crown burns around a hollow centre.",
		8.2,
		"1a248c 13e7b6 c8fff2",
		true,
		[
			[0, "Wreath"],
			[.25, "Curl"],
			[.5, "Pulse"],
			[.75, "Rotation"]
		]
	],
	[
		"Converging jets",
		"Two narrow jets converge into a white flame.",
		5.8,
		"290faf 4070ff f8fbff",
		true,
		[
			[0, "Inflow"],
			[.3, "Compression"],
			[.66, "Pressure rise"]
		]
	],
	[
		"Grassfire",
		"A low front of red flame leaves a trail of charred ground.",
		5.4,
		"8b0f09 ff4815 ffd065",
		false,
		[
			[0, "Spark"],
			[.09, "Flash"],
			[.15, "Wave"],
			[.46, "Spread"],
			[.78, "Ash"]
		]
	]
];
const centres = [
	1.93,
	2.9,
	2.58,
	2.42,
	2.37,
	2.74,
	2.46,
	2.72,
	2.52,
	1.43,
	2.44,
	2.28
];
const wideShots = /* @__PURE__ */ new Set([
	2,
	4,
	8,
	11
]);
const flatShots = /* @__PURE__ */ new Set([5, 9]);
const directNotes = {
	0: {
		Ignition: "A molten rim spreads around the base of the sphere.",
		Burst: "The hot shell expands in a short burst.",
		"Heat wave": "A wave of heat sweeps over the ground.",
		"Plasma flow": "Plasma swirls beneath the dark glass surface.",
		"Glass erosion": "The shell crumbles and the last embers fade."
	},
	6: {
		Kindling: "A low flame lights the fuel bed.",
		Flare: "The pale inner flame climbs above a violet base.",
		Convection: "The wind bends rising gas and carries sparks away.",
		"Dying flame": "The flame shrinks towards the embers.",
		Smoke: "Thin smoke trails curl away from the last hot spot."
	},
	9: { Rotation: "The flames circle back to the starting point." },
	10: { Compression: "The two jet fronts meet and compress." }
};
function kilnCatalog() {
	return scores.map(([short, name, duration, palette, loop, steps], variant) => {
		const sphere = variant < 6, force = [
			0,
			3,
			11
		].includes(variant);
		const launch = variant === 0 ? .025 : variant === 11 ? .055 : steps[1][0];
		const hit = force ? steps[variant === 3 ? 3 : 1][0] : steps[2][0];
		const wave = force ? steps[variant === 3 ? 4 : 2][0] : Math.min(.94, hit + .17);
		const cine = {
			rig: "kiln",
			launch,
			hit,
			wave,
			origin: [
				0,
				sphere ? 1.7 : 1.04,
				0
			],
			focus: [
				0,
				sphere ? 2.16 : 2.38,
				0
			]
		};
		const contacts = force ? [{
			at: hit,
			type: "blast",
			power: variant === 3 ? 1 : variant ? .38 : .62,
			span: .26,
			x: 0,
			y: -.88
		}, {
			at: wave,
			type: "wave",
			power: variant === 3 ? .46 : .23,
			span: .4,
			x: .14,
			y: -.78
		}] : [];
		const shotProfile = {
			fire: !sphere,
			centre: centres[variant],
			flat: flatShots.has(variant),
			wide: wideShots.has(variant),
			hit: variant === 3 ? .93 : 0,
			lightY: sphere ? 1.72 : 1.08,
			lightPower: sphere ? 25 : 16
		};
		const entry = {
			id: 4773 + variant,
			kind: "kiln",
			cat: "living-fire",
			variant,
			short,
			name,
			duration,
			loop,
			colors: palette.split(" ").map((s) => "#" + s),
			element: "Fire",
			mods: [],
			size: 1,
			energy: 1,
			scaleTag: sphere || variant === 8 || variant === 11 ? "epic" : "medium",
			inspiration: "Fire & Plasma",
			keywords: sphere ? "fireball sphere fire orb plasma sun flames ember glow" : "fire embers wind smoke wildfire curl campfire hearth flame",
			phases: steps,
			contacts,
			cine,
			shotProfile
		};
		if (directNotes[variant]) entry.note = directNotes[variant];
		return entry;
	});
}
//#endregion
//#region src/packs/kiln/pack.js
const direct$1 = (s, i, key) => s.note?.[key];
var pack_default$4 = definePack({
	key: "kiln",
	label: "Living Fire",
	search: { fresh: true },
	catalog: kilnCatalog,
	kinds: [defineKind({
		kind: "kiln",
		controls: {
			measure: "fire",
			clip: studyClip((s) => s.variant < 6 ? 4773 : 4779)
		},
		score: { direct: direct$1 },
		search: {
			study: true,
			families: ["fire", "elements"],
			tags: "fire smoke embers flame inferno",
			taxonomy: {
				type: "fire",
				role: "ambient",
				archetype: "fire-plume"
			},
			classify: (e) => e.variant < 6 ? {
				type: "aura",
				role: "ambient",
				archetype: "vortex-gravity"
			} : null,
			words: (e) => e.variant < 6 ? "orb sphere" : "wind hearth",
			series: {
				plasma: (e) => e.variant < 6,
				hearth: (e) => e.variant >= 6
			}
		},
		interface: {
			anchors: {
				origin: [
					0,
					1.2,
					0
				],
				ground: [
					0,
					0,
					0
				]
			},
			events: ["blast"],
			actions: [
				"start",
				"stop",
				"fade"
			]
		}
	})]
});
//#endregion
//#region src/packs/electric/pack.js
const direct = (s, i, key) => s.note?.[key];
var pack_default$3 = definePack({
	key: "electric",
	label: "Electricity",
	search: { fresh: true },
	catalog: electricCatalog,
	kinds: [defineKind({
		kind: "electric",
		controls: {
			measure: "discharge",
			lead: [
				select("electricID", "Discharge", (s, ui) => Object.fromEntries(ui.records.filter((e) => e.kind === "electric").map((e) => [e.id, ui.names(e)[0]])), (s) => s.id),
				hint((s, ui) => ui.names(s)[1]),
				range("voltage"),
				range("width"),
				range("branches")
			]
		},
		score: { direct },
		search: {
			families: ["electric"],
			tags: "electricity thunder lightning current arc bolt discharge",
			taxonomy: {
				type: "lightning",
				role: "attack",
				archetype: "lightning-arc"
			}
		},
		interface: {
			anchors: {
				origin: [
					0,
					0,
					0
				],
				target: [
					0,
					.4,
					3
				],
				impact: [
					0,
					.4,
					3
				]
			},
			events: ["contact", "impact"],
			actions: ["start", "stop"]
		}
	})]
});
//#endregion
//#region src/packs/atelier/catalog.js
function atelierCatalog() {
	return [
		{
			id: 4813,
			cat: "atelier-arcana",
			kind: "atelier",
			variant: 0,
			short: "Golden Loom",
			name: "Six needles stitch a taut corset of golden threads that vibrate in standing-wave harmonics before cinching shut.",
			inspiration: "Atelier Arcana",
			element: "Light",
			scaleTag: "epic",
			colors: [
				"#2c1808",
				"#e69c24",
				"#fff7d6"
			],
			mods: [],
			size: 1,
			energy: 1,
			weaveSpan: 1,
			harmonicDrive: 1,
			duration: 3.6,
			loop: false,
			phases: [
				[0, "Needle Draw"],
				[.28, "Harmonic Tension"],
				[.74, "Seam Snap"],
				[.9, "Golden Dust"]
			],
			contacts: [{
				at: .32,
				type: "contact",
				power: .48,
				span: .24,
				x: 0,
				y: 1.25,
				point: [
					0,
					1.25,
					0
				]
			}, {
				at: .74,
				type: "cut",
				power: .95,
				span: .22,
				x: 0,
				y: 1.3,
				point: [
					0,
					1.3,
					0
				]
			}],
			keywords: "loom needle thread stitch seam tailor corset harmonic string gold bind atelier"
		},
		{
			id: 4814,
			cat: "atelier-arcana",
			kind: "atelier",
			variant: 1,
			short: "Chronoshatter Astrolabe",
			name: "Tri-axial armillary rings erupt prismatic time-shards, freeze them motionless in mid-air stasis, and rewind them into the core.",
			inspiration: "Atelier Arcana",
			element: "Arcane",
			scaleTag: "epic",
			colors: [
				"#0c1a3e",
				"#3da9fc",
				"#ffe7a3"
			],
			mods: [],
			size: 1,
			energy: 1,
			weaveSpan: 1,
			harmonicDrive: 1,
			duration: 4.6,
			loop: false,
			phases: [
				[0, "Clockwork Spin"],
				[.26, "Temporal Stasis"],
				[.7, "Reverse Rewind"],
				[.92, "Core Implosion"]
			],
			contacts: [{
				at: .26,
				type: "wave",
				power: .68,
				span: .36,
				x: 0,
				y: 1.42,
				point: [
					0,
					1.42,
					0
				]
			}, {
				at: .92,
				type: "blast",
				power: .92,
				span: .18,
				x: 0,
				y: 1.42,
				point: [
					0,
					1.42,
					0
				]
			}],
			keywords: "time clock astrolabe armillary freeze stasis rewind prism glass shard chronos dilation"
		},
		{
			id: 4815,
			cat: "atelier-arcana",
			kind: "atelier",
			variant: 2,
			short: "Mycelial Nocturne Bloom",
			name: "Branching bioluminescent hyphae creep across the soil, sprouting translucent chalices that exhale drifting medusa spores.",
			inspiration: "Atelier Arcana",
			element: "Nature",
			scaleTag: "medium",
			colors: [
				"#052226",
				"#1be3b2",
				"#ffe89c"
			],
			mods: [],
			size: 1,
			energy: 1,
			weaveSpan: 1,
			harmonicDrive: 1,
			duration: 6.4,
			loop: true,
			phases: [
				[0, "Hyphae Pulse"],
				[.25, "Chalice Breath"],
				[.5, "Spore Exhale"],
				[.75, "Canopy Drift"]
			],
			contacts: [],
			keywords: "mycelium mushroom spore bioluminescent root hyphae forest sanctuary heal jellyfish bloom"
		},
		{
			id: 4816,
			cat: "atelier-arcana",
			kind: "atelier",
			variant: 3,
			short: "Ferrofluid Crucible",
			name: "An obsidian liquid-metal sphere bristles with magnetic spikes over molten fissures before hurling slag and ricocheting forge sparks.",
			inspiration: "Atelier Arcana",
			element: "Fire",
			scaleTag: "epic",
			colors: [
				"#16080a",
				"#ff4719",
				"#ffe89e"
			],
			mods: [],
			size: 1,
			energy: 1,
			weaveSpan: 1,
			harmonicDrive: 1,
			duration: 3.8,
			loop: false,
			phases: [
				[0, "Dipole Charge"],
				[.28, "Magnetic Spikes"],
				[.56, "Slag Eruption"],
				[.82, "Anvil Ricochet"]
			],
			contacts: [{
				at: .56,
				type: "blast",
				power: 1,
				span: .3,
				x: 0,
				y: .2,
				point: [
					0,
					.2,
					0
				]
			}],
			keywords: "ferrofluid liquid metal magnetic obsidian magma forge anvil slag ricochet iron crucible"
		}
	];
}
//#endregion
//#region src/packs/atelier/pack.js
var pack_default$2 = definePack({
	key: "atelier",
	label: "Atelier Arcana",
	search: { fresh: true },
	catalog: atelierCatalog,
	kinds: [defineKind({
		kind: "atelier",
		params: {
			variant: {
				type: "integer",
				minimum: 0,
				maximum: 3,
				default: 0,
				description: "Signature Arcana study variant."
			},
			weaveSpan: {
				type: "number",
				minimum: .4,
				maximum: 2.2,
				default: 1,
				description: "Spatial radius multiplier across rings, roots, or cage."
			},
			harmonicDrive: {
				type: "number",
				minimum: .3,
				maximum: 2.5,
				default: 1,
				description: "Harmonic oscillation, pulse rate, or magnetic spike gain."
			},
			contacts: {
				type: "array",
				description: "Authored physical contact cues."
			}
		},
		controls: {
			measure: "field",
			lead: [select("atelierID", "Study", (s, ui) => Object.fromEntries(ui.records.filter((e) => e.kind === "atelier").map((e) => [e.id, ui.names(e)[0]])), (s) => s.id), hint((s, ui) => ui.names(s)[1])]
		},
		loopMarks: false,
		search: {
			families: ["spells", "elements"],
			tags: "atelier loom thread needle time astrolabe stasis mycelium spore bioluminescent ferrofluid magnetic forge",
			taxonomy: {
				type: "seal",
				role: "attack",
				archetype: "rune-seal"
			}
		},
		interface: {
			inputs: {
				weaveSpan: {
					type: "number",
					min: .4,
					max: 2.2,
					default: 1,
					bind: ["render.params.weaveSpan"]
				},
				harmonicDrive: {
					type: "number",
					min: .3,
					max: 2.5,
					default: 1,
					bind: ["render.params.harmonicDrive"]
				}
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
				],
				impact: [
					0,
					.1,
					0
				]
			},
			events: [
				"contact",
				"cut",
				"wave",
				"blast"
			],
			actions: [
				"start",
				"stop",
				"fade"
			]
		}
	})]
});
//#endregion
//#region src/packs/legends/pack.js
const spells = [
	[
		4817,
		"Fire Sweep",
		"Fire",
		"8d1630 ff641d fff1a6",
		"A curved sheet of flame sheds embers as it curls away from the ignition point.",
		[
			[0, "Ignition"],
			[.16, "Sweep"],
			[.49, "Breakaway"],
			[.74, "Cinders"]
		]
	],
	[
		4818,
		"Ice Ridge",
		"Ice",
		"145493 42cfff e4feff",
		"A running fracture drives successive faceted spires up through the floor.",
		[
			[0, "Crack"],
			[.14, "Rise"],
			[.47, "Crest"],
			[.62, "Shatter"]
		],
		.14
	],
	[
		4819,
		"Kitsunebi",
		"Arcane",
		"38218e 18aeff b4fffa",
		"Fox fire tails unfold in a fan before striking the same point.",
		[
			[0, "Kindle"],
			[.18, "Fan"],
			[.49, "Convergence"],
			[.68, "Sparks"]
		]
	],
	[
		4820,
		"Akai Ito",
		"Arcane",
		"550d38 f22a4d ffd2a8",
		"Scarlet threads wrap a suspended core, tighten and spring apart.",
		[
			[0, "Thread"],
			[.22, "Weave"],
			[.47, "Tension"],
			[.64, "Release"]
		]
	],
	[
		4821,
		"Tsukuyomi",
		"Arcane",
		"322475 9692ff fff3d8",
		"A slanting cut parts a textured moon and reveals its inner faces.",
		[
			[0, "Moonrise"],
			[.36, "Suspension"],
			[.56, "Cut"],
			[.68, "Separation"]
		]
	],
	[
		4822,
		"Ryūmon",
		"Water",
		"06444e 24c596 ffe391",
		"A horned river dragon turns through a climbing spiral, its tail tracing the dive.",
		[
			[0, "Breach"],
			[.2, "Spiral"],
			[.48, "Turn"],
			[.69, "Dive"]
		]
	],
	[
		4823,
		"Kintsugi Quake",
		"Earth",
		"48292d ef8d20 fff393",
		"Veins of gold split the ground and illuminate the broken edges of lifted slabs.",
		[
			[0, "Fracture"],
			[.18, "Uplift"],
			[.44, "Suspension"],
			[.63, "Fall"]
		],
		.18
	],
	[
		4824,
		"Hoshi Fall",
		"Arcane",
		"32195f a348ff fff0fe",
		"A falling star strikes the ground, lifting a broken rim of stone around the crater.",
		[
			[0, "Approach"],
			[.26, "Contact"],
			[.28, "Aftershock"]
		],
		.26
	],
	[
		4825,
		"Koi Ascension",
		"Water",
		"006977 ff6548 fff4de",
		"Two koi gather speed, leap in sequence and bank back into intersecting wakes.",
		[
			[0, "Ripples"],
			[.15, "Breach"],
			[.43, "Crest"],
			[.65, "Descent"]
		]
	]
];
function legendsCatalog() {
	return spells.map(([id, short, element, tones, name, phases, hit], variant) => ({
		id,
		kind: "legends",
		cat: "arcane-forms",
		short,
		name,
		duration: 3,
		variant,
		loop: false,
		colors: tones.split(" ").map((value) => "#" + value),
		element,
		energy: 1,
		size: 1,
		scaleTag: "epic",
		inspiration: "Arcane Forms",
		mods: [],
		keywords: "arcane legends spell " + element,
		phases,
		contacts: hit ? [{
			at: hit,
			type: "impact",
			point: [
				0,
				variant === 7 ? .07 : 0,
				0
			],
			x: 0,
			y: -.9,
			power: variant === 7 ? 1 : .6,
			span: .24
		}] : [],
		...variant === 7 ? {
			impactBlur: 1,
			holdMs: 135
		} : {}
	}));
}
var pack_default$1 = definePack({
	key: "legends",
	label: "Arcane Forms",
	search: { fresh: true },
	catalog: legendsCatalog,
	kinds: [defineKind({
		kind: "legends",
		controls: {
			measure: "spell",
			clip: [select("studyClipID", "Spell", (s, ui) => Object.fromEntries(ui.records.filter((e) => e.kind === s.kind).map((e) => [e.id, e.short])), (s) => s.id), hint((s) => s.name)]
		},
		search: {
			families: ["spells"],
			tags: "arcane legends magic cast",
			taxonomy: { role: "attack" }
		},
		interface: {
			anchors: {
				origin: [
					0,
					0,
					0
				],
				impact: [
					0,
					0,
					0
				]
			},
			events: ["impact"],
			actions: ["start", "stop"]
		}
	})]
});
//#endregion
//#region src/packs/grove/pack.js
const title = "Watercolor Grove";
const plants = [
	{
		short: "Watercolor Tree",
		scale: "epic",
		keywords: "tall crown trunk leaves canopy",
		name: "A tall painted tree leans into a gust, sheds a drift of leaves and springs back upright."
	},
	{
		short: "Watercolor Spreading Tree",
		scale: "epic",
		keywords: "wide crown boughs ancient canopy leaves",
		name: "Wide boughs dip under a gust, lift again in turn and let go of a long stream of leaves."
	},
	{
		short: "Watercolor Bush",
		scale: "medium",
		keywords: "shrub bush buds moss mound leaves",
		name: "A gust ripples over the mounds of a painted bush and lifts loose leaves off its crown."
	}
];
const slider = (label, minimum, maximum, def, description) => ({
	type: "number",
	minimum,
	maximum,
	default: def,
	"x-label": label,
	"x-range": "editor",
	description
});
const params = {
	leafGlow: slider("Leaf glow", 0, 1, .52, "Sunlit tips, light veils and drifting motes."),
	paperGrain: slider("Paper grain", 0, 1, .8, "Paper texture and dried paint at the leaf edges."),
	windRibbons: slider("Wind ribbons", 0, 1, 1, "Brush strokes that draw the wind around the crown."),
	swayLag: slider("Crown delay", 0, 2, 1, "How long the crown trails behind the trunk."),
	cutaway: slider("Cutaway", 0, 1, 0, "Opens the crown and saws the trunk to a stump, so a figure behind it stays visible."),
	naturalLight: slider("Natural light", 0, 1, 0, "Physical light: GGX leaves and bark, shadow and sky occlusion of the crown, light shafts and the ACES curve."),
	touchResponse: slider("Touch response", 0, 2, 1, "How far branches yield to the pointer or to a passing body.")
};
const keys = Object.keys(params);
function catalog() {
	return plants.map(({ short, name, scale, keywords }, variant) => ({
		id: species[variant].seed,
		cat: "watercolor-grove",
		kind: "grove",
		variant,
		short,
		name,
		inspiration: title,
		element: "Nature",
		scaleTag: scale,
		keywords,
		colors: [...species[variant].colors],
		size: 1,
		energy: 1,
		mods: [],
		loop: true,
		duration: 10,
		phases: [
			[0, "Calm"],
			[.14, "Gust"],
			[.41, "Release"],
			[.51, "Rebound"],
			[.85, "Settle"]
		]
	}));
}
//#endregion
//#region src/packs/index.js
const packs = [
	pack_default$32,
	pack_default$31,
	pack_default$30,
	pack_default$29,
	pack_default$28,
	pack_default$27,
	pack_default$26,
	pack_default$25,
	pack_default$24,
	pack_default$23,
	pack_default$22,
	pack_default$21,
	pack_default$20,
	pack_default$19,
	pack_default$18,
	pack_default$17,
	pack_default$16,
	pack_default$15,
	pack_default$14,
	pack_default$13,
	pack_default$12,
	pack_default$11,
	pack_default$10,
	pack_default$9,
	pack_default$8,
	pack_default$7,
	pack_default$6,
	pack_default$5,
	pack_default$4,
	pack_default$3,
	breaker,
	pack_default$2,
	pack_default$1,
	pack_default$34,
	pack_default$35,
	definePack({
		key: "grove",
		label: title,
		search: { fresh: true },
		catalog,
		kinds: [defineKind({
			kind: "grove",
			defaults: {
				walkBehind: 0,
				...Object.fromEntries(keys.map((k) => [k, params[k].default]))
			},
			params: {
				variant: {
					type: "integer",
					minimum: 0,
					maximum: plants.length - 1,
					default: 0,
					description: "Plant species."
				},
				walkBehind: {
					type: "integer",
					minimum: 0,
					maximum: 1,
					default: 0,
					description: "Preview of the cutaway: the swordsman walks behind the plant."
				},
				...params
			},
			controls: {
				measure: "field",
				keys,
				customVariation: () => true,
				dynamics: Object.fromEntries(keys.map((k) => [k, [
					params[k]["x-label"],
					params[k].minimum,
					params[k].maximum,
					.01,
					"",
					params[k].default,
					params[k].description
				]])),
				clip: [
					select("studyClipID", "Plant", (s, ui) => Object.fromEntries(ui.records.filter((e) => e.kind === s.kind).map((e) => [e.id, e.short])), (s) => s.id),
					hint((s) => s.name),
					select("walkBehind", "Walk-behind preview", ["Off", "On"]),
					...keys.map(range)
				]
			},
			search: {
				families: ["nature"],
				tags: "watercolor tree bush plant leaves wind foliage",
				classify: () => ({
					type: "environment",
					role: "ambient"
				})
			},
			interface: {
				anchors: { origin: [
					0,
					0,
					0
				] },
				events: [],
				actions: ["start", "stop"]
			}
		})]
	})
];
//#endregion
//#region src/kinds.js
register(...families$1, ...packs);
const registeredPacks = allPacks();
//#endregion
//#region src/engine/cache.js
function imageBytes(texture, source) {
	const { width = 1, height = 1, depth = 1 } = source ?? {};
	let bytes;
	try {
		bytes = TextureUtils.getByteLength(width, height, texture.format, texture.type) * depth;
	} catch {
		bytes = source?.data?.byteLength ?? 4 * width * height * depth;
	}
	if (!texture.generateMipmaps) return bytes;
	const bytesPerPixel = bytes / (width * height * depth);
	let w = width, h = height, d = depth;
	while (w > 1 || h > 1 || texture.isData3DTexture && d > 1) {
		w = Math.max(w >> 1, 1);
		h = Math.max(h >> 1, 1);
		if (texture.isData3DTexture) d = Math.max(d >> 1, 1);
		bytes += Math.ceil(bytesPerPixel * w * h * d);
	}
	return bytes;
}
function footprint(root) {
	const buffers = /* @__PURE__ */ new Set(), textures = /* @__PURE__ */ new Set(), materials = /* @__PURE__ */ new Set();
	let bytes = 0;
	function buffer(a) {
		if (!a?.buffer || buffers.has(a.buffer)) return;
		buffers.add(a.buffer);
		bytes += a.buffer.byteLength;
	}
	function texture(map) {
		if (!map?.isTexture || textures.has(map)) return;
		textures.add(map);
		const sources = Array.isArray(map.image) ? map.image : [map.image];
		for (const face of sources) {
			const source = face?.isTexture ? face.image : face;
			if (source?.data?.buffer) {
				if (buffers.has(source.data.buffer)) continue;
				buffers.add(source.data.buffer);
				bytes += Math.max(source.data.buffer.byteLength, imageBytes(map, source));
			} else bytes += imageBytes(map, source);
		}
	}
	root.traverse((o) => {
		if (o.geometry) {
			for (const a of Object.values(o.geometry.attributes)) buffer(a.array);
			for (const attributes of Object.values(o.geometry.morphAttributes ?? {})) for (const a of attributes) buffer(a.array);
			buffer(o.geometry.index?.array);
			buffer(o.instanceMatrix?.array);
			buffer(o.instanceColor?.array);
		}
		for (const m of o.material ? [].concat(o.material) : []) {
			if (materials.has(m)) continue;
			materials.add(m);
			for (const value of Object.values(m)) texture(value);
			for (const u of Object.values(m.uniforms || {})) if (Array.isArray(u?.value)) u.value.forEach(texture);
			else texture(u?.value);
			bytes += 8192;
		}
	});
	return bytes;
}
//#endregion
//#region src/engine/variation.js
function variation(s) {
	if (!Number.isInteger(s.seed) || s.seed === s.id) return null;
	const spec = kindOf(s.kind);
	if (spec.controls?.customVariation?.(s)) return null;
	const rng = jumpGenerator(s.seed, 6);
	const anchored = !!(s.contacts?.length || spec.contacts || spec.preview || s.bladePaths || s.surfaceResponse || s.cine || s.shieldMode || s.impactAt != null || spec.controls?.rigid);
	return {
		density: .62 + .79 * rng(),
		turbulence: .53 + 1.05 * rng(),
		thickness: .65 + .8 * rng(),
		scatter: .69 + .65 * rng(),
		depth: .62 + .8 * rng(),
		spin: (rng() - .5) * .84,
		width: .8 + .33 * rng(),
		height: .82 + .34 * rng(),
		anchored
	};
}
function varyLayer(node, r, profile) {
	if (!profile) return;
	const { density, turbulence, scatter, depth, spin, width, height, anchored } = profile;
	r.variationProfile = profile;
	r.density = Math.min(2, Math.max(.06, r.density * density));
	r.turbulence = Math.min(2, r.turbulence * turbulence);
	if (r.volume != null) r.volume = Math.min(2, r.volume * scatter);
	if (r.parallax != null) r.parallax = Math.min(2, r.parallax * depth);
	if (!anchored) {
		node.rotation.y = spin;
		node.scale.set(width, height, .5 + .5 * depth);
	}
}
//#endregion
//#region src/engine/clock.js
function poseRate(s) {
	const fps = !s.cadence || s.cadence === "auto" ? s.style === "toon" ? 15 : 0 : Number(s.cadence);
	return Number.isFinite(fps) ? fps : 0;
}
function sampleTime(s, t) {
	const fps = poseRate(s);
	return fps > 0 ? Math.floor(t * fps + 1e-7) / fps : t;
}
function effectTime(s, t, rate = s.rate) {
	const pose = sampleTime(s, t);
	const track = runtimeReady() && cameraOf(s).impactTrack?.(s, rate);
	if (!track?.hold) return pose;
	const d = s.duration || 1, at = track.at * d;
	if (pose < at - 1e-10 || pose >= d) return pose;
	const end = inSource(s, onRoll(s, track.at) + track.hold) * d;
	return at + Math.max(0, pose - end) * (d - at) / (d - end);
}
//#endregion
//#region src/engine/engine.js
function disposeAll(items) {
	let failure;
	for (const item of items) try {
		item.dispose?.();
	} catch (error) {
		failure ??= error;
	}
	if (failure) throw failure;
}
function windAt(state, t) {
	const clock = runtimeOf(state.kind).windClock;
	if (clock) t = clock(state, t);
	const pulse = state.gusts * (.46 * Math.sin(t * 1.65) + .39 * Math.sin(.71 * t + .4) + .15 * Math.sin(t * 4.3));
	const force = state.wind * (1 + pulse);
	const angle = (state.direction + state.gusts * 10 * Math.sin(t * 1.34)) * Math.PI / 180;
	return [force * Math.sin(angle), -force * Math.cos(angle)];
}
function createEmitter(config) {
	const group = new T.Group(), ticks = [];
	const natural = config.style === "natural", toon = isToon(config.style), detail = geometryStyle(config.style) === "cinematic";
	const retint = (hex) => {
		const col = new T.Color(hex);
		if (natural) col.lerp(new T.Color().setScalar(.24 * col.r + .64 * col.g + .12 * col.b), .19).multiplyScalar(.79);
		if (toon) col.offsetHSL(0, .15, .02);
		if (config.style === "stylized") col.offsetHSL(.015, .07, .035);
		return "#" + col.getHexString();
	};
	const cycle = config.duration || 6;
	const repeat = config.repeat ?? config.loop ?? true;
	const power = { value: 1 }, profile = variation(config);
	group.name = config.short;
	const add = (kind, mod = false, i = 0) => {
		const d = runtimeOf(kind);
		const build = d.render || (detail || natural || d.detailedWhen?.(config)) && d.detailed || d.basic || fallbackRuntime().basic;
		const node = new T.Group();
		node.name = kind;
		group.add(node);
		const r = {
			...config,
			look: config.style,
			style: geometryStyle(config.style),
			sourceKind: config.kind,
			kind,
			mod,
			seed: config.seed + 127 * i,
			colors: config.colors.map(retint),
			density: config.density * (mod ? .82 : 1) * (natural ? .72 : toon ? .76 : 1),
			turbulence: config.turbulence * (natural ? .64 : toon ? 1.26 : 1)
		};
		if (natural && !d.render && !d.detailed) r.style = "natural";
		varyLayer(node, r, profile);
		const upgrade = d.upgrade?.(r);
		ticks.push((upgrade || build)(node, r));
		if (upgrade && r.surfaceResponse) return;
		if (!mod && d.wetLens && [
			"Ice",
			"Water",
			"Arcane"
		].includes(r.element)) ticks.push(d.wetLens(node, r));
		for (const layer of sharedLayers()) {
			if (mod && layer.main) continue;
			const tick = layer.build(node, r);
			if (tick) ticks.push(tick);
		}
		if (!config.loop) node.traverse((o) => {
			const mat = o.material;
			if (!mat?.isShaderMaterial || mat.uniforms.uPlayEnvelope) return;
			if (!mod && d.render) return;
			applyPlayEnvelope(mat, power);
		});
		if (mod && config.main !== false) ticks[0].bindLayer?.(kind, node);
	};
	if (config.main !== false) add(config.kind);
	config.mods.forEach((m, i) => add(m, true, i + 1));
	installSoftParticles(group);
	let tempo = config.rate;
	function setTransform(scale, height, rate, girth = config.girth ?? 1, stretch = config.stretch ?? 1) {
		group.scale.set(girth, stretch, girth).multiplyScalar(scale * config.size);
		group.position.y = height;
		tempo = rate;
	}
	setTransform(config.scale, config.height, config.rate);
	function update(seconds, wind = windAt(config, seconds), timing = config) {
		const elapsed = Math.max(0, seconds * config.energy * tempo);
		const raw = repeat ? elapsed % cycle : Math.min(cycle, elapsed);
		group.visible = repeat || elapsed < cycle;
		const live = repeat && config.loop && !runtimeOf(config.kind).loopRestart ? elapsed : raw;
		const rigid = config.shieldMode === "still";
		const t = rigid ? cycle * .42 : effectTime(timing, live, tempo);
		const phase = raw / cycle;
		power.value = config.loop ? 1 : T.MathUtils.smoothstep(phase, 0, .038) * (1 - T.MathUtils.smoothstep(phase, .78, 1));
		for (let i = 0; i < ticks.length; i++) ticks[i](t, rigid ? 0 : wind[0], rigid ? 0 : wind[1]);
	}
	update(0);
	function dispose() {
		try {
			disposeAll(ticks);
		} finally {
			ticks.length = 0;
			disposeTree(group);
		}
	}
	return {
		group,
		update,
		setTransform,
		get duration() {
			return cycle / (config.energy * tempo);
		},
		repeat,
		dispose
	};
}
function lodForDistance(distance, previous = -1) {
	const thresholds = [
		14.2,
		15.95,
		17.8
	];
	if (previous < 0) return thresholds.filter((n) => distance >= n).length;
	let level = previous;
	while (level < 3 && distance > thresholds[level] + .36) level++;
	while (level > 0 && distance < thresholds[level - 1] - .36) level--;
	return level;
}
function createVFX(config) {
	const group = new T.Group();
	group.name = config.short;
	let level = -1, active, scale = config.scale, height = config.height, rate = config.rate, seconds = 0, wind, girth = config.girth ?? 1, stretch = config.stretch ?? 1;
	const cache = /* @__PURE__ */ new Map();
	let timing = config, disposed = false, duration, repeat;
	function setLOD(n) {
		if (disposed) return;
		n = Math.max(0, Math.min(3, Number(n) || 0)) | 0;
		if (n === level) return;
		const budget = [
			1,
			.72,
			.44,
			.22
		][n];
		const next = cache.get(n) || createEmitter({
			...config,
			lod: n,
			density: Math.max(.06, config.density * budget),
			quality: n >= 2 ? "eco" : config.quality,
			scale,
			height,
			rate
		});
		next.setTransform(scale, height, rate, girth, stretch);
		next.update(seconds, wind, timing);
		active?.group.removeFromParent();
		active = next;
		group.add(active.group);
		cache.delete(n);
		cache.set(n, next);
		if (cache.size > 2) {
			const oldest = cache.keys().next().value;
			cache.get(oldest).dispose();
			cache.delete(oldest);
		}
		level = n;
	}
	function update(s, w, clock = config) {
		if (disposed) return;
		seconds = sourceSeconds(config, s, rate);
		wind = w;
		timing = clock;
		active.update(seconds, w, timing);
	}
	function setTransform(nextScale, nextHeight, nextRate, nextGirth = girth, nextStretch = stretch) {
		if (disposed) return;
		scale = nextScale;
		height = nextHeight;
		rate = nextRate;
		girth = nextGirth;
		stretch = nextStretch;
		active.setTransform(scale, height, rate, girth, stretch);
	}
	function setDistance(d) {
		if (!disposed) setLOD(lodForDistance(d, level));
	}
	setLOD(config.lod);
	function estimateBytes() {
		let total = 0;
		for (const emitter of cache.values()) total += footprint(emitter.group);
		return total;
	}
	function dispose() {
		if (disposed) return;
		duration = active.duration;
		repeat = active.repeat;
		disposed = true;
		active = timing = wind = config = null;
		try {
			disposeAll(cache.values());
		} finally {
			cache.clear();
			group.removeFromParent();
		}
	}
	return {
		group,
		update,
		setTransform,
		setLOD,
		setDistance,
		estimateBytes,
		dispose,
		get lod() {
			return level;
		},
		get duration() {
			return disposed ? duration : active.duration;
		},
		get repeat() {
			return disposed ? repeat : active.repeat;
		}
	};
}
//#endregion
export { names as a, classicHash as c, clamp as i, windAt as n, score as o, registeredPacks as r, smooth as s, createVFX as t };
