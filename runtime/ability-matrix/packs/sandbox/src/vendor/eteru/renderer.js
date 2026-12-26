/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { c as defineRuntime, d as isKindLoaded, f as kindOf, i as controlsOf, l as ensureKinds, m as registerLoader, s as definePackRuntime, t as allKinds } from "./registry.js";
import { r as registeredPacks, t as createVFX } from "./engine.js";
import { o as planPaths } from "./ballistics.js";
import { n as reactions, t as reactionRanges } from "./reactionSettings.js";
//#region src/loaders.js
registerLoader("vault", ["vault"], () => import("./pack-vault.js"));
registerLoader("spirit", ["spirit"], () => import("./pack-spirit.js"));
registerLoader("biome", ["biome"], () => import("./pack-biome.js"));
registerLoader("frontier", ["frontier"], () => import("./pack-frontier.js"));
registerLoader("celestia", ["celestia"], () => import("./pack-celestia.js"));
registerLoader("mythos", ["mythos"], () => import("./pack-mythos.js"));
registerLoader("gesture", ["gesture"], () => import("./pack-gesture.js"));
registerLoader("grimoire", ["grimoire"], () => import("./pack-grimoire.js"));
registerLoader("curse", ["curse"], () => import("./pack-curse.js"));
registerLoader("pyre", ["pyre"], () => import("./pack-pyre.js"));
registerLoader("prism", ["prism"], () => import("./pack-prism.js"));
registerLoader("breath", ["breath"], () => import("./pack-breath.js"));
registerLoader("tempest", ["tempest"], () => import("./pack-tempest.js"));
registerLoader("psyche", ["psyche"], () => import("./pack-psyche.js"));
registerLoader("umbra", ["umbra"], () => import("./pack-umbra.js"));
registerLoader("ritual", ["ritual"], () => import("./pack-ritual.js"));
registerLoader("duel", ["duel"], () => import("./pack-duel.js"));
registerLoader("babylon", ["babylon"], () => import("./pack-babylon.js"));
registerLoader("bastion", ["bastion"], () => import("./pack-bastion.js"));
registerLoader("tide", ["tide"], () => import("./pack-tide.js"));
registerLoader("judgment", ["judgment"], () => import("./pack-judgment.js"));
registerLoader("bolide", ["bolide"], () => import("./pack-bolide.js"));
registerLoader("siege", ["siege"], () => import("./pack-siege.js"));
registerLoader("conflux", ["conflux"], () => import("./pack-conflux.js"));
registerLoader("fracture", ["fracture"], () => import("./pack-fracture.js"));
registerLoader("aureole", ["aureole"], () => import("./pack-aureole.js"));
registerLoader("kiln", ["kiln"], () => import("./pack-kiln.js"));
registerLoader("electric", ["electric"], () => import("./pack-electric.js"));
registerLoader("atelier", ["atelier"], () => import("./pack-atelier.js"));
registerLoader("legends", ["legends"], () => import("./pack-legends.js"));
registerLoader("atlas", ["atlas"], () => import("./pack-atlas.js"));
registerLoader("ultimates", ["ultimates"], () => import("./pack-ultimates.js"));
registerLoader("grove", ["grove"], () => import("./pack-grove.js"));
const currentLoader = () => import("./pack-current.js");
registerLoader("current", ["current"], currentLoader);
registerLoader("breaker", ["breaker"], currentLoader);
registerLoader("classic", [
	"dust",
	"splash",
	"ripple",
	"steps",
	"shards",
	"leaves",
	"sparks",
	"motes",
	"quake",
	"trail",
	"wind",
	"wave",
	"waterfall",
	"mist",
	"burst",
	"rain",
	"snow",
	"smoke",
	"vortex",
	"bolt",
	"beam",
	"rainbow",
	"aurora",
	"meteor",
	"projectile",
	"eclipse",
	"stars",
	"crack",
	"fireflies",
	"web",
	"fountain",
	"flame",
	"flag",
	"crystals",
	"slash",
	"aura",
	"runes",
	"orb",
	"vines",
	"implosion",
	"nova",
	"shield",
	"laser",
	"wall",
	"heal",
	"portal"
], () => import("./runtime.js"));
registerLoader("volley", ["volley"], async () => {
	const [{ volley }, { volleyCamera }, { drawVolley }, { volleyPick }] = await Promise.all([
		import("./volley.js"),
		import("./camera.js"),
		import("./combat.js"),
		import("./pick.js")
	]);
	return definePackRuntime({
		key: "volley",
		kinds: [defineRuntime({
			kind: "volley",
			render: volley,
			flat: drawVolley,
			pick: volleyPick,
			camera: volleyCamera
		})]
	});
});
registerLoader("plumes", ["plumes"], async () => {
	const [{ plumes }, { drawNature }] = await Promise.all([import("./plumes.js"), import("./nature.js")]);
	return definePackRuntime({
		key: "plumes",
		kinds: [defineRuntime({
			kind: "plumes",
			render: plumes,
			look: { light: 2 },
			flat: drawNature,
			camera: {
				rig: "smoke",
				calm: true,
				slope: 1
			}
		})]
	});
});
registerLoader("cataclysm", ["cataclysm"], async () => {
	const { cataclysm } = await import("./cataclysm.js");
	return definePackRuntime({
		key: "cataclysm",
		kinds: [defineRuntime({
			kind: "cataclysm",
			render: cataclysm,
			look: { light: 19 },
			camera: {
				rig: "blast",
				shot: "rise"
			}
		})]
	});
});
registerLoader("elemental", ["elemental"], async () => {
	const { elemental } = await import("./elemental.js");
	return definePackRuntime({
		key: "elemental",
		kinds: [defineRuntime({
			kind: "elemental",
			render: elemental,
			camera: { rig: "elemental" },
			loopRestart: true
		})]
	});
});
registerLoader("blade", ["blade"], async () => {
	const [{ blade }, { drawBlade }] = await Promise.all([import("./blade.js"), import("./combat.js")]);
	return definePackRuntime({
		key: "blade",
		kinds: [defineRuntime({
			kind: "blade",
			render: blade,
			flat: drawBlade,
			camera: {
				rig: "edge",
				shot: "track"
			}
		})]
	});
});
registerLoader("tracks", ["tracks"], async () => {
	const [{ tracks }, { drawNature }] = await Promise.all([import("./tracks.js").then((n) => n.n), import("./nature.js")]);
	return definePackRuntime({
		key: "tracks",
		kinds: [defineRuntime({
			kind: "tracks",
			render: tracks,
			look: {
				close: true,
				light: 2.5
			},
			flat: drawNature,
			camera: {
				rig: "trail",
				calm: true
			},
			loopRestart: true
		})]
	});
});
registerLoader("rift", ["rift"], async () => {
	const [{ rift }, { riftFlat }] = await Promise.all([import("./rift.js"), import("./portal.js")]);
	return definePackRuntime({
		key: "rift",
		kinds: [defineRuntime({
			kind: "rift",
			render: rift,
			look: { light: 13 },
			flat: riftFlat,
			camera: { rig: "portal" }
		})]
	});
});
registerLoader("empower", ["empower"], async () => {
	const { empower } = await import("./empower.js");
	return definePackRuntime({
		key: "empower",
		kinds: [defineRuntime({
			kind: "empower",
			render: empower,
			camera: { rig: "aura" }
		})]
	});
});
//#endregion
//#region src/catalog/custom.js
function customEffects(builtins) {
	return [];
}
//#endregion
//#region src/catalog/legacyOverrides.js
const map = {};
const set = (ids, patch) => {
	for (const id of [].concat(ids)) map[id] = {
		...map[id],
		...patch
	};
};
set([405, 420], {
	keepMods: true,
	classicFlame: true
});
set([
	443,
	549,
	717,
	731,
	953,
	959
], { classicMeteor: true });
for (const [id, trackVariant] of Object.entries({
	8: 22,
	15: 5,
	21: 2,
	22: 3,
	23: 16,
	24: 150,
	25: 12,
	26: 18,
	439: 0,
	445: 50,
	470: 22
})) set(Number(id), { trackVariant });
set([
	76,
	168,
	607
], { waterVortex: true });
set([
	801,
	803,
	804,
	805,
	807,
	820,
	822,
	833,
	839,
	850
], { aureoleWard: true });
set([
	378,
	392,
	484,
	686
], { reboundPath: true });
set([
	361,
	380,
	401,
	403,
	511,
	530,
	554,
	582,
	601,
	774
], { earlyContact: true });
set(601, { contactType: "splash" });
set([
	361,
	380,
	401,
	774
], { contactType: "blast" });
set([380, 554], { heavyContact: true });
set([
	254,
	255,
	261,
	296
], { slashTrail: true });
set([
	258,
	259,
	260
], { slowSlash: true });
set([356, 391], { projectileTrail: true });
set([
	663,
	952,
	1e3
], { longNova: true });
set([
	120,
	584,
	643
], { shardDrift: true });
set([
	44,
	162,
	340,
	606
], { highSplash: true });
set([
	375,
	376,
	377
], { gunshotBurst: true });
set(418, { chainBurst: true });
set([
	67,
	116,
	581
], { sandstorm: true });
set([
	37,
	209,
	230,
	289,
	299,
	311,
	314,
	316,
	339,
	344,
	394,
	523,
	973
], { strikeSparks: true });
set(958, {
	boltCycles: 12,
	boltContacts: 3
});
set([
	329,
	501,
	502,
	517,
	533,
	853
], { boltCycles: 2 });
set(990, { fastOrb: true });
set([
	409,
	701,
	711,
	869,
	870,
	982
], { pulsingBeam: true });
set(868, { runeGrow: true });
set([
	30,
	145,
	264,
	295,
	548
], { gustSnap: true });
set([
	29,
	31,
	312,
	521,
	851
], { dashTrail: true });
set([
	954,
	955,
	956
], { epicPeriod: true });
set([329, 533], { quietBolt: true });
set([
	502,
	503,
	517
], { horizontalBolt: true });
set([
	526,
	700,
	958
], { strongBolt: true });
set(608, {
	strikeAt: .31,
	strikeType: "splash"
});
set(729, {
	strikeAt: .31,
	strikeType: "impact",
	highStrike: true
});
set([515, 543], {
	strikeAt: .48,
	strikeType: "blast"
});
set(685, {
	strikeAt: .32,
	strikeType: "cut"
});
set(409, {
	strikeAt: .25,
	strikeType: "blast"
});
set(899, { quietSlash: true });
set([
	252,
	258,
	263,
	278,
	951,
	964
], { heavySlash: true });
set([
	253,
	259,
	290
], { verticalSlash: true });
set([256, 267], { crossSlash: true });
set(964, { flurrySlash: true });
set(443, { ringMeteor: true });
set([652, 953], { tripleMeteor: true });
set(953, { heavyTripleMeteor: true });
set([
	411,
	463,
	549,
	717,
	959
], { heavyMeteor: true });
set([
	386,
	667,
	677,
	705
], { quietNova: true });
set([
	663,
	952,
	980,
	1e3
], { heavyNova: true });
set([
	333,
	349,
	437,
	580,
	675,
	978
], { implosionImpact: true });
set([
	38,
	41,
	259,
	556,
	587
], { heavyQuake: true });
set([
	196,
	246,
	756
], { quietCrack: true });
set([
	100,
	658,
	960
], { heavyCrack: true });
set([
	39,
	159,
	161,
	181,
	185,
	191,
	192,
	414,
	691,
	725,
	745
], { calmWave: true });
set([
	475,
	476,
	560,
	596,
	603,
	957,
	963
], { epicWave: true });
set(163, { wavePower: .19 });
set(165, { wavePower: .56 });
set([
	301,
	302,
	303,
	309,
	310,
	323
], { slashSplash: true });
set(302, { heavySlashSplash: true });
set([
	44,
	154,
	162,
	340,
	384,
	430,
	606
], { splashImpact: true });
set([162, 606], { heavySplash: true });
set(606, { blastSplash: true });
set(154, { lightSplash: true });
set([
	350,
	516,
	541,
	546,
	780,
	966
], { rippleWave: true });
set(966, { heavyRipple: true });
set([
	195,
	342,
	413,
	956
], { fountainBlast: true });
set(956, { heavyFountain: true });
set(179, { waterfallSplash: true });
set([
	305,
	330,
	337,
	488,
	629,
	646,
	696,
	707,
	730,
	736,
	743,
	755,
	826,
	875,
	879,
	950,
	983,
	996
], { quietBurst: true });
set([
	49,
	217,
	221,
	377,
	381,
	382,
	402,
	416,
	418,
	506,
	617,
	653,
	797,
	854,
	884,
	968
], { heavyBurst: true });
set(49, { quakeBurst: true });
set(377, { megaBurst: true });
set([
	299,
	311,
	314,
	316,
	339,
	344,
	523
], { steelSparks: true });
set([
	27,
	34,
	47
], { landingDust: true });
set(34, { sideDust: true });
set([
	101,
	149,
	194
], { streamLanes: 3 });
set(134, {
	streamLanes: 7,
	speedLines: true
});
set(145, { streamLanes: 1 });
set([
	115,
	194,
	548
], { lowAirflow: true });
set([
	168,
	559,
	607
], { basinVortex: true });
set(419, { wingStyle: "phoenix" });
set(433, { wingStyle: "fire" });
set(537, { wingStyle: "electric" });
set(710, { wingStyle: "angel" });
set(942, { wingStyle: "boots" });
set([
	434,
	490,
	709
], { coronetSigil: true });
set(709, { haloCoronet: true });
set([353, 374], { crossbowBolt: true });
set([
	356,
	374,
	391,
	771
], { heavyShaft: true });
set(390, { slenderShaft: true });
set(354, { daggerBlade: true });
set([463, 464], { skyfallStyle: "ice" });
set(463, { glacialSpike: true });
set([82, 662], {
	skyfallStyle: "star",
	meteorSpread: true
});
set([372, 555], { skyfallStyle: "rock" });
set(372, { siegeArc: true });
set([
	410,
	555,
	652
], { meteorSpread: true });
set(411, { giantMeteor: true });
set(410, { wideSlant: true });
set(652, { wavyFall: true });
set(373, { reverseSlant: true });
set(205, { candleFlame: true });
set([
	233,
	405,
	420
], { flameJet: true });
set(201, { torchFlame: true });
set([139, 202], { narrowSmoke: true });
set([
	1,
	2,
	3,
	7,
	12,
	17,
	27,
	34,
	36,
	47,
	50
], { groundDust: true });
set([
	217,
	319,
	343,
	397,
	567,
	571
], { physicalBurst: true });
set(208, { flameHeight: 2.4 });
set([204, 222], { flameHeight: 5.38 });
set([
	207,
	208,
	222
], { wideFlame: true });
set(435, { twinFlame: true });
set([424, 784], { darkFlame: true });
set([
	66,
	91,
	509
], { highSmoke: true });
set([123, 140], { risingMist: true });
set([
	125,
	126,
	232,
	460
], { horizontalSmoke: true });
set([
	214,
	215,
	250
], { fallingDust: true });
set([214, 215], { elevatedDust: true });
set([
	70,
	157,
	181,
	182,
	183,
	384,
	413,
	414,
	415,
	428,
	430,
	431,
	448,
	883,
	956,
	963
], { moltenFluid: true });
set([
	5,
	6,
	19,
	44,
	45,
	51,
	52,
	53,
	54,
	55,
	56,
	57,
	58,
	59,
	60,
	61,
	62,
	129,
	151,
	152,
	154,
	155,
	156,
	159,
	160,
	161,
	162,
	163,
	164,
	165,
	167,
	169,
	171,
	172,
	173,
	174,
	175,
	176,
	177,
	178,
	179,
	190,
	195,
	198,
	199,
	200,
	340,
	459,
	465,
	475,
	476,
	486,
	492,
	500,
	518,
	541,
	603,
	604,
	606,
	609,
	872,
	929,
	957
], { clearWater: true });
set([60, 61], { hailFall: true });
set([428, 492], { pelletRain: true });
set([
	173,
	174,
	206,
	902
], { dripFall: true });
set(57, { lightSnow: true });
set(51, { drizzleRain: true });
set([
	58,
	59,
	500,
	957
], { blizzardMist: true });
set([368, 595], { needleRain: true });
set(55, { lensRain: true });
set([
	175,
	186,
	187,
	189,
	190,
	640
], { cascadeWidth: .24 });
set([152, 176], { cascadeWidth: .83 });
set([45, 486], { cascadeWidth: 1.21 });
set(179, { cascadeWidth: 2.4 });
set([
	45,
	175,
	186,
	187,
	189,
	190,
	640
], { shortCascade: true });
set([
	151,
	152,
	155,
	157
], { mountainFalls: true });
set([
	171,
	172,
	720,
	872
], { gardenFountain: true });
set([
	172,
	346,
	583
], { lowFountain: true });
set(200, { reverseGravityFountain: true });
set(4, { claySplash: true });
set([
	4,
	14,
	301,
	302,
	303,
	309,
	310,
	323,
	647
], { viscousSplash: true });
set([
	4,
	6,
	14,
	19,
	167,
	178
], { lowSplash: true });
set([
	39,
	159,
	161,
	181,
	185,
	191,
	192
], { riverWave: true });
set(414, { magmaRiver: true });
set(163, { waveHeight: 1.21 });
set([
	5,
	160,
	164,
	174,
	518,
	541,
	627
], { rippleRebound: true });
set([412, 446], { fireVortex: true });
set([
	68,
	75,
	76,
	121,
	168,
	529,
	559,
	607,
	809,
	842,
	874
], { plainVortex: true });
set([
	68,
	559,
	842
], { dustVortex: true });
set([574, 881], { petalVortex: true });
set(446, { dragonVortex: true });
set(529, { stormVortex: true });
set(54, { raindropRipples: true });
set([
	20,
	43,
	180,
	182,
	184,
	398,
	611,
	633
], { bubbleSplash: true });
set([103, 104], { windLeaves: true });
set(112, { butterflies: true });
set([
	13,
	99,
	130,
	239,
	449,
	547
], { risingSparks: true });
set([
	5,
	35,
	54,
	174,
	180,
	181,
	188,
	193,
	465,
	618,
	627
], { surfaceRipple: true });
set(510, { ringedBolt: true });
set(526, { smoothBolt: true });
set([
	73,
	504,
	550,
	764
], { horizontalArc: true });
set([
	359,
	505,
	524,
	528,
	530,
	532,
	538,
	543,
	688,
	808,
	965
], { aroundBolt: true });
set([
	510,
	700,
	958
], { forkBolt: true });
set([
	283,
	329,
	907
], { bodyBolt: true });
set([
	800,
	857,
	858
], { horizontalGate: true });
set([
	685,
	763,
	864,
	892
], { slitGate: true });
set([
	763,
	793,
	800,
	864
], { voidGate: true });
set(685, { tiltedGate: true });
set(891, { mirrorGate: true });
set([793, 891], { noRimGate: true });
set([
	860,
	865,
	867
], { pulseGate: true });
set(866, { flickerGate: true });
set([
	765,
	795,
	965
], { darkOrb: true });
set([605, 649], { fluidOrb: true });
set([489, 557], { stoneOrb: true });
set([
	505,
	515,
	543,
	688
], { fireOrb: true });
set([
	505,
	543,
	688
], { noOrbFilaments: true });
set([
	515,
	698,
	941,
	990
], { orbitMoons: true });
set([243, 724], { smallOrb: true });
set(965, { blackHoleOrb: true });
set(623, { heartOrb: true });
set(682, { eyeOrb: true });
set(795, { collapsingOrb: true });
set(489, { growingOrb: true });
set(243, { flickerOrb: true });
set([
	77,
	78,
	92,
	106,
	716,
	748,
	981
], { ambientBeam: true });
set([
	695,
	835,
	984,
	985,
	986
], { slenderBeam: true });
set(657, { prismLaser: true });
set([716, 954], { beamColumns: 5 });
set(504, {
	beamColumns: 2,
	twinBeam: true
});
set([
	406,
	654,
	719
], { wideLaser: true });
set(632, { lowLaserEnd: true });
set(764, { voidLaser: true });
set(543, { twinOrbBodies: true });
set(409, { groundStrike: true });
set(621, { sealLobes: 5 });
set([
	371,
	372,
	373,
	378,
	380,
	410,
	411,
	554,
	555,
	582
], { rockyCore: true });
set([410, 411], { hotStone: true });
set(960, { slitGate: true });
set([753, 769], { horizontalGate: true });
set([659, 955], { darkOrb: true });
set([
	605,
	649,
	765
], { wideOrb: true });
set(84, { eclipseCore: true });
set([
	85,
	505,
	649,
	682,
	688,
	724,
	898,
	955
], { swirlArms: 4 });
set([
	95,
	515,
	557,
	605,
	623,
	659,
	698,
	941,
	965
], { swirlArms: 5 });
set([
	515,
	698,
	941
], { orbitStars: true });
set([
	335,
	802,
	805,
	807,
	810,
	813,
	814,
	815,
	816,
	820,
	822,
	830,
	843,
	845,
	850,
	945
], { hexShield: true });
set([
	718,
	804,
	805,
	831,
	843
], { discShield: true });
set([
	801,
	803,
	839,
	850
], { domeShield: true });
set(831, { shieldCopies: 3 });
set([
	667,
	668,
	669,
	848
], { clockIcon: true });
set(844, { dismissShield: true });
set([
	984,
	985,
	986
], { lootBeam: true });
set(78, { sunbeamRays: 7 });
set([
	77,
	92,
	748
], { sunbeamRays: 4 });
set(92, { reverseRayTilt: true });
set([
	716,
	758,
	954
], { multiBeam: true });
set([
	242,
	284,
	334,
	442,
	656,
	684,
	692,
	694,
	714,
	728,
	749,
	760,
	761,
	786,
	890,
	911,
	913,
	923,
	931,
	940,
	944,
	972,
	973
], { uprightSigil: true });
set([
	760,
	761,
	911
], { sigilEmblem: "skull" });
set([714, 940], { sigilEmblem: "cross" });
set([
	913,
	931,
	972
], { sigilEmblem: "mark" });
set([923, 944], { sigilEmblem: "shield" });
set(656, { wideInnerSeal: true });
set([
	914,
	922,
	929,
	930
], { descendingSigil: true });
set(251, { softSlashPressure: true });
set([
	100,
	278,
	658,
	960
], { verticalCrack: true });
set([466, 551], { twinCrack: true });
set([
	283,
	502,
	503,
	504,
	517,
	524,
	538,
	543,
	550
], { horizontalLightning: true });
set([
	518,
	541,
	542
], { groundLightning: true });
set([
	504,
	510,
	528,
	958
], { quadLightning: true });
set(528, { evenLightningSpread: true });
set(294, { clawSlash: true });
set([
	254,
	255,
	261,
	264,
	296,
	299
], { jabSlash: true });
set([
	257,
	291,
	389
], { ringSlash: true });
set(255, { tripleJab: true });
set(951, { noSlashTrack: true });
set([
	252,
	268,
	278,
	951
], { wideSlash: true });
set([
	262,
	426,
	481,
	512,
	565,
	602
], { whipSlash: true });
set(265, { loopSlash: true });
set(268, { crescentSlash: true });
set(234, { noSlashPressure: true });
set([
	291,
	354,
	443,
	549,
	717,
	731,
	953,
	959
], { swordProjectile: true });
set([
	351,
	352,
	353,
	354,
	356,
	357,
	358,
	359,
	360,
	361,
	362,
	363,
	364,
	365,
	366,
	367,
	370,
	374,
	390,
	391,
	771
], { arrowProjectile: true });
set([
	82,
	364,
	368,
	410,
	443,
	492,
	555,
	662,
	953
], { showerProjectiles: true });
set(652, { projectileCount: 10 });
set([
	404,
	452,
	635,
	990
], { projectileCount: 4 });
set([
	549,
	717,
	731,
	959
], { largeSword: true });
set([
	372,
	373,
	411,
	464
], { largeBoulder: true });
set([549, 717], { hammerWeapon: true });
set([
	403,
	511,
	635
], { slimCore: true });
set([
	371,
	372,
	751
], { darkCore: true });
set([
	403,
	451,
	511,
	635,
	651
], { elongatedCore: true });
set(731, { steepMeteor: true });
set([368, 492], { flatProjectile: true });
set([280, 281], { weaponTrail: true });
set(970, { telegraphTrail: true });
set([
	426,
	481,
	602,
	616,
	678,
	695,
	754,
	835,
	886,
	887
], { archedTrail: true });
set([
	29,
	31,
	32,
	35,
	43,
	166,
	432,
	455,
	493,
	697,
	769,
	993
], { groundedTrail: true });
set([
	616,
	670,
	678,
	754,
	987
], { reverseTrail: true });
set([
	568,
	569,
	594,
	600,
	753
], { rootVines: true });
set(478, { blossomGrowth: true });
set(457, { prisonGrowth: true });
set([589, 750], { spireGrowth: true });
set([407, 438], { moltenWall: true });
set([
	683,
	824,
	834,
	896
], { energyWall: true });
set([
	231,
	552,
	553,
	566,
	585,
	597,
	772
], { hardenedGrowth: true });
set([
	568,
	594,
	600,
	644,
	753,
	779,
	798
], { sparseLeaves: true });
set(80, { doubleRainbow: true });
set(212, { tornFlag: true });
set([
	427,
	482,
	624,
	687,
	715,
	770
], { chainLinks: true });
set(193, { causticWeb: true });
set(664, { starMapWeb: true });
set([
	388,
	508,
	687,
	843
], { netTrap: true });
const legacyOverrides = map;
//#endregion
//#region src/catalog/legacyWorld.js
const worldCategories = [
	{
		category: "Footsteps & movement",
		rows: `dust sand 23 - 0 Earth 1.7543859649122808 Dusty Footsteps|Boots kick up dust on dry ground.
dust sand 35 motes 0 Earth 1.7543859649122808 Running on Sand|Sand sprays behind each stride.
dust earth 57 smoke 0 Earth 1.7543859649122808 Sudden Stop|A thick dust cloud rises as a runner skids to a halt.
splash earth 34 - 0 Earth 1.4084507042253522 Muddy Footsteps|Mud spatters around each footfall.
ripple water 32 - 0 Water 1.639344262295082 Puddle Steps|Small ripples spread from a walking foot.
splash cyan 46 ripple 0 Water 1.4084507042253522 Puddle Sprint|A tall splash follows a running step.
dust white 32 snow 0 Ice 1.7543859649122808 Powder Snow|A boot lifts a soft cloud of snow.
steps ice 44 - 1 Ice 2.7777777777777777 Deep Snow|Each step compresses the snow and scatters clumps.
shards ice 25 crack 0 Ice 1.5625 Ice Scratches|A sliding stop leaves scratches and ice chips.
leaves leaf 33 motes 0 Nature 2 Grass Pollen|Grass parts and releases pollen.
leaves amber 46 - 0 Nature 2 Dry Leaves|Running feet send fallen leaves spinning.
dust ash 34 sparks 0 Fire 1.7543859649122808 Volcanic Ash|Footsteps stir up fine ash.
sparks lava 25 smoke 0 Fire 0.92 Glowing Coals|Hot embers spark underfoot.
splash blood 34 - 0 Blood 1.4084507042253522 Blood Puddle|Footsteps splash through a pool of blood.
steps acid 34 - 1 Poison 2.7777777777777777 Acid Foam|Acid bubbles around a boot sole.
shards stone 35 - 0 Earth 1.5625 Loose Gravel|Small stones bounce away from each step.
dust stone 32 motes 0 Earth 1.7543859649122808 Dusty Ruins|Fine dust rises from an ancient stone floor.
shards bone 34 smoke 0 Earth 1.5625 Catacomb Bones|Bone fragments scatter underfoot.
splash white 35 ripple 0 Water 1.4084507042253522 Shallow Surf|Sea foam splashes around wading feet.
motes cyan 43 ripple 1 Water 5 Underwater Steps|Air bubbles rise from a submerged stride.
steps white 32 - 1 Ice 2.7777777777777777 Snow Tracks|Fresh prints in snow give off faint wisps of vapor.
steps ocean 34 - 1 Water 2.7777777777777777 Wet Footprints|Damp boots leave marks on stone.
steps blood 35 - 1 Blood 2.7777777777777777 Bloody Footprints|Crimson tracks fade after a few steps.
steps fire 46 - 1 Fire 2.7777777777777777 Demon Stride|Glowing footprints scorch the ground.
steps ice 43 - 1 Ice 2.7777777777777777 Frost Tracks|A thin layer of frost forms underfoot.
steps leaf 45 - 1 Nature 2.7777777777777777 Druid Tracks|Grass and tiny flowers spring up behind each step.
dust sand 46 ripple 0 Earth 1.7543859649122808 Soft Landing|A low jump raises a small ring of dust.
quake stone 78 crack,smoke 0 Earth 3.66 Heavy Landing|A hard impact cracks the ground and sends out a shock wave.
trail earth 47 smoke 0 Air 0.72 Dust Dodge|A rolling dodge leaves a trail of dust.
wind wind 58 motes 0 Air 0.84 Air Dash|A sudden dash pushes air into a cone.
trail shadow 58 smoke 0 Shadow 0.72 Shadow Dash|A blurred streak of dark smoke follows the dash.
trail amber 56 sparks 1 Metal 4 Knee Slide|A sliding trail of dust and sparks.
shards earth 32 motes 1 Earth 1.5625 Rock Climb|Sand and pebbles fall from a handhold.
dust bone 35 shards 0 Earth 1.7543859649122808 Wall Jump|A push off the wall dislodges a puff of plaster.
trail water 58 ripple 1 Water 4 Water Run|A sprint across water leaves foam and ripples.
dust earth 67 smoke 1 Earth 1.7543859649122808 Hoofbeats|Galloping hooves raise dense clouds of dust.
sparks amber 38 - 1 Metal 0.7751937984496123 Horseshoe Sparks|Iron shoes strike sparks on cobblestones.
quake stone 76 smoke,shards 0 Earth 3.66 Giant Footfall|A heavy step sends stones and dust bouncing.
wave sand 64 smoke 1 Earth 3.6110260386089577 Serpent Trail|A slithering body pushes sand into a ridge.
wind sand 67 leaves,smoke 0 Air 2 Wingbeat|A circular gust scatters leaves and dust at takeoff.
quake earth 89 leaves,smoke 0 Earth 3.66 Dragon Landing|A blast of dust tears clumps of grass from the ground.
ripple wind 57 motes 0 Air 1.639344262295082 Double Jump|A ring of condensation marks the second leap.
trail cyan 44 motes 1 Water 4 Swimmer’s Wake|Arm strokes leave bubbles and foam.
splash water 67 ripple 0 Water 1.7857142857142856 Diving Splash|A dive sends a column of water skyward.
waterfall water 46 motes 0 Water 2.4 Water on Armor|Streams of water drain from emerging armor.
leaves leaf 54 shards 0 Nature 2 Dense Brush|A passage through shrubs shakes loose leaves and twigs.
dust wood 46 shards 0 Earth 1.7543859649122808 Rooftop Landing|Dust and splinters jump from wooden roof boards.
mist soul 42 motes 1 Shadow 5 Ghost Walk|Low mist swirls without leaving footprints.
burst lava 46 sparks,flame 0 Fire 2.86 Lava Golem Step|Tiny bursts of magma erupt underfoot.
dust earth 57 shards 1 Earth 1.7543859649122808 Downhill Roll|Soil and loose debris tumble down a slope.`
	},
	{
		category: "Weather",
		rows: `rain wind 42 - 1 Water 5 Drizzle|A light curtain of fine rain.
rain water 78 ripple 1 Water 5 Downpour|Dense rain splashes against the ground.
rain metal 89 smoke 1 Water 5 Driving Rain|Gusts drive sheets of rain at an angle.
rain cyan 66 ripple 1 Water 5 Raindrop Ripples|Small rings overlap on a water surface.
rain white 42 motes 1 Water 5 Rain on the Lens|Drops run down the camera lens.
rain water 33 motes 1 Water 5 Rain on Steel|Rainwater streams over armor and rock.
snow white 62 - 1 Ice 5 Light Snow|Individual snowflakes drift slowly downward.
snow ice 98 smoke 1 Ice 5 Blizzard|Dense, windblown snow obscures the distance.
snow white 89 smoke,motes 1 Ice 5 Drifting Snow|Snow sweeps sideways into low drifts.
rain ice 56 shards 1 Ice 5 Small Hail|Tiny ice pellets bounce on impact.
rain white 79 shards,ripple 1 Ice 5 Hailstorm|Large chunks of ice pelt the ground.
rain wind 66 snow 1 Ice 5 Sleet|Wet snow mixes with falling rain.
mist white 72 - 1 Water 5 Morning Mist|Dense fog hangs close to the ground.
mist jade 63 motes 1 Nature 5 Marsh Mist|A green glow seeps through low fog.
mist blood 74 smoke 1 Blood 5 Demon Fog|A bank of crimson mist heralds an invasion.
smoke ash 72 motes 1 Air 4.464285714285714 Forge Smog|Thick smoke gathers above an industrial district.
dust sand 88 smoke 1 Earth 4.464285714285714 Sandstorm|A wall of windblown sand advances.
vortex sand 57 smoke 1 Earth 6 Dust Devils|Small columns of sand spin across the ground.
snow ash 63 sparks 1 Fire 5 Ashfall|Volcanic ash drifts from above.
rain fire 77 sparks 1 Fire 5 Shower of Sparks|Glowing embers fall like rain.
rain blood 76 ripple 1 Blood 5 Blood Rain|Red droplets collect in dark puddles.
rain acid 76 smoke,ripple 1 Poison 5 Acid Rain|Raindrops smoke on contact with the ground.
bolt storm 63 smoke 1 Lightning 2.0779220779220777 Distant Lightning|Flashes illuminate faraway clouds.
bolt bolt 98 sparks 0 Lightning 1.0389610389610389 Lightning Strike|A powerful bolt reaches the horizon.
vortex wind 77 shards,leaves 1 Air 6 Tornado|A rotating funnel carries debris aloft.
vortex ocean 86 rain,ripple 1 Water 6 Waterspout|A spinning column of spray rises over the sea.
beam light 73 motes 1 Light 5 Golden Hour|Warm shafts of sunlight break through clouds.
beam gold 54 leaves,motes 1 Light 5 Canopy Light|Sunbeams filter through the treetops.
rainbow rainbow 72 - 1 Light 5 After the Rain|A rainbow appears as rain clears.
rainbow pink 84 stars,motes 1 Light 5 Elven Rainbow|A magical double rainbow spans the sky.
aurora soul 83 stars 1 Cosmos 5 Northern Lights|Luminous curtains ripple across the night sky.
meteor amber 89 sparks 1 Cosmos 2.07685993881445 Meteor Shower|Falling stars streak across the darkness.
projectile ice 77 stars,smoke 0 Cosmos 2.5485429327848395 Passing Comet|A bright comet trails a long tail.
eclipse fire 74 flame 1 Cosmos 5 Solar Eclipse|A fiery corona surrounds a dark disc.
eclipse red 63 smoke 1 Cosmos 5 Blood Moon|A red halo lights the surrounding clouds.
wind sand 42 - 1 Air 5 Heat Shimmer|Hot air distorts the view above the desert.|fieryFilm=1
aurora sand 63 smoke 1 Air 5 Desert Mirage|A wavering image hangs over the horizon.
motes ice 64 stars 1 Ice 5 Diamond Dust|Fine ice crystals glint in the air.
mist violet 86 bolt,motes 1 Arcane 5 Arcane Storm|Violet storm clouds carry drifting mana.
stars pink 67 rain 1 Light 4 Fairy Dust|Tiny luminous stars rain down.
smoke storm 88 rain 1 Air 4.464285714285714 Storm Clouds|Dark clouds race across the sky.
beam white 86 smoke 0 Light 2.4 Parting Skies|A gap opens between banks of cloud.
wave ice 87 snow 0 Ice 3.6110260386089577 Cold Front|A wave of frost sweeps across the sky.
leaves void 63 motes 1 Shadow 5 Black Petals|Withered petals fall through the shadows.
eclipse white 62 stars 1 Cosmos 5 Lunar Halo|Soft light forms a ring around the moon.
mist ash 72 smoke,sparks 1 Air 5 Fog of War|Smoke drifts from distant battlefield fires.
mist wind 53 motes 1 Water 5 Steam After Rain|Sunlight draws vapor from wet ground.
mist venom 64 motes,sparks 1 Poison 5 Toxic Spores|A cloud of spores hangs above the jungle.
sparks bolt 64 motes 1 Lightning 4 Charged Air|Tiny sparks rise before a storm.
crack cosmos 99 bolt,shards,beam 0 Cosmos 3.66 Sky Fracture|A vast crack splits the sky.`
	},
	{
		category: "Wind & pollen",
		rows: `wind wind 65 - 1 Air 5 Wind Ribbons|Air currents trace flowing ribbons.
wind white 79 motes 0 Air 2 Canyon Gust|A sudden gust rushes through a ravine.
leaves amber 66 - 1 Nature 5 Autumn Vortex|Fallen leaves dance in a gust.
leaves pink 53 motes 1 Nature 5 Cherry Blossoms|Pink petals drift on a breeze.
motes white 63 - 1 Nature 5 Dandelion Seeds|Downy seeds float over a meadow.
motes light 42 beam 1 Air 5 Dust in a Sunbeam|Dust motes dance in light from a window.
motes leaf 53 leaves 1 Nature 5 Forest Pollen|Pollen floats through a sunlit woodland.
motes gold 43 - 1 Air 5 Library Dust|Golden dust hangs between old bookshelves.
fireflies soul 53 motes 1 Nature 5 Cave Spores|Luminous spores float in a cavern.
fireflies gold 64 - 1 Nature 5 Fireflies|Tiny lights blink over a stream at night.
fireflies ash 36 - 1 Nature 5 Gnat Swarm|A cloud of insects hovers over a marsh.
fireflies pink 64 leaves 1 Nature 5 Meadow Butterflies|Butterflies cross an open clearing.
smoke ash 57 - 1 Air 4.464285714285714 Chimney Smoke|Smoke curls in the wind above a chimney.
wind wood 57 leaves,motes 1 Nature 5 Tumbleweeds|Dry plants roll across the desert.
wind ice 75 snow 1 Air 5 Snow Ribbons|Narrow streams of snow skim frozen ground.
dust sand 63 motes 1 Earth 4.464285714285714 Shifting Dunes|Sand spills over the crest of a dune.
leaves white 43 - 1 Air 5 Griffin Feathers|Loose feathers float near a nest.
leaves ash 45 sparks 1 Fire 5 Burnt Paper|Charred scraps drift away from a fire.
smoke ash 64 sparks 1 Fire 4.464285714285714 Forge Soot|A cloud of soot rises over a forge.
shards violet 42 motes 1 Arcane 5.2631578947368425 Crystal Dust|Tiny crystal fragments float in a mana mine.
vortex wind 67 motes 1 Air 6 Tower Vortex|A wind current curls around a high tower.
wind earth 58 smoke 0 Air 2 Gate Gust|A closing gate forces air outward.
mist white 57 motes 1 Water 5 Thermal Updraft|Hot air rises above a geyser.
wind soul 53 smoke 0 Ice 2 Tomb Chill|A cold draft escapes an opened tomb.
smoke white 13 - 0 Air 4.464285714285714 Frosty Breath|An exhalation turns to mist in the cold.
smoke wind 35 sparks 0 Water 4.464285714285714 Steaming Nostrils|Twin puffs of vapor escape a creature’s nostrils.
wind amber 42 motes 1 Fire 5 Lava Haze|Heat ripples distort the air above lava.
dust stone 67 smoke 0 Earth 1.7543859649122808 Mine Dust|Dust swirls through a mine after a blast.
snow white 47 - 1 Ice 5 Snow in the Tavern|A gust pulls flakes through an open window.
sparks cyan 44 motes 1 Arcane 4 Aether Sparks|Blue sparks drift in a sacred grove.
leaves ash 54 smoke,sparks 1 Fire 5 Infernal Ash|Dark flecks of ash hover around a portal.
smoke stone 45 sparks 1 Fire 4.464285714285714 Campfire Smoke|A breeze bends smoke above a fire.
wind bone 58 leaves 0 Air 2 Loose Parchment|A gust sweeps parchment off a table.
wind white 89 - 1 Air 5 Speed Lines|Fast streaks frame the view in flight.
dust white 54 - 0 Air 1.7543859649122808 Flour Cloud|Fine flour hangs in the air inside a mill.
shards wood 35 motes 1 Nature 1.5625 Sawmill Dust|Sawdust swirls around a cutting blade.
leaves gold 43 stars 1 Metal 5 Gold Flakes|Thin flecks of gold float over a hoard.
motes cosmos 74 stars,smoke 1 Cosmos 5 Nebula Dust|A sparkling haze drifts among floating islands.
smoke violet 32 motes 1 Air 4.464285714285714 Incense Smoke|A thin thread of smoke coils upward.
mist white 22 - 1 Water 5 Cauldron Steam|Steam rises from a pot of hot soup.
smoke acid 34 sparks 1 Poison 4.464285714285714 Alchemy Fumes|Vapor leaks from a cracked flask.
web white 54 - 1 Nature 5 Trembling Web|A cobweb quivers in a draft.
leaves amber 45 motes 1 Nature 5 Maple Seeds|Winged seeds spin as they descend.
leaves jade 48 shards 0 Nature 2 Pine Needles|A strong gust shakes needles loose.
wind wind 39 - 0 Air 0.84 Arrow Wake|Air curls in the wake of a passing arrow.
wind stone 42 motes 1 Air 5 Dungeon Draft|A faint current draws dust along a passage.
leaves ash 53 motes 1 Fire 5 Ash Flakes|Pale ash drifts from a burned forest.
wind ocean 65 smoke 1 Water 5 Sea Breeze|A cool wind carries salty mist.
wind metal 66 motes 1 Air 5 Wind in the Mane|Air tugs at loose hair and cloth edges.
motes white 51 - 1 Air 5 Still Air|Pollen hangs motionless in a pocket of calm.`
	},
	{
		category: "Water & fluids",
		rows: `waterfall water 88 ripple 1 Water 5 Great Waterfall|A broad curtain of water plunges downward.
waterfall cyan 44 ripple 1 Water 5 Narrow Falls|A thin stream falls over mossy rock.
mist wind 64 motes 1 Water 5 Waterfall Mist|Fine spray gathers at the base of a waterfall.
splash white 67 ripple,smoke 1 Water 1.4084507042253522 Churning Foam|White water boils beneath a falling stream.
waterfall water 77 motes 1 Water 5 Rock Cascade|Water breaks over protruding rocks.
waterfall ocean 64 motes,stars 1 Water 5 Underwater Falls|A submerged cascade descends into deep water.
waterfall lava 77 sparks,smoke 1 Fire 5 Lava Falls|Molten rock pours into a crater.
waterfall violet 66 stars,motes 1 Arcane 5 Mana Falls|Luminous mana cascades through an elven city.
wave water 68 ripple 1 Water 3.6110260386089577 Mountain Stream|A swift current carries white foam.
ripple white 45 motes 1 Water 1.639344262295082 Foam Around Rocks|A current churns against exposed stones.
wave ocean 72 leaves 1 Water 3.6110260386089577 Lazy River|Soft reflections drift with floating leaves.
splash water 89 smoke,ripple 1 Water 1.7857142857142856 Cliff Spray|Waves throw plumes of water against a cliff.
wave cyan 65 ripple 1 Water 3.6110260386089577 Breaking Surf|A wave breaks and recedes across sand.
ripple white 53 smoke 1 Water 1.639344262295082 Sea Foam|White bubbles settle along the shore.
wave ocean 99 rain,ripple 1 Water 3.6110260386089577 Storm at Sea|Rough waves shed spray from their crests.
trail white 77 ripple 1 Water 4 Ship Wake|A foamy trail fans out behind a ship.
splash water 46 ripple 0 Water 1.4084507042253522 Oar Splashes|Oar strokes throw droplets from the surface.
vortex ocean 99 - 1 Water 6 Maelstrom|A powerful whirlpool draws water inward.|whirlpoolRig=1,sink=1
fountain cyan 88 smoke 1 Water 5 Boiling Geyser|A jet of scalding water shoots skyward.
mist cyan 63 ripple 1 Water 5 Hot Springs|Thick steam rises over turquoise water.
fountain water 65 ripple 1 Water 5 Town Fountain|Arched jets splash into a basin.
fountain wind 42 motes 1 Water 5 Cracked Fountain|Thin streams leak from cracks in stone.
rain cyan 21 - 1 Water 5 Stalactite Drip|Water drops fall from a cave ceiling.
ripple water 31 rain 1 Water 1.639344262295082 Rhythmic Ripples|Steady drops send rings across a puddle.
waterfall wind 47 rain 1 Water 5 Gutter Runoff|Rainwater pours from a roof gutter.
waterfall cyan 55 motes,ripple 1 Water 5 Water Wheel|Water runs off a turning mill wheel.
splash ocean 34 ripple 0 Water 1.4084507042253522 Well Splash|An object hits the water in a well.
splash cyan 26 motes 0 Water 1.4084507042253522 Leaping Fish|A small splash follows a fish breaking the surface.
waterfall water 99 ripple,smoke,shards 0 Water 2.4 Surfacing Beast|Water cascades from a rising sea creature.
motes jade 34 ripple 1 Nature 5 Swamp Gas|Gas bubbles burst at the surface of a marsh.
wave lava 63 crack,smoke 1 Fire 3.6110260386089577 Lava Flow|A dark crust forms over slow molten rock.
splash lava 46 flame,sparks 1 Fire 1.4084507042253522 Boiling Lava|Bubbles burst in a molten pool.
splash fire 57 sparks 1 Metal 1.4084507042253522 Molten Metal|Liquid metal splashes in a foundry.
splash violet 45 motes,smoke 1 Arcane 1.4084507042253522 Witch’s Brew|A potion bubbles inside a cauldron.
wave venom 64 smoke,motes 1 Poison 3.6110260386089577 Poisoned River|Toxic foam and green fumes follow the current.
waterfall acid 33 smoke 1 Poison 5 Acid Trickles|Thin streams of acid run down a dungeon wall.
waterfall amber 33 motes 1 Water 5 Beer from a Barrel|A foamy stream fills a tankard.
ripple void 43 - 0 Water 1.639344262295082 Oil Spill|A dark slick spreads from a broken barrel.
waterfall ash 32 - 1 Earth 5 Dripping Tar|Thick tar runs down a defensive wall.
waterfall ice 32 snow 1 Water 5 Melting Icicles|Meltwater trickles from hanging ice.
wave blood 43 motes 1 Blood 3.6110260386089577 Altar Blood|Blood flows from a sacrificial altar.
wave metal 55 stars 1 Metal 3.6110260386089577 Liquid Silver|A stream of reflective silver metal.
web cyan 63 motes 1 Water 5 Water Caustics|A moving net of light plays across the shallows.
wind ocean 74 motes 1 Water 5 Underwater Currents|Suspended silt traces the flow of water.
fountain wind 77 smoke 0 Water 2.4 Steam Vent|A burst of steam escapes an underwater vent.
crack ice 74 snow,stars 0 Ice 3.66 Freezing Lake|A branching sheet of ice spreads over a lake.
crack white 67 shards 0 Ice 3.66 Splitting Ice|A drifting ice floe cracks apart.
wave water 99 beam,ripple 0 Water 3.6110260386089577 Parting Waters|A shock wave forces water to either side.
rain ocean 57 ripple 1 Water 5 Elemental Shield|Water streams down a sea elemental’s shield.|shieldMode=still
fountain cyan 63 motes 1 Water 5 Reverse Gravity|Water rises against gravity.`
	},
	{
		category: "Environment",
		rows: `flame fire 34 - 1 Fire 5 Wall Torch|A small flame sheds occasional sparks.
smoke ash 22 - 0 Fire 4.464285714285714 Extinguished Torch|A wisp of smoke rises from a spent torch.
flame amber 55 - 1 Fire 5 Campfire|Flames send sparks above glowing embers.|hearthFuel=bed
flame fire 88 - 1 Fire 5 Signal Fire|A tall pyre burns as a beacon.|hearthFuel=bed
flame light 12 - 1 Fire 5 Candle Flame|A tiny flame flickers in a draft.|hearthCandle=1
rain bone 11 - 1 Fire 5 Dripping Wax|Drops of melted wax fall from a candelabrum.
flame amber 44 - 1 Fire 5 Hearth Fire|Flames dance in a tavern fireplace.|hearthFuel=wide
flame lava 57 - 1 Fire 5 Forge Embers|Bellows fan a bed of hot coals.|hearthFuel=bed
sparks fire 48 - 0 Metal 0.7751937984496123 Hammer Sparks|A hammer strike scatters sparks over an anvil.
smoke white 56 motes 0 Water 4.464285714285714 Quenching a Blade|Hot steel releases a cloud of steam.
flag red 66 motes 1 Air 5 Castle Flag|A flag snaps in strong wind.
flag blood 57 sparks 1 Air 5 War Banner|Loose threads and sparks fall from a torn banner.
flag white 76 smoke 1 Air 5 Billowing Sail|Wind fills a sail amid fine sea spray.
dust amber 33 shards 1 Metal 1.7543859649122808 Rusty Cages|Flakes of rust fall from swaying cages.
dust bone 55 smoke 0 Earth 1.7543859649122808 Falling Plaster|A tremor shakes plaster from the ceiling.
quake stone 77 shards,smoke 0 Earth 3.66 Collapsing Column|A stone column breaks into dust and rubble.
burst wood 57 shards,smoke 0 Nature 2.86 Battered Door|A forced door bursts into splinters.
shards wood 88 smoke,crack 0 Nature 1.5625 Bridge Collapse|A wooden bridge falls apart.
shards rainbow 67 stars 0 Light 1.5625 Shattered Stained Glass|Colored shards catch the light.
shards earth 46 smoke 0 Earth 1.5625 Broken Jug|Clay fragments scatter through dust.
burst fire 77 shards,smoke,sparks 0 Fire 2.86 Powder Keg|A barrel of gunpowder explodes.
flame lava 76 - 1 Fire 5 Burning Thatch|Thick black smoke rises from a roof fire.|hearthFuel=wide
smoke wood 33 sparks 1 Fire 4.464285714285714 Smoldering Beam|A burned timber sheds sparks.
motes soul 44 stars 1 Nature 5 Glowing Mushrooms|Bioluminescent caps pulse and release spores.
crystals cyan 54 stars 1 Earth 5.555555555555555 Cave Crystals|A faint shimmer travels across luminous crystals.
burst violet 57 shards,motes 0 Arcane 2.86 Mana Crystal Fracture|A cracked crystal releases a cloud of energy.
mist acid 44 motes 1 Nature 5 Nectar Cloud|A predatory plant releases an enticing mist.
dust bone 45 leaves 0 Arcane 1.7543859649122808 Crumbling Book|Old pages disintegrate into scraps and dust.
smoke shadow 66 motes 0 Shadow 4.464285714285714 Sarcophagus Vapor|Stale dust and dark mist escape an ancient coffin.
sparks amber 46 - 1 Metal 0.7751937984496123 Grinding Gears|Friction throws sparks from old machinery.
crystals metal 57 smoke 0 Metal 5.555555555555555 Spike Trap|Dust bursts from holes as spikes emerge.
smoke venom 57 motes 1 Poison 4.464285714285714 Gas Trap|A wall vent releases a jet of green gas.
flame fire 68 - 1 Fire 5 Flame Trap|A stone nozzle spits a stream of fire.
slash metal 67 sparks 1 Metal 1.37251520110005 Pendulum Blade|A swinging blade stirs the air and strikes sparks.
leaves wood 77 shards,smoke 0 Nature 2 Felled Tree|Sawdust and leaves scatter as a tree falls.
leaves leaf 54 - 0 Nature 2 Dislodged Leaves|An impact shakes leaves from a tree.
dust earth 24 leaves,motes 0 Nature 1.7543859649122808 Herb Gathering|A plucked plant releases soil and pollen.
shards stone 46 sparks 0 Earth 1.5625 Ore Mining|A pickaxe scatters sparks and rock chips.
sparks gold 33 stars 1 Light 4 Treasure Glint|Light flashes over a pile of gold coins.
shards metal 57 sparks 0 Metal 1.5625 Broken Chain|Snapped links spray sparks and metal fragments.
aura stone 65 shards,runes 1 Earth 5 Orbiting Boulders|Rock and dust circle a runic obelisk.
runes violet 66 beam 0 Arcane 2.4 Monolith Awakening|Ancient inscriptions flare to life.
orb amber 23 motes 0 Light 2.4390243902439024 Fading Lantern|A streetlight flickers out at night.
fireflies soul 45 smoke 1 Shadow 5 Will-o’-the-Wisps|Ghostly lights flicker over the marsh.
web fire 57 flame 0 Fire 2.4 Burning Web|Fire races along strands of silk.
crack ice 42 snow 0 Ice 3.66 Window Frost|Frost spreads across a windowpane.
vines jade 65 leaves 0 Nature 5.555555555555555 Ivy on Ruins|Vines rapidly climb ancient stonework.
ripple gold 74 motes 0 Air 1.639344262295082 Midnight Chime|A wave spreads outward as the clock strikes twelve.
ripple amber 63 smoke 0 Air 1.639344262295082 Bell Tremor|Vibrations shake loose a veil of dust.
dust stone 65 shards 0 Earth 1.7543859649122808 Secret Passage|Dust and pebbles fall from an opening wall.`
	}
];
//#endregion
//#region src/catalog/legacyCombat.js
const combatCategories = [
	{
		category: "Melee combat",
		rows: `slash white 45 - 0 Metal 1.493236356152047 Sword Slash|A light blade swing leaves a white arc.
slash metal 76 motes 0 Metal 1.3322047848131298 Heavy Slash|A two-handed sword cuts a broad horizontal trail.
slash wind 67 ripple 0 Air 1.3380152974995871 Overhead Slash|A downward strike releases a wave on impact.
trail metal 39 - 0 Metal 1.6434653594948032 Rapier Thrust|A quick thrust compresses air into a narrow cone.
trail white 59 sparks 0 Metal 1.569906120255291 Flurry of Thrusts|Several rapid thrusts leave parallel trails.
slash metal 58 sparks 0 Metal 1.3953160027676494 Crossed Daggers|Two slashes form an X.
slash wind 77 ripple 0 Air 1.5903267757097366 Spinning Slash|A turning strike draws a complete ring.
slash stone 76 smoke 0 Metal 1.74 Axe Swing|A heavy axe leaves a dense wake.
quake earth 87 shards,ripple 0 Earth 3.66 Hammer Slam|A ground strike sends a ring of rubble outward.
slash mint 67 motes 0 Metal 1.74 Scythe Crescent|A long sweep traces a curved blade of energy.
trail wind 67 ripple 0 Metal 1.3676085292612334 Spear Thrust|A twisting current follows the spearhead.
slash gold 49 stars 0 Metal 1.5780389147950338 Whip Crack|A tiny flash marks the tip of a snapping whip.
slash metal 55 motes 0 Metal 1.5456270328195751 Flail Strike|A swinging chain leaves a spiral trail.
wind white 36 ripple 0 Air 0.84 Monk’s Fist|A punch compresses air around the knuckles.
slash wind 57 - 0 Air 1.6280973771531717 Spinning Kick|A turning kick draws a crescent through the air.
slash white 59 stars 0 Metal 1.6616451678926616 Katana Draw|A delayed flash follows a quick draw.
slash metal 69 motes 0 Metal 1.5571693917587255 Invisible Cuts|A series of fine lines flashes in midair.
slash cyan 78 - 0 Air 1.4025308616264374 Flying Crescent|A curved blade of air travels outward.
slash fire 67 flame,sparks 0 Fire 1.368061235520181 Flaming Slash|A fiery blade trail sheds embers.
slash ice 66 shards,snow 0 Ice 1.4817260334576168 Frozen Slash|A frosty arc scatters crystal fragments.
slash bolt 68 bolt 0 Lightning 1.3530834313824471 Lightning Slash|Electric arcs follow the blade.
slash venom 65 smoke,motes 0 Poison 1.6629944105870162 Poisoned Slash|Green venom drips from a smoky trail.
slash blood 67 motes 0 Blood 1.4785755847178734 Crimson Slash|A dark red arc trails droplets of blood.
slash gold 66 stars,motes 0 Light 1.5436265930957962 Holy Slash|A golden arc releases luminous dust.
slash shadow 66 smoke 0 Shadow 1.455357795175987 Shadow Slash|Black smoke follows a violet sweep.
slash arcane 67 runes,stars 0 Arcane 1.4690902995968826 Arcane Slash|Runes and geometric flashes trace the swing.
slash wind 67 motes 0 Air 1.4524665439187812 Wind Slash|A blade distorts the air along its path.
slash cosmos 78 crack 0 Cosmos 1.494317984094232 Dimensional Slash|A cut leaves a fracture in space.
slash acid 66 smoke 0 Poison 1.3697446823370047 Acid Slash|A corrosive trail sheds vapor.
trail jade 32 motes 1 Poison 4 Envenomed Blade|A fresh coating glints and drips from a weapon.
trail fire 46 flame 1 Fire 4 Ignited Sword|Fire runs from the hilt to the tip.
crystals ice 33 snow 1 Ice 5.555555555555555 Weapon Frost|Ice crystals grow along the edge.
bolt cyan 46 sparks 1 Lightning 2.0779220779220777 Charged Blade|Short arcs jump along the weapon.
runes gold 45 stars 1 Light 5 Weapon Blessing|Runes flash across the blade.
mist shadow 34 runes 1 Shadow 5 Cursed Weapon|A dark haze coils around the hilt.
implosion blue 44 motes 0 Arcane 2.13 Attack Charge|Energy gathers at a weapon’s tip.
stars light 36 ripple 0 Light 0.92 Fully Charged|A sharp glint signals a ready attack.
stars metal 26 - 0 Metal 0.92 Weapon Draw|A metal edge flashes as it leaves the sheath.
sparks amber 57 smoke 1 Metal 0.7751937984496123 Dragging Blade|A heavy blade scrapes the ground in a shower of sparks.
quake metal 67 ripple,shards 0 Metal 3.66 Planted Sword|A sword strikes the ground and throws debris outward.
projectile metal 57 ripple 0 Metal 2.752404688841634 Thrown Blade|A weapon spins through the air.
implosion cyan 55 sparks 0 Arcane 2.13 Summoned Weapon|A blade takes shape from sparks.
motes arcane 46 stars 0 Arcane 2.4 Dissolving Weapon|A summoned weapon breaks into glowing dust.
slash bone 68 shards 0 Nature 1.6624303771971973 Beast Claws|Parallel trails follow a claw swipe.
wind earth 88 smoke 0 Air 0.84 Tail Sweep|A heavy tail strike sends out a blast of air.
trail metal 78 smoke 0 Metal 1.475088090219615 Shield Charge|A rushing shield pushes air into a cone.
slash light 49 stars 0 Light 1.4067491121561397 Counterattack|A sharp trail follows a quick dodge.
burst cyan 46 sparks 0 Arcane 2.86 Projectile Cut|A blade splits a projectile into two streaks of energy.
sparks light 48 shards 0 Metal 0.7751937984496123 Piercing Thrust|A focused burst of sparks marks a puncture.
stars red 67 beam 0 Metal 0.92 Finishing Cut|A dramatic glint runs along the blade.`
	},
	{
		category: "Hits & impacts",
		rows: `splash blood 35 - 0 Blood 1.4084507042253522 Blade Wound|A shallow cut releases a small spray of blood.
splash blood 58 smoke 0 Blood 1.4084507042253522 Critical Slash|A deep cut produces a dense spray and mist.
splash red 47 motes 0 Blood 1.4084507042253522 Wall Spatter|Droplets leave marks on nearby surfaces.
dust bone 46 shards 0 Shadow 1.7543859649122808 Bone Dust|A skeleton sheds pale dust and fragments.
burst soul 45 sparks,motes 0 Shadow 2.86 Ghost Ectoplasm|An impact distorts spectral matter and releases sparks.
shards stone 57 smoke 0 Earth 1.5625 Golem Chips|Stone fragments and dust fly from a hit.
shards ice 46 snow 0 Ice 1.5625 Ice Elemental Hit|An impact scatters frozen crystals.
burst fire 57 sparks 0 Fire 2.86 Fire Elemental Hit|An impact releases glowing embers.
splash mint 45 motes 0 Poison 1.4084507042253522 Slime Splash|Gelatinous droplets burst outward.
splash acid 46 motes 0 Poison 1.4084507042253522 Insect Ichor|Green and yellow droplets spatter on impact.
sparks fire 58 - 0 Metal 0.7751937984496123 Plate Armor Hit|A hard strike throws hot sparks.
trail metal 49 sparks 0 Metal 0.72 Ricochet|A glancing blow rebounds from armor.
shards wood 47 - 0 Nature 1.5625 Shield Splinters|Wood chips fly from a struck shield.
sparks metal 23 - 0 Metal 0.7751937984496123 Chain Mail Sparks|A muted shower of sparks flickers on mail.
dust wood 35 leaves 0 Nature 1.7543859649122808 Torn Leather|Scraps and dust scatter from light armor.
sparks gold 59 stars 0 Metal 0.7751937984496123 Weapon Block|Crossed sparks mark a blocked blow.
nova light 68 sparks 0 Light 2.13 Perfect Parry|A bright ring sends out waves of sparks.
burst white 68 shards,ripple 0 Metal 2.86 Guard Break|A glassy fracture releases a wave of force.
burst wood 67 shards,sparks 0 Nature 2.86 Shattered Shield|Wood and metal fragments burst outward.
stars amber 59 sparks 0 Light 0.92 Critical Hit|A starburst and a brief flash mark a powerful hit.
wave stone 56 smoke 0 Earth 3.6110260386089577 Blunt Impact|A heavy blow sends out a blunt shock wave.
burst light 47 ripple 0 Light 2.86 Stunning Blow|A bright flash ripples through the air.
splash blood 48 - 0 Blood 1.4084507042253522 Through Strike|A piercing hit produces a spray on the far side.
trail earth 57 smoke 0 Earth 2.0943951023931953 Knockback|A sliding target leaves a trail of dust.
crack stone 67 smoke,shards 0 Earth 3.66 Wall Crater|An impact cracks a wall and raises dust.
quake earth 68 shards 0 Earth 3.66 Ground Throw|A ring of force sends small stones bouncing.
burst fire 48 flame,smoke 0 Fire 2.86 Fire Impact|A flash of flame leaves a puff of smoke.
shards ice 48 smoke 0 Ice 1.5625 Ice Impact|Icicles burst apart and leave a brief layer of frost.
bolt bolt 48 sparks 0 Lightning 0.5194805194805194 Electric Shock|Current leaps across the target.
burst venom 46 smoke 0 Poison 2.86 Toxic Bubble|A bubble of poisonous gas bursts.
smoke acid 45 motes 0 Poison 4.464285714285714 Acid on Armor|Corrosive liquid bubbles and smokes on armor.
burst gold 58 stars 0 Light 2.86 Radiant Impact|A golden flash burns away the shadows.
implosion shadow 57 smoke 0 Shadow 2.13 Dark Impact|Black smoke collapses inward.
runes arcane 47 ripple 0 Arcane 2.4 Arcane Impact|A ring of runes appears at the point of contact.
shield blue 56 ripple 0 Arcane 2.4390243902439024 Barrier Impact|Ripples spread across a magical dome.
stars pink 48 sparks 0 Light 0.92 Weak Point Hit|A contrasting flash marks a vulnerable spot.
burst stone 32 - 0 Earth 2.86 Immunity|A dull gray flash signals an ineffective strike.
shards metal 56 crack 0 Metal 1.5625 Armor Fracture|Pieces of metal break away.
sparks amber 79 ripple 0 Metal 0.7751937984496123 Weapon Clash|Two heavy strikes produce sustained sparks and a gust.
splash water 78 smoke 0 Water 1.7857142857142856 Foam Column|A blow to water raises a tall plume of foam.
dust white 57 snow 0 Ice 1.7543859649122808 Snow Burst|An impact lifts a cloud of powder.
fountain sand 57 motes 0 Earth 2.4 Sand Burst|An impact sends grains of sand upward.
burst leaf 57 leaves 0 Nature 2.86 Leaf Burst|Leaves and plant fragments scatter on impact.
sparks amber 68 - 0 Metal 0.7751937984496123 Metal Wall Hit|Long sparks bounce from a metal surface.
burst rainbow 57 stars,shards 0 Arcane 2.86 Crystal Shatter|Prismatic glints shine through colored dust.
fountain blood 48 - 0 Blood 2.4 Blood Jet|A sudden stream of blood erupts at the cut.
shards metal 67 sparks 0 Metal 1.5625 Split Weapon|A broken weapon scatters metal fragments.
burst arcane 57 sparks 0 Arcane 2.86 Projectile Deflection|A sword deflects a magical shot and splits its energy.
implosion cyan 46 ripple 0 Arcane 2.13 Impact Absorption|The target draws the energy of the blow inward.
ripple wind 49 - 0 Air 1.639344262295082 Space Tremor|A heavy hit briefly warps space around the impact.`
	},
	{
		category: "Ranged weapons",
		rows: `projectile white 36 - 0 Metal 2.632868600724905 Arrow in Flight|A faint white wake trails the arrow.
projectile light 48 stars 0 Metal 2.415652059809654 Full Draw|A bright arrowhead leaves a stronger wake.
projectile metal 56 motes 0 Metal 2.730051225732459 Heavy Crossbow Bolt|A dense, turbulent trail follows the bolt.
projectile metal 47 sparks 0 Metal 2.5999954667683047 Thrown Dagger|A broken spiral tracks the spinning blade.
slash metal 67 smoke 0 Metal 1.6314703423885704 Thrown Axe|A broad swirl of air follows the rotating axe.
trail white 68 - 0 Metal 2.4429093596184974 Javelin Throw|A long, narrow wake cuts through the air.
projectile fire 57 smoke,sparks 0 Fire 2.6922371306610873 Fire Arrow|A flaming tip sheds smoke and falling embers.
projectile ice 57 snow 0 Ice 2.334311152143782 Frost Arrow|Hoarfrost forms along a blue trail.
projectile bolt 59 bolt 0 Lightning 2.525476337951186 Lightning Arrow|Arcs of current leap around the shaft.
projectile venom 56 smoke 0 Poison 2.3326590957060396 Poison Arrow|Green mist surrounds dripping venom.
projectile red 58 sparks,flame 0 Fire 2.3741039156123587 Explosive Arrow|A sizzling fuse leads to a blast on impact.
projectile ash 55 smoke 0 Air 2.7006356583921294 Smoke Arrow|A dense ball of smoke blocks the view.
projectile light 57 beam 0 Light 2.5411754243699396 Flare Arrow|A bright flash illuminates the surroundings.
projectile amber 58 shards 0 Metal 2.3991503397202174 Splinter Arrow|The arrow splits into five smaller arrows in flight.
projectile wind 59 ripple 0 Air 2.7519150190614163 Piercing Arrow|A sonic cone forms behind the arrowhead.
projectile wood 56 sparks 0 Nature 2.388049729987397 Grappling Arrow|A rope uncoils as sparks fly from the hook.
projectile soul 55 motes 0 Shadow 2.7042295970789563 Spectral Arrow|Translucent energy trails a ghostly wake.
rain metal 88 shards 1 Metal 5 Arrow Rain|Dozens of vertical streaks descend on the target area.
shards wood 36 motes 0 Nature 1.5625 Arrow in Timber|The shaft quivers as wood chips scatter.
projectile stone 47 sparks 0 Earth 2.4065237464033995 Stone Ricochet|A spark marks the change in the arrow’s course.
projectile stone 37 smoke 0 Earth 2.4394913364945388 Sling Stone|A thin streak ends in a puff of impact dust.
meteor stone 76 crack,shards 0 Earth 1.4245707067172042 Siege Boulder|A heavy wake ends in a fresh crater.
meteor fire 77 smoke,flame 0 Fire 2.1184850192045266 Flaming Siege Shot|Black smoke trails the shot before fire splashes outward.
projectile wood 78 shards 0 Metal 2.3507529510313177 Ballista Bolt|A powerful air cone ends in a burst of splinters.
burst amber 48 smoke,sparks 0 Fire 1.7 Flintlock Shot|A powder flash throws sparks through thick white smoke.
burst fire 68 smoke,shards 0 Fire 1.7 Blunderbuss Blast|Fire, smoke and pellets spread in a wide cone.
burst fire 89 smoke,ripple,sparks 0 Fire 1.7 Cannon Fire|A fireball and smoke ring drive dust backward.
projectile earth 67 smoke,shards 0 Metal 2.6963087198758875 Bouncing Cannonball|Each bounce kicks up a fresh burst of soil.
slash ash 67 shards 0 Metal 1.3608044721979786 Chain Shot|Linked cannonballs cut through the rigging.
projectile amber 55 sparks 0 Fire 2.4250754835942643 Powder Bomb Throw|The burning fuse showers sparks in flight.
burst lava 87 smoke,ripple,flame 0 Fire 2.86 Powder Bomb Blast|A fireball drives black smoke and a shockwave outward.
burst metal 79 shards,sparks 0 Metal 2.86 Fragmentation Bomb|Dozens of fast shrapnel trails radiate from the blast.
nova white 78 ripple 0 Light 2.13 Flash Bomb|A ring of light surrounds a blinding white flash.
splash fire 56 shards,flame 0 Fire 1.4084507042253522 Greek Fire Flask|Shattered glass releases a pool of burning liquid.
mist acid 54 ripple 0 Poison 2.4 Acid Flask|Corrosive fumes rise from a bubbling pool.
nova ice 68 shards,snow 0 Ice 2.13 Liquid Frost Flask|The ground freezes instantly where the flask breaks.
mist violet 62 motes 0 Poison 2.4 Sleep Gas Flask|A violet cloud settles slowly toward the ground.
web wood 65 smoke 0 Nature 2.4 Cast Net|The net opens in flight with a trace of dust.
slash wind 56 ripple 0 Air 1.5208138870039694 Returning Disc|A continuous disc of air follows a boomerang or chakram.
projectile wind 27 - 0 Metal 2.445501457484497 Blowgun Dart|A thin needle emerges from a faint puff of air.
trail water 67 shards 0 Water 2.6156203070924673 Harpoon Shot|A long trail ends in a splash of water or blood.
projectile gold 59 sparks 0 Metal 2.7164502780831388 Bouncing Shot|The projectile ricochets between enemies.
shards metal 59 - 0 Metal 1.5625 Spike Trap Volley|A fan of metallic streaks shoots from the trap.
sparks metal 24 motes 0 Metal 0.7751937984496123 Crossbow Reload|The mechanism sparks as the string pulls taut.
implosion light 45 motes 0 Metal 2.13 Enchanted Bow Draw|An arrow of light forms along the bowstring.
dust bone 27 sparks 0 Nature 1.7543859649122808 Snapped Bowstring|A tiny flash and dust mark the break.
burst wood 46 shards,leaves 0 Nature 2.86 Midair Arrow Clash|Two arrows collide in a burst of splinters and feathers.
trail cyan 65 motes 0 Water 2.0943951023931953 Underwater Projectile|A long tunnel of bubbles follows the shot.
trail wind 67 smoke 0 Air 2.0943951023931953 Shot Through Fog|A projectile parts the mist in its wake.
slash fire 57 sparks,flame 0 Fire 1.5379329817869074 Thrown Torch|Flame and sparks trace a spinning circle.`
	}
];
//#endregion
//#region src/catalog/legacyElements.js
const elementsCategories = [
	{
		category: "Fire & lava",
		rows: `projectile fire 67 flame,sparks 0 Fire 2.4808341000228027 Fireball|A burning core drags a tail of flame and sparks.
burst fire 78 smoke,crack,flame 0 Fire 2.86 Fireball Detonation|A sphere of embers leaves a smoke plume and scorched earth.
projectile fire 49 sparks 0 Fire 2.7229416832511193 Firebolt|A sharp needle of flame darts forward.
fireflies fire 58 sparks 0 Fire 2.4 Seeking Embers|A volley of small flames homes in on the target.
flame amber 78 sparks 1 Fire 5 Flame Jet|A cone of flame streams from the caster’s hand.
laser fire 68 sparks,flame 1 Fire 5 Fire Beam|A concentrated stream of fire forms a continuous beam.
wall fire 77 flame,sparks 1 Fire 5.555555555555555 Wall of Fire|A line of flames rises from the ground.
nova fire 88 flame,ripple 0 Fire 2.13 Fire Nova|A ring of fire expands around the caster.
beam fire 88 flame,smoke 0 Fire 2.026833970057931 Fire Pillar|A column of fire strikes from above or below.
meteor fire 88 smoke,sparks 1 Fire 1.779235953294701 Meteor Shower|Burning boulders trail black smoke across the sky.
meteor lava 99 crack,shards,flame 0 Fire 2.1867533797891516 Giant Meteor|A single impact shakes the ground and leaves a molten crater.
vortex fire 55 sparks 1 Fire 6 Fire Tornado|A fiery funnel draws in ash and burning embers.|hotGlow=1
fountain lava 78 crack,sparks 0 Fire 2.4 Lava Eruption|Lava erupts beneath the enemy’s feet.
wave lava 74 smoke,sparks 1 Fire 3.6110260386089577 Magma River|Molten rock flows along a chosen path.
wave amber 66 motes 0 Fire 3.6110260386089577 Heat Wave|Hot air shimmers without a visible flame.
burst red 68 flame 0 Fire 2.86 Inner Combustion|Flames erupt from within the target.
runes lava 44 sparks 1 Fire 5 Fire Mine|A glowing rune pulses on the ground.
burst fire 69 ripple,sparks 0 Fire 1.48 Chain of Blasts|Successive explosions travel in a straight line.
aura fire 78 flame,leaves,beam 0 Fire 2.4 Phoenix Summoning|A bird of fire takes shape amid glowing feathers.
flame fire 99 sparks,smoke 1 Fire 5 Dragon Fire|A massive stream of flame carries thick black smoke.
flame blue 57 - 1 Fire 5 Blue Fire|Intense blue flames burn with magical heat.
flame venom 66 - 1 Fire 5 Hellfire|Green flames rise through dark smoke.
flame light 77 stars 1 Fire 5 Solar Fire|A dazzling plasma core burns white.
flame void 66 motes 1 Fire 5 Black Fire|A bright rim outlines a dark flame.
smoke ash 74 sparks 1 Fire 4.464285714285714 Choking Ash|Hot embers drift in a dense cloud of ash.
slash amber 68 flame 0 Fire 1.4155968870951439 Flame Whip|A ribbon of fire bends with each movement.
web lava 66 flame 1 Fire 5 Burning Chains|Chains of flame bind the target.
rain lava 77 sparks,shards 1 Fire 5 Coal Rain|Glowing coals fall from above.
aura red 53 smoke 1 Fire 5 Red-Hot Armor|Metal armor heats to a deep red glow.
splash lava 66 shards,sparks 0 Fire 1.4084507042253522 Lava Bubbles|Bursting bubbles scatter molten rock.
fountain lava 87 sparks,smoke 1 Fire 5 Magma Geyser|A jet of magma shoots into the air.
trail fire 67 flame 1 Fire 4 Blazing Trail|The running caster leaves fire behind.
aura amber 76 flame,sparks 1 Fire 5 Wings of Fire|Flaming wings unfold from the caster’s back.
aura fire 44 flame 1 Fire 5 Flame Crown|A crown of fire hovers above the head.
flame red 35 - 1 Fire 5 Flame Gauntlets|Fire wraps around the caster’s hands.
stars fire 56 flame 0 Fire 0.92 Orbiting Fire Star|A burning star circles the character.
implosion fire 78 flame,sparks 0 Fire 2.13 Fire Implosion|Flames rush inward before a massive explosion.
wall amber 64 leaves,flame 0 Fire 5.555555555555555 Grass Fire|A line of fire spreads through the grass.
steps ash 43 - 1 Fire 2.7777777777777777 Scorched Ground|A smoldering burn mark remains after the spell.
smoke white 54 ripple 0 Fire 4.464285714285714 Doused Flame|White steam billows where water meets fire.
smoke red 77 bolt 0 Fire 4.464285714285714 Volcanic Smoke Bomb|Red lightning flickers inside volcanic smoke.
runes fire 56 sparks 1 Fire 5 Burning Runes|Fiery symbols burn into the air during casting.
meteor amber 78 flame,runes 0 Fire 1.4082618665239715 Falling Fire Swords|A circle of burning blades descends from above.
shards lava 78 sparks,smoke 0 Fire 1.5625 Volcanic Glass Burst|Obsidian shards explode through hot embers.
steps fire 67 - 1 Fire 2.7777777777777777 Flaming Hoofprints|A fiery mount or chariot leaves burning hoofprints.
vortex lava 77 flame,sparks 0 Fire 3.6 Coiling Fire Dragon|A dragon of flame winds around the target.|hotGlow=1
implosion amber 55 flame 0 Fire 2.13 Fire Absorption|Nearby flames stream into the caster’s hand.
ripple red 65 motes 0 Fire 1.639344262295082 Elemental Heat Pulse|Heat radiates from a fire elemental’s heart.
sparks fire 52 motes 0 Fire 0.92 Fading Fire Spell|The spell breaks into slowly falling sparks.
smoke amber 57 sparks 0 Fire 4.464285714285714 Overheat|Steam and sparks vent from the caster’s body.`
	},
	{
		category: "Ice & frost",
		rows: `projectile ice 58 snow 0 Ice 2.4550451118324417 Ice Lance|A sharp crystal leaves a trail of frost.
shards ice 58 - 0 Ice 1.5625 Icicle Barrage|Small shards of ice fly in a volley.
orb ice 66 shards,snow 0 Ice 2.4390243902439024 Frost Orb|A rotating sphere fires icicles.
nova ice 87 shards,snow 0 Ice 2.13 Frost Nova|A ring of frost and spikes bursts outward.
trail ice 55 crack 0 Ice 2.0943951023931953 Creeping Freeze|Ice spreads across the ground toward the enemy.
wall ice 77 crack,shards 1 Ice 5.555555555555555 Wall of Ice|A solid wall cracks up through the ground.
crystals ice 65 snow 1 Ice 5.555555555555555 Ice Prison|A clear block of ice seals the target inside.
burst ice 77 shards,smoke 0 Ice 2.86 Frozen Shatter|A frozen target breaks into chunks and icy dust.
snow ice 78 shards 1 Ice 5 Blizzard|Falling chunks of ice swirl in a localized snowstorm.
mist white 66 shards 1 Ice 5 Frost Breath|A cone of white mist carries tiny crystals.
laser ice 68 snow 1 Ice 5 Frost Beam|A continuous beam freezes the target.
crystals ice 67 crack 0 Ice 5.555555555555555 Ice Spike Chain|Ice spikes erupt from the ground in succession.
meteor ice 97 crack,smoke 0 Ice 1.9413305317836056 Glacial Spike|A giant mass of ice falls from above.
meteor ice 88 shards 0 Ice 1.888813393804994 Ice Meteor|A frozen meteor breaks into shards on impact.
ripple ice 62 stars 1 Ice 1.639344262295082 Ice Slick|A smooth sheet of ice gleams on the ground.
crack cyan 57 shards 0 Ice 3.66 Ice Fissure|The ice cracks beneath the enemy’s feet.
vortex ice 77 shards,snow 1 Ice 6 Ice Cyclone|A whirlwind catches snow and ice crystals.
aura ice 42 snow 1 Ice 5 Frosted Armor|Frost slowly coats the armor.
crystals ice 32 motes 1 Ice 5.555555555555555 Frozen Weapon|Growing icicles slow the enemy’s weapon.
steps cyan 55 - 1 Ice 2.7777777777777777 Ice Bridge|A bridge of ice forms beneath each step.
runes ice 65 snow 1 Ice 5 Frost Runes|A circle of icy runes appears in the snow.
mist white 75 snow 1 Ice 5 Snow Veil|A dense cloud of powder snow obscures the view.
shield ice 65 ripple 1 Ice 2.4390243902439024 Ice Enclosure|A ring of ice seals and protects an area.
nova white 89 snow,beam 0 Ice 2.13 Absolute Zero|A sudden flash drains color and leaves frost.
wave white 98 snow,shards 0 Ice 3.6110260386089577 Avalanche|A mass of snow sweeps down the slope.
wave ice 65 shards 0 Ice 3.6110260386089577 Frozen Wave|A breaking wave turns into an ice sculpture.
shield cyan 56 stars 1 Ice 2.4390243902439024 Ice Mirror|A reflective sheet of ice bounces spells back.
crystals cyan 56 snow,stars 0 Ice 5.555555555555555 Crystal Bloom|An icy flower opens at the point of impact.
mist wind 33 motes 1 Ice 5 Casting Chill|Cold vapor curls from the caster’s hand.
motes ice 52 snow 1 Ice 5 Suspended Rain|Raindrops freeze and hang in the air.
slash ice 58 snow 0 Ice 1.585805060747607 Ice Whip|A whip cuts through the air with a frosty edge.
web ice 45 shards 1 Ice 5 Frozen Shackles|Ice binds the enemy’s feet.
burst white 66 smoke,snow 0 Ice 2.86 Cryogenic Burst|A sudden freeze produces a cloud of vapor.
projectile cyan 58 shards 0 Ice 2.3334634132235075 Ice Disc|A disc of ice ricochets between enemies.
crystals ice 77 runes,snow 1 Ice 5.555555555555555 Ice Summoning|Chunks of ice assemble into a wolf or golem.
waterfall ice 44 smoke 0 Ice 2.4 Thawing Spell|Water drips and vapor rises as the spell melts.
aurora cyan 74 snow 1 Ice 5 Frost Aurora|An aurora shimmers above the spell area.
burst cyan 58 shards,stars 0 Ice 2.86 Resonant Crystals|Splitting crystals release sharp flashes of light.
orb white 55 snow 0 Ice 2.4390243902439024 Rolling Snowball|A snowball grows as it rolls.
aura cyan 54 shards 1 Ice 5 Ice Crown|Floating ice shards form a crown.
wind ice 57 smoke 0 Ice 2 Chilling Gust|Cold air extinguishes nearby torches.
rain ice 67 shards 1 Ice 5 Cavern Icicles|A tremor shakes icicles loose from the ceiling.
trail ice 46 snow 1 Ice 4 Frost Streak|A projectile leaves a frosty mark on a wall.
crystals blue 54 motes 1 Ice 5.555555555555555 Inner Ice Glow|Blue light shines from beneath the ice surface.
stars ice 43 motes 1 Ice 4 Diamond Dust|Fine crystals sparkle after the blizzard clears.
implosion ice 65 runes,snow 0 Ice 2.13 Heat Drain|An icy circle draws heat from its surroundings.
crack white 45 - 0 Ice 3.66 Hairline Ice Cracks|White fractures spread just before the ice breaks.
burst ice 58 shards 0 Ice 2.86 Ice Counterstrike|Ice spikes shoot outward from armor.
wind ice 89 snow,shards 1 Ice 5 Dragon Frost|A dragon’s breath crystallizes everything in its path.
snow white 96 crack,motes 1 Ice 5 Eternal Winter|Snow gradually covers the entire landscape.`
	},
	{
		category: "Lightning",
		rows: `bolt bolt 88 smoke,beam 0 Lightning 0.5194805194805194 Lightning Strike|A vertical bolt hits with a dazzling core and rising smoke.
bolt cyan 48 sparks 0 Lightning 0.5194805194805194 Lightning Bolt|A fast, branching arc leaps from the caster’s hand.
bolt blue 77 sparks 0 Lightning 1.0389610389610389 Chain Lightning|Lightning jumps from one target to the next.
laser bolt 68 bolt,sparks 1 Lightning 5 Twin Lightning Streams|Continuous lightning pours from both hands.
orb bolt 53 sparks,bolt 1 Lightning 2.4390243902439024 Ball Lightning|A slow sphere sheds electric sparks.
burst blue 78 ripple,crack 0 Lightning 2.86 Lightning Blast|A blue plasma flash leaves a scorched ring.
nova cyan 87 bolt 0 Lightning 2.13 Shock Nova|An electric wave races across the ground.
web bolt 65 sparks 1 Lightning 5 Electric Net|A charged grid stretches between two posts.
smoke storm 63 bolt 1 Lightning 4.464285714285714 Targeted Storm Cloud|A storm cloud hovers directly above the target.
bolt storm 99 rain,sparks 1 Lightning 2.0779220779220777 Lightning Barrage|Bolts strike at random across a wide area.
projectile bolt 68 bolt,ripple 0 Lightning 2.725966330374067 Lightning Spear|A spear of pure lightning flies with a thunderclap.
slash cyan 57 sparks,bolt 0 Lightning 1.3467188216515933 Electric Whip|Every swing throws electric sparks.
implosion blue 65 shards,sparks 1 Lightning 2.13 Magnetic Pull|A magnetic field draws in metal and sparks.
nova bolt 76 sparks 0 Lightning 2.13 Static Repulsion|An electrostatic field pushes objects away.
orb cyan 45 sparks,shards 0 Lightning 2.4390243902439024 Splitting Ball Lightning|A charged sphere breaks into smaller sparks.
ripple wind 88 smoke 0 Lightning 1.639344262295082 Thunderclap|A visible ring of compressed air expands outward.
bolt water 46 ripple 0 Lightning 0.5194805194805194 Water Conduction|Current jumps between wet enemies.
ripple cyan 44 bolt 1 Lightning 1.639344262295082 Charged Puddle|Electric arcs dance across pooled water.
bolt bolt 76 runes 1 Lightning 2.0779220779220777 Lightning Rod|A planted totem attracts bolts of lightning.
aura white 59 bolt,flame 1 Lightning 5 Overcharge|White current envelops the caster.
trail bolt 49 bolt 0 Lightning 0.72 Lightning Dash|The character briefly becomes a bolt of electricity.
sparks cyan 33 motes 1 Lightning 4 Strike Warning|Ground sparks rise before lightning hits.
sparks bolt 28 - 0 Lightning 0.7751937984496123 Short Circuit|Sparks scatter suddenly across armor.
web cyan 45 bolt 1 Lightning 5 Electric Bonds|Pulsing arcs connect fixed points.
bolt violet 79 sparks 0 Lightning 1.0389610389610389 Chaos Lightning|Violet branches split in erratic directions.
bolt gold 85 beam 0 Lightning 1.0389610389610389 Divine Lightning|Straight golden bolts descend from above.
bolt red 88 smoke,sparks 0 Lightning 1.0389610389610389 Dragon Lightning|Crimson discharges cut through black smoke.
shield bolt 64 bolt 1 Lightning 2.4390243902439024 Faraday Cage|Electric arcs form a cage around the enemy.
vortex storm 89 bolt,rain 1 Lightning 6 Storm Vortex|Lightning flashes inside a cyclone.
projectile cyan 67 bolt,smoke 0 Lightning 2.476090882135031 Plasma Shot|Arcs leap from a sphere of superheated gas.
nova blue 96 ripple 0 Lightning 2.13 Electromagnetic Pulse|A pulse extinguishes lights and magical effects.
aura bone 48 bolt 1 Lightning 5 Shock Silhouette|A jolting skeleton flashes into view during a shock.
bolt white 52 - 0 Lightning 0.5194805194805194 Lightning Afterimage|A bolt lingers briefly as a fading trace.
smoke storm 32 motes 0 Lightning 4.464285714285714 Ozone Smoke|A thin plume rises from the strike site.
crystals sand 32 crack 0 Lightning 5.555555555555555 Fulgurite|Lightning fuses sand into glass.
sparks bolt 14 - 1 Lightning 4 Fingertip Sparks|Sparks leap between the caster’s fingers.
aura blue 76 bolt,sparks 1 Lightning 5 Electric Wings|Wings take shape from branching discharges.
shield metal 57 bolt,sparks 0 Lightning 2.4390243902439024 Lightning Deflection|A metal shield reflects a lightning bolt.
fireflies cyan 46 sparks 1 Lightning 5 Spark Satellites|A swarm of charged sparks orbits the target.
beam storm 88 shards,bolt 1 Lightning 5 Storm Column|A vertical storm lifts debris and electric arcs.
ripple water 99 bolt,sparks 0 Lightning 1.639344262295082 Charged Water Ring|Lightning hits water and sends current across the surface.
crack bolt 76 sparks 0 Lightning 3.66 Ground Lightning|A bolt snakes along the ground.
orb colliding 78 bolt 0 Lightning 2.4390243902439024 Colliding Currents|Two electric masses squeeze into a single flash and release a spray of charged fragments.|phases=0:Gather;0.21:Approach;0.48:Contact;0.62:Separation;0.83:Decay
burst blue 58 sparks 0 Lightning 2.86 Totem Overload|An overloaded totem erupts in blue sparks.
runes bolt 44 sparks 1 Lightning 5 Electric Mark|A charged mark detonates after three seconds.
ripple storm 77 motes 0 Lightning 1.639344262295082 Thunder Echo|Two expanding rings echo the same shockwave.
sparks blue 21 - 0 Lightning 0.92 Fading Charge|The last sparks die after the spell discharges.
wind storm 88 rain,bolt 0 Lightning 0.84 Storm Gust|A gust brings rain and electric arcs together.
meteor bolt 89 bolt,crack 0 Lightning 2.110043725283176 Storm Hammer|A hammer falls from the sky amid lightning.
laser storm 97 bolt 1 Lightning 5 Peak Lightning|A lightning discharge bridges two mountain peaks.`
	},
	{
		category: "Earth & nature",
		rows: `crack earth 77 smoke 0 Earth 3.66 Earth Fissure|A crack travels in a straight line through the ground.
crystals stone 67 crack,shards 0 Earth 5.555555555555555 Rock Spikes|Stone spikes erupt beneath the enemy.
wall stone 84 smoke,crack 1 Earth 5.555555555555555 Stone Wall|A wall of rock rises from the ground.
projectile earth 65 smoke,leaves 0 Earth 2.39660337510184 Boulder Throw|A hurled boulder sheds dust and tufts of grass.
meteor stone 76 shards 1 Earth 2.1717252270360765 Rockfall|A shower of stones falls from above.
quake earth 99 shards,crack,smoke 0 Earth 3.66 Earthquake|Debris shakes as cracks spread through clouds of dust.
orb stone 74 smoke,shards 0 Earth 2.4390243902439024 Rolling Boulder|A rolling mass of rock crushes everything in its path.
quake stone 57 crack 0 Earth 3.66 Stone Fist|A fist of stone rises from the ground.
vortex sand 54 smoke 1 Earth 6 Quicksand|A vortex of sand pulls the enemy under.|whirlpoolRig=1
wave sand 98 smoke 0 Earth 3.6110260386089577 Sand Surge|A wall of sand rolls forward like a tidal wave.
crystals violet 69 shards,sparks 0 Earth 5.555555555555555 Crystal Eruption|Quartz or amethyst crystals burst from the ground.
aura stone 52 shards 1 Earth 5 Petrification|A gray stone shell climbs from the target’s feet.
shards stone 66 smoke 0 Earth 1.5625 Stone Shell Break|The stone shell cracks as petrification ends.
vines leaf 43 leaves 1 Nature 5.555555555555555 Entangling Vines|Vines grow around the enemy’s legs.
slash jade 46 leaves 0 Nature 1.6063402531366047 Thorn Whip|A spiked vine lashes through the air.
wall leaf 77 leaves 1 Nature 5.555555555555555 Thorn Wall|Dense thorns spring up in a second.
burst leaf 57 shards,leaves 0 Nature 2.86 Thorn Burst|Vines shoot spines in every direction.
vines wood 87 crack,shards 0 Nature 5.555555555555555 Breaking Roots|Massive roots force their way through paving stones.
vines jade 85 leaves,stars 0 Nature 5.555555555555555 Enchanted Blossom|A magical tree bursts into bloom.
mist venom 54 motes 1 Nature 5 Dream Spores|A mushroom releases a cloud of hallucinogenic spores.
burst wood 48 shards 0 Nature 2.86 Seed Burst|Seeds scatter outward like shrapnel.
fireflies amber 58 - 1 Nature 5 Hostile Swarm|Wasps or locusts descend on the target.
wave leaf 68 leaves 0 Nature 3.6110260386089577 Razor Leaves|A wave of sharp leaves slices through the air.
vortex rose 55 leaves,motes 1 Nature 6 Petal Vortex|A swirl of petals heals or cuts.
beam gold 78 leaves,sparks 1 Light 5 Solar Beam|Natural magic focuses sunlight into a beam.
vines venom 44 motes 1 Poison 5.555555555555555 Toxic Mushrooms|Poisonous mushrooms erupt when stepped on.
vines mint 64 leaves,motes 0 Nature 5.555555555555555 Regrowth|Grass and flowers spring up under a renewal spell.
implosion earth 63 leaves,smoke 0 Nature 2.13 Return to Earth|Roots draw a body underground to decompose.
aura stone 73 shards 1 Earth 5 Floating Slabs|Stone slabs float in a ring around the caster.
implosion stone 68 shards,crack 0 Earth 2.13 Stone Crusher|Two stone slabs slam together around the enemy.
dust sand 48 smoke 1 Earth 4.464285714285714 Blinding Sandstorm|A local sandstorm obscures the opponent’s vision.
projectile earth 43 motes 0 Earth 2.61464741726435 Mud Ball|Sticky mud coats and slows the target.
fountain earth 68 shards 1 Earth 5 Mud Geyser|A jet of mud erupts from the earth.
shield stone 54 shards 1 Earth 2.4390243902439024 Stone Armor|Stone fragments gather into a suit of armor.
crystals metal 66 shards,sparks 0 Metal 5.555555555555555 Metal Spikes|Metal spikes grow from armor or buried ore.
implosion metal 47 sparks 0 Lightning 2.13 Magnetic Disarm|Magnetism tears a sword from an enemy’s grip.
quake earth 87 ripple,crack 0 Earth 3.66 Seismic Wave|Concentric rings of earth rise in succession.
crack void 96 smoke,shards 0 Earth 3.66 Opening Chasm|An abyss opens beneath the target.
crystals cyan 83 motes 1 Earth 5.555555555555555 Crystal Platform|A rising crystal pillar creates a platform.
leaves earth 63 smoke 0 Nature 2 Withering|Nearby plants turn brown and crumble into dust.
motes amber 42 - 1 Nature 5 Honey Pollen|Golden pollen drifts through a slowing spell.
fireflies gold 55 motes 1 Nature 5 Guiding Fireflies|A swarm of fireflies leads the way.
aura mint 65 leaves,stars 1 Nature 5 Forest Spirit|Leaves and light form a spectral wolf or stag.
vines wood 77 shards,leaves 0 Nature 5.555555555555555 Tree Awakening|Bark falls away as a tree becomes a living guardian.
rain leaf 58 shards 1 Nature 5 Cactus Spine Rain|A shower of cactus spines descends.
wave stone 76 shards,smoke 0 Earth 3.6110260386089577 Stone Surf|Moving earth carries the rider on a wave of stone.
crystals shadow 88 crack,shards 0 Earth 5.555555555555555 Obsidian Blades|Glasslike black blades burst from a fissure.
dust white 43 motes 0 Earth 1.7543859649122808 Marble Dust|Fine dust hangs in the air after a statue breaks.
shield stone 83 shards 1 Earth 2.4390243902439024 Stone Dome|A protective dome of rock closes around allies.
vines jade 97 beam,motes,leaves 0 Nature 5.555555555555555 Forest Awakening|Glowing veins of energy spread along tree trunks.`
	},
	{
		category: "Water, blood & poison",
		rows: `projectile water 46 ripple 0 Water 2.4420655587506186 Water Bolt|Compressed water leaves a fluid trail and splashes on impact.
slash cyan 57 - 0 Water 1.5049293345615662 Water Whip|A jet of water cuts like a blade.
wave ocean 98 ripple 0 Water 3.6110260386089577 Tidal Wave|A wall of water sweeps enemies away.
fountain water 78 ripple 1 Water 5 Water Geyser|A powerful jet launches the enemy into the air.
orb water 55 motes 1 Water 2.4390243902439024 Water Prison|A floating bubble traps the target underwater.
splash cyan 69 ripple 0 Water 1.7857142857142856 Water Sphere Burst|Droplets scatter in every direction.
vortex ocean 76 - 1 Water 6 Whirlpool|A rotating current pulls targets inward.|whirlpoolRig=1,sink=2
laser water 68 rain 0 Water 2.4 Hydro Pump|A high-pressure jet of water shoots forward.
rain cyan 64 stars 1 Water 5 Healing Rain|Blue droplets fall with a soft glow.
mist water 73 - 1 Water 5 Cloaking Mist|Water mist conceals nearby allies.
aura water 44 motes 1 Water 5 Droplet Shield|Suspended droplets form a shield around the character.|shieldMode=still
smoke white 57 ripple 1 Water 4.464285714285714 Scalding Steam|Dense white steam burns targets in its path.
aura ocean 44 rain,ripple 1 Water 5 Water Double|A watery clone collapses into a puddle when struck.
projectile blood 46 motes 0 Blood 2.734825527422654 Blood Bolt|A thick dark streak trails drops of blood.
crystals red 54 sparks 1 Blood 5.555555555555555 Blood Blades|Blades of blood form in midair.
trail blood 55 motes 1 Blood 4 Blood Drain|A red ribbon flows from the enemy to the caster.
burst blood 79 shards,ripple 0 Blood 2.86 Corpse Explosion|A burst of blood and debris spreads outward.
ripple blood 63 motes 1 Blood 1.639344262295082 Blood Pool|The caster dissolves into a moving pool of blood.
rain blood 65 ripple,motes 1 Blood 5 Blood Rain|Red rain heals a vampire and harms enemies.
crystals blood 67 ripple 0 Blood 5.555555555555555 Blood Spikes|Spikes grow from spilled blood.
runes blood 75 motes 1 Blood 5 Blood Ritual|Liquid blood traces a glowing pentagram on the ground.
mist blood 54 smoke 1 Blood 5 Blood Mist|Red mist drains life from nearby targets.
orb red 43 ripple 1 Blood 2.4390243902439024 Blood Heart|A heart of blood pulses above the altar.
web blood 55 - 1 Blood 5 Blood Chains|Two targets share damage through a crimson link.
projectile acid 36 ripple 0 Poison 2.5008352279429524 Acid Spit|Green venom arcs through the air and splashes.
smoke venom 74 motes 1 Poison 4.464285714285714 Poison Cloud|A dense cloud of green gas spreads.
ripple venom 53 smoke,motes 1 Poison 1.639344262295082 Toxic Pool|A poisonous puddle bubbles and steams.
rain acid 77 smoke 1 Poison 5 Corrosive Rain|Acid drops dissolve armor.
burst venom 68 smoke 0 Poison 2.86 Plague Burst|An infected mass ruptures and spreads disease.
fireflies venom 47 - 1 Poison 5 Venom Swarm|Venomous spiders or insects swarm the target.
smoke venom 22 - 1 Poison 4.464285714285714 Poisoned Wound|Green smoke seeps from a poisoned wound.
laser acid 67 crack,smoke 1 Poison 5 Acid Ray|An acidic beam burns a trail into the ground.
motes acid 45 sparks 1 Poison 5 Sludge Bubbles|Toxic bubbles pop in midair.
mist venom 63 motes 1 Poison 5 Miasma|A murky yellow-green haze clings to the ground.
shards venom 47 - 0 Poison 1.5625 Poison Needles|Venomous needles fan out in a cone.
trail venom 57 smoke 0 Poison 2.0943951023931953 Contagion|Strands of gas leap to nearby targets.
wave acid 77 smoke 0 Poison 3.6110260386089577 Acid Wave|A corrosive wave dissolves obstacles.
mist acid 33 shards 1 Poison 5 Hatching Fumes|Monster eggs open and release a poisonous mist.
heal mint 55 smoke 0 Light 2.3 Poison Cleanse|Green smoke evaporates into white vapor.
waterfall venom 32 ripple 1 Poison 5 Serpent Venom|Venom drips from a giant snake’s fangs.
nova blood 88 ripple 0 Blood 2.13 Blood Nova|A crimson shockwave spreads outward.
fountain red 76 rain 1 Blood 5 Blood Fountain|Blood jets from the ground beneath the enemy.
shards red 46 sparks 0 Blood 5.2631578947368425 Crystallized Blood|Liquid blood hardens into ruby shards.
vines water 66 ripple 1 Water 5.555555555555555 Water Tentacles|Watery tendrils rise from a puddle.
wave shadow 63 ripple 0 Water 3.6110260386089577 Oil Wave|Flammable black liquid spreads across the ground.
burst venom 37 motes 0 Poison 2.86 Infected Blisters|Blisters burst across a mutant’s body.
splash acid 46 smoke 0 Poison 1.4084507042253522 Acid on Shield|Green acidic saliva splatters against a shield.
rain metal 55 ripple 1 Metal 5 Mercury Rain|Liquid silver droplets fall from above.
orb water 52 stars 1 Water 2.4390243902439024 Water Lens|A sphere of water reflects light like a lens.
smoke blood 44 motes 1 Blood 4.464285714285714 Blood Vapor|Blood evaporates into a red haze.`
	}
];
//#endregion
//#region src/catalog/legacyMagic.js
const magicCategories = [
	{
		category: "Arcane magic",
		rows: `projectile arcane 46 stars 0 Arcane 2.6475886524593806 Arcane Missile|A violet-blue trail follows a homing missile.
meteor arcane 78 sparks 0 Arcane 1.6980674041430028 Arcane Volley|Ten arcane projectiles follow curved paths.
burst arcane 78 runes,sparks 0 Arcane 2.86 Arcane Blast|A ring of runes surrounds a flash of energy.
laser violet 88 sparks 1 Arcane 5 Disintegration Ray|Ribbons spiral around a thick beam of pure mana.
runes arcane 54 ripple 1 Arcane 5 Casting Circle|Runic rings rotate beneath the caster’s feet.
runes violet 75 stars,motes 1 Arcane 5 Arcane Mandalas|Layered magical patterns hover in front of the caster.
laser rainbow 77 stars 1 Light 5 Prismatic Split|Light separates into rainbow-colored beams.
crack cosmos 88 shards 0 Arcane 3.66 Shattered Reality|Glasslike fractures spread across the view.
eclipse void 45 motes 1 Cosmos 5 Tiny Black Hole|A small event horizon bends the surrounding light.
implosion cosmos 74 shards,motes 1 Cosmos 2.13 Gravity Well|Gravity draws loose objects and dust inward.
beam violet 65 shards 1 Cosmos 5 Reverse Gravity|Rocks float upward beside vertical energy streaks.
meteor blue 75 stars 1 Cosmos 2.343337222614209 Starfall|Blue and silver streaks fall from the sky.
nova light 99 stars,beam,ripple 0 Cosmos 3.1 Supernova|A brief stillness separates an implosion from a burst of light.
web cosmos 64 stars 1 Cosmos 5 Written in Stars|Lines of light trace a constellation above the target.
beam white 64 motes 1 Cosmos 5 Moonbeam|Glittering dust floats inside a silver pillar of light.
wave cosmos 76 smoke,stars 0 Cosmos 3.6110260386089577 Cosmic Wave|A nebula swirls inside a wave of energy.
nova ice 82 runes 0 Arcane 2.13 Time Stop|Colors invert as a wave freezes space.
shield arcane 72 runes 1 Arcane 2.4390243902439024 Slow Dome|Gears and a clock face mark a bubble of slower time.
shield gold 79 sparks,runes 1 Arcane 2.4390243902439024 Time Acceleration|Golden trails and fast sparks fill a bubble of accelerated time.
trail violet 56 ripple 0 Arcane 2.0943951023931953 Rewind|Afterimages retrace the character’s steps.
aura arcane 54 ripple 1 Arcane 5 Temporal Echo|A translucent double repeats the same attack.
dust earth 47 shards 0 Arcane 1.7543859649122808 Rapid Aging|Rust and dust cascade from an aging object.
aura violet 43 motes 1 Arcane 5 Telekinetic Lift|An aura of energy and dust surrounds a levitating object.
wave wind 67 - 0 Arcane 3.6110260386089577 Force Push|A transparent distortion wave pushes outward.
implosion arcane 66 ripple 0 Arcane 2.13 Telekinetic Crush|A sphere of distorted space contracts.
shards arcane 57 runes 0 Arcane 1.5625 Counterspell|Hostile runes shatter in midair.
nova white 75 sparks 0 Arcane 2.13 Dispel|A spreading wave extinguishes hostile auras.
trail blue 55 motes 1 Arcane 4 Mana Drain|A blue ribbon of energy flows toward the caster.
burst blue 67 sparks,runes 0 Arcane 2.86 Mana Burn|Blue sparks scatter as runes crack.
aura cyan 56 stars 1 Arcane 5 Mirror Image|The character splits into three illusions.
smoke violet 46 sparks 0 Arcane 4.464285714285714 Broken Illusion|A struck illusion dissolves in violet smoke and sparks.
orb violet 32 runes 1 Arcane 2.4390243902439024 Scouting Eye|A magical eye floats in the air.
wall cyan 65 sparks 1 Arcane 5.555555555555555 Invisible Barrier|A wall of force flashes into view on contact.
runes red 57 beam,sparks 1 Arcane 5 Rune Trap|Stepping inside triggers an eruption of bright glyphs.
portal cosmos 68 crack,stars 0 Arcane 3.5211267605633805 Spatial Cleave|A sword opens a narrow cosmic rift.
projectile rainbow 48 sparks 0 Arcane 2.5757747919202663 Arcane Ricochet|The projectile changes color with every bounce.
web violet 45 runes 1 Arcane 5 Arcane Tether|A magical chain binds the target to a point on the ground.
orb rainbow 57 bolt 1 Arcane 2.4390243902439024 Chaos Orb|An unstable sphere shifts shape and color unpredictably.
crystals arcane 56 shards 1 Arcane 5.555555555555555 Arcane Crystals|Geometric crystals take shape in flight.
ripple wind 88 motes 0 Arcane 1.639344262295082 Sonic Boom|Concentric rings distort the air.
wave violet 53 smoke 1 Arcane 3.6110260386089577 Warped Perception|The edges of the view ripple.
runes cosmos 53 stars 1 Arcane 5 Mark of Fate|A rotating astrolabe hovers above the target.
stars cosmos 86 sparks,motes 0 Cosmos 0.92 Stardust Burst|Thousands of sparks fade slowly after a burst.
runes gold 46 motes 0 Arcane 2.4 Open Spellbook|Glowing letters and runes fly from the pages.
laser violet 34 - 1 Arcane 5 Mind Control|A violet thread links two minds.
burst white 36 stars 0 Arcane 2.86 Spell Copy|A mirrorlike flash appears in front of the caster’s hand.
trail arcane 82 runes 1 Light 4 Arcane Bridge|Condensed magical light forms a bridge.
orb cosmos 65 stars 1 Cosmos 2.4390243902439024 Orbiting Moons|Small moons circle the caster as stored charges.
ripple arcane 75 runes 0 Arcane 1.639344262295082 Detect Magic|A scanning pulse reveals hidden secrets.
bolt arcane 79 sparks,shards 0 Lightning 1.0389610389610389 Artifact Discharge|An overloaded artifact releases erratic arcs.`
	},
	{
		category: "Light & healing",
		rows: `beam light 88 ripple,sparks 0 Light 2.026833970057931 Holy Smite|A pillar of holy light strikes from the sky.
projectile gold 46 stars 0 Light 2.426223990982544 Golden Light Bolt|A golden projectile leaves a brilliant, clean trail.
heal mint 45 sparks 0 Light 2.3 Healing Flash|Green and gold sparks rise from a warm flash.
laser mint 53 motes 1 Light 5 Healing Link|A continuous beam connects a priest to an ally.
nova gold 86 ripple 0 Light 2.13 Healing Nova|A golden ring spreads across the ground.
runes gold 73 motes 1 Light 5 Consecrated Ground|Golden tiles shine through a haze of light.
burst white 79 stars 0 Light 2.86 Blinding Flash|A star of white light flares suddenly.
flame light 66 - 1 Light 5 Sacred Fire|Gold and white flames burn without dark smoke.
aura gold 32 - 1 Light 5 Paladin’s Halo|A luminous halo floats overhead.
aura light 76 leaves,stars 1 Light 5 Angelic Wings|Wings of pure light shed glowing feathers.
beam light 99 motes,ripple,runes 0 Light 2.026833970057931 Resurrection Pillar|Souls and rings rise through a towering shaft of light.
wave white 87 smoke 0 Light 3.6110260386089577 Exorcism|A white wave burns away black smoke.
vortex gold 55 smoke 0 Light 3.6 Curse Cleansing|A golden vortex sweeps away violet vapors.
runes light 46 flame 1 Light 5 Divine Emblem|A sacred symbol burns into the air.
web gold 57 sparks 1 Light 5 Chains of Justice|Golden chains bind a demon.
beam gold 75 stars 0 Light 2.4 Party Blessing|Beams of light fall over the entire party.
meteor light 88 crack,sparks 0 Light 2.327828727636997 Divine Hammer|A hammer of light strikes from above.
shield rainbow 55 stars 1 Light 2.4390243902439024 Stained Glass Shield|A luminous stained glass shield forms before a priest.
laser gold 87 flame 1 Light 5 Dawn Ray|A broad beam carries the heat of the sun.
fountain mint 76 stars,ripple 1 Light 5 Fountain of Life|Gold and green healing energy erupts in a geyser.
heal rose 64 leaves 1 Light 2.3 Lotus of Light|A luminous lotus blooms under the healing target.
splash white 55 smoke 0 Light 1.4084507042253522 Holy Water|Silver droplets and white steam erupt on contact with the undead.
leaves light 72 motes 1 Light 5 Falling Radiance|Glowing feathers settle over the battlefield.
orb light 32 motes 1 Light 2.4390243902439024 Dungeon Light|A floating orb follows the player through darkness.
wave light 75 smoke 0 Light 3.6110260386089577 Dispel Darkness|A wall of darkness recedes before lamplight.
ripple gold 66 stars 0 Light 1.639344262295082 Sacred Bell|Golden sound waves spread healing to allies.
rain gold 32 motes 0 Light 2.4 Anointing|Golden drops run down a suit of armor.
runes amber 35 flame 1 Light 5 Heretic’s Brand|A golden mark burns on the enemy’s brow.
laser light 57 sparks 0 Light 2.4 Reflected Radiance|A beam rebounds from a shield in a cone of light.
burst gold 88 stars,ripple 0 Light 2.86 Solar Crown|Eight rays burst from a solar corona.
meteor light 68 beam 0 Light 1.5705747176285876 Sword of Heaven|A shining sword drops like a guillotine.
mist gold 82 motes 1 Light 5 Restorative Mist|Fine golden mist surrounds the camp.
heal light 65 ripple 1 Light 2.3 Heart of Light|A healing wave pulses once a second.
web gold 45 motes 0 Light 2.4 Healing Touch|Golden veins spread from the point of contact.
fireflies gold 55 leaves 1 Light 5 Golden Flight|Butterflies or birds of light stream from a wand.
burst amber 76 beam,motes 0 Light 2.86 Relic Awakening|Warm light pours from a chest or altar.
runes light 76 ripple 1 Light 5 Sanctuary Circle|A sacred ring pushes the undead away.
motes gold 32 - 1 Light 5 Quiet Prayer|Gold flecks drift upward around a kneeling figure.
rain light 66 stars,ripple 1 Light 5 Goddess’s Tears|Falling drops of light extinguish flames.
beam white 76 runes 1 Light 5 Ray of Truth|A revealing beam exposes invisible enemies.
trail gold 57 sparks 0 Light 2.0943951023931953 Paladin’s Ricochet|A thrown shield leaves a golden trail as it rebounds.
nova light 89 sparks,beam 0 Light 2.13 Martyr’s Light|A holy explosion marks a martyr’s death.
burst light 45 runes 0 Light 2.86 Sacred Pages|Light flashes as a holy book opens.
runes gold 54 stars 1 Light 5 Runes of Healing|Golden runes orbit a patient during healing.
wave light 64 motes 1 Light 3.6110260386089577 Harmony|Flowing waves of white and gold connect allies.
dust gold 43 stars 1 Light 1.7543859649122808 Angel’s Wake|Gold dust lingers after an angel passes.
heal cyan 55 ripple 0 Light 2.3 Purified Waters|A cleansing flash turns poisoned green water blue.
beam gold 98 smoke,ripple 0 Light 2.4 Divine Intervention|A beam breaks through parting storm clouds.
implosion light 67 runes 0 Light 2.13 Seal of Light|A luminous seal closes a dark portal.
crystals gold 85 beam,ripple 1 Light 5.555555555555555 Healing Obelisk|A golden monument descends and radiates healing.`
	},
	{
		category: "Shadow & void",
		rows: `projectile shadow 46 smoke 0 Shadow 2.636905027673347 Shadow Bolt|A violet rim and black smoke surround a dark projectile.
nova shadow 87 smoke 0 Shadow 2.13 Shadow Nova|A wave of darkness travels across the ground.
vines void 76 runes,smoke 1 Shadow 5.555555555555555 Void Tentacles|Tendrils emerge from a black portal underfoot.
trail soul 55 motes 1 Shadow 4 Soul Drain|A blue-green streak draws the soul out of the body.
burst soul 67 motes,smoke 0 Shadow 2.86 Burst of Souls|Wailing spectral skulls fly from the fallen.
crack jade 66 shards,smoke 0 Shadow 3.66 Raise Skeleton|Green mist rises from cracked earth as bones assemble.
smoke shadow 55 motes 0 Shadow 4.464285714285714 Summon Wraith|Black smoke gathers into a spectral silhouette.
smoke jade 98 beam,crack 0 Shadow 4.464285714285714 Army of the Dead|Columns of green smoke rise across a graveyard.
mist venom 74 - 1 Shadow 5 Death Cloud|A sickly haze hangs close to the ground.
aura shadow 32 smoke 1 Shadow 5 Curse of Weakness|A dark skull appears above the enemy.
runes blood 54 smoke 1 Shadow 5 Death Mark|A crimson and black seal pulses.
wave shadow 76 smoke,sparks 0 Shadow 3.6110260386089577 Nightmare Wave|Red eyes flicker in a wave of black smoke.
portal void 65 motes 1 Shadow 3.5211267605633805 Void Rift|A violet tear draws in the surrounding light.
laser void 78 bolt 1 Shadow 5 Void Beam|A turbulent violet halo surrounds a black laser.
orb shadow 73 - 1 Shadow 2.4390243902439024 Sphere of Darkness|An opaque dark sphere extinguishes torches.
crystals shadow 57 smoke 0 Shadow 5.555555555555555 Shadow Spikes|Spikes emerge from the victim’s own shadow.
runes shadow 53 crack 1 Shadow 5 Pinned Shadow|A shadow is pinned to the ground to halt its owner.
aura shadow 55 smoke 1 Shadow 5 Shadow Double|Black smoke assumes the shape of a duplicate.
trail shadow 46 smoke 0 Shadow 2.0943951023931953 Melt into Shadow|A flattened shadow glides along the ground.
web soul 54 motes 1 Shadow 5 Phantom Chains|Spectral chains drag a soul downward.
projectile bone 56 smoke 0 Shadow 2.467617897147247 Bone Spear|A white streak leaves bone dust in its wake.
wall bone 66 crack 1 Shadow 5.555555555555555 Bone Prison|A cage of ribs rises around the target.
shield bone 57 shards 1 Shadow 2.4390243902439024 Bone Shield|Bone shards whirl around the necromancer.
projectile jade 58 flame,smoke 0 Shadow 2.7144827402844385 Burning Skull|A flying skull explodes in necrotic fire.
leaves shadow 77 smoke 1 Shadow 5 Shadow Ravens|Dark ravens scatter into feathers and smoke.
leaves void 58 - 1 Shadow 5 Vampire’s Swarm|Bats pour out of a vampire’s cloak.
fireflies ash 45 smoke 1 Shadow 5 Rot and Decay|Dark patches and flies gather on the target.
nova void 89 crack 0 Shadow 2.13 Negative Energy|Colors invert as a black shock wave bursts outward.
vines bone 46 crack 1 Shadow 5.555555555555555 Hands of the Dead|Hands reach through the soil to seize ankles.
ripple storm 78 smoke 0 Shadow 1.639344262295082 Banshee’s Cry|Distorted blue-gray sound waves radiate outward.
implosion soul 47 sparks 0 Shadow 2.13 Possession|A spirit enters the chest as the victim’s eyes flash.
shards soul 47 motes 0 Shadow 1.5625 Soul Fracture|An ethereal crystal cracks over the heart.
implosion jade 54 runes 1 Shadow 2.13 Soulstone|A stone absorbs the essence of a defeated foe.
flame void 76 - 1 Shadow 5 Abyssal Flames|Black and violet fire curls upward.
snow ash 74 shards 1 Shadow 5 Ashes of Souls|Black ash and broken souls rain down.
implosion void 66 runes 1 Shadow 2.13 Void Brand|A dark mark collapses after a delay.
slash shadow 68 shards 0 Shadow 1.5104474068533091 Shadow Blades|Blades of shadow dart from the walls.
wind shadow 64 smoke 0 Shadow 2 Dread Presence|Dark streaks flee from a demon’s feet.
orb soul 55 smoke,runes 1 Shadow 2.4390243902439024 Soul Cage|Trapped apparitions circle inside a sphere.
vortex soul 43 smoke 1 Shadow 6 Spectral Noose|Ethereal mist coils into a hanging loop.
smoke shadow 35 - 0 Shadow 4.464285714285714 Veil of Blindness|Black smoke closes around the enemy’s head.
slash jade 77 motes 0 Shadow 1.287348061959674 Soul Scythe|An ethereal scythe sweeps a broad green trail through a soul.
portal shadow 73 smoke 1 Shadow 3.5211267605633805 Shadow Mirror|Monsters emerge through a dark reflective surface.
vortex shadow 78 motes 1 Shadow 6 Shadow Passage|A tunnel of darkness opens for rapid travel.
orb shadow 89 shards,smoke 0 Shadow 2.4390243902439024 Demon Collapse|A demon implodes into a black hole.
rain shadow 76 ripple 1 Shadow 5 Cursed Rain|Black droplets fall in a cursed downpour.
burst jade 78 smoke,shards,crack 0 Shadow 2.86 Sarcophagus Burst|Necrotic energy erupts from a cracking sarcophagus.
vines shadow 45 - 1 Shadow 5.555555555555555 Bind Will|Dark ribbons coil around the head and shoulders.
mist ash 83 smoke 1 Shadow 5 Mist of Oblivion|A dense gray veil drains the surrounding colors.
portal shadow 83 crack 1 Shadow 3.5211267605633805 Abyss Below|A seemingly bottomless black chasm opens underfoot.`
	},
	{
		category: "Barriers & shields",
		rows: `shield blue 55 - 1 Arcane 2.4390243902439024 Arcane Bubble|A translucent blue dome forms a spherical ward.
shield cyan 56 sparks 1 Arcane 2.4390243902439024 Hex Shield|A hexagonal mesh lights up at the impact point.
shield arcane 94 - 1 Arcane 2.4390243902439024 Party Dome|A protective canopy covers the whole party.
shield cyan 45 sparks 1 Arcane 2.4390243902439024 Runic Buckler|A flat disk of runic energy guards the forearm.
shield gold 65 runes,stars 1 Light 2.4390243902439024 Cathedral Ward|Gold light forms a stained glass pattern.
shield fire 67 flame 1 Fire 2.4390243902439024 Flame Barrier|A rotating ring of fire scorches attackers.
shield ice 54 snow 1 Ice 2.4390243902439024 Ice Barrier|A transparent crystal shell covers the wearer.
shield bolt 58 bolt 1 Lightning 2.4390243902439024 Lightning Barrier|Electric arcs crackle across a sphere.
vortex wind 67 leaves 1 Air 6 Wind Barrier|A swirling current deflects arrows.|shieldMode=still
shield water 55 ripple 1 Water 2.4390243902439024 Water Barrier|A liquid surface absorbs incoming blows.
shield shadow 53 smoke 1 Shadow 2.4390243902439024 Shadow Barrier|A dark, smoky shell absorbs light.
shield blood 56 motes 1 Blood 2.4390243902439024 Blood Barrier|A crimson membrane pulses around the target.
shield stone 45 crack 1 Earth 2.4390243902439024 Stone Skin|A cracked rock texture spreads over the skin.
shield ice 45 shards,snow 1 Ice 2.4390243902439024 Ice Armor|Icicles and frost plates cover the shoulders.
shield bone 56 shards 1 Shadow 2.4390243902439024 Bone Armor|Ribs and shields of bone circle the body.
shield wood 54 leaves 1 Nature 2.4390243902439024 Bark Armor|Roots and bark form a protective shell.
aura light 55 stars 1 Light 5 Light Armor|A glowing outline traces a suit of armor.
shield metal 56 stars 1 Light 2.4390243902439024 Spell Reflection|A mirrored barrier sends spells back to their caster.
shield rainbow 55 motes 1 Arcane 2.4390243902439024 Spell Absorption|A ward takes on the color of an absorbed spell.
shield white 47 crack 0 Arcane 2.4390243902439024 Cracking Ward|Bright fissures spread across a weakened dome.
shards cyan 68 sparks 0 Arcane 1.5625 Barrier Shatter|The shield bursts into glowing glasslike shards.
shield mint 54 motes,ripple 0 Arcane 2.4390243902439024 Ward Renewal|The protective mesh closes from the bottom up.|wardRestore=1
shield cyan 56 ripple 0 Arcane 2.4390243902439024 Shield Ripples|Ripples spread across a ward after a projectile hit.
wall wind 76 leaves 1 Air 5.555555555555555 Projectile Wall|A wall of wind blocks ranged attacks.
aura wind 43 - 1 Shadow 5 Invisibility|The silhouette fades into transparent refraction.
burst white 44 motes 0 Arcane 2.86 Fade In|A short flash and falling dust reveal a hidden figure.
leaves leaf 55 smoke 1 Nature 5 Forest Camouflage|The silhouette blends into a cloud of leaves.
shield gold 67 beam 1 Light 2.4390243902439024 Invulnerability|An intense golden shell surrounds the wearer.
aura soul 43 motes 1 Arcane 5 Ghost Form|The silhouette turns translucent blue.
shield lava 56 flame,sparks 1 Fire 2.4390243902439024 Volatile Shell|A fiery shell explodes when destroyed.
shield arcane 66 motes 1 Arcane 2.4390243902439024 Orbiting Shields|Three rotating runic shields each block one blow.
wave cyan 77 ripple 0 Arcane 3.6110260386089577 Repulsion Wave|A defensive pulse pushes attackers away.
shield rose 56 leaves 1 Nature 2.4390243902439024 Petal Shield|Flower petals or feathers gather into a shield.
wall blue 54 shards 1 Arcane 5.555555555555555 Suspended Shots|Projectiles hang in a force field before falling.
laser light 45 motes 1 Arcane 5 Shared Damage|A bright thread links a protector to an ally.
crystals leaf 57 sparks 0 Nature 5.555555555555555 Thorn Counter|Thorns flare with each incoming hit.
aura metal 54 ripple 1 Metal 5 Liquid Metal Armor|A flowing chrome sheen coats the skin.
aura arcane 47 - 1 Arcane 5 Displacement|The silhouette trembles slightly out of alignment.
shield ash 72 - 1 Arcane 2.4390243902439024 Dome of Silence|Colors appear muted inside a silent bubble.
aura amber 42 - 1 Fire 5 Thermal Ward|A faint warm or cool aura resists extreme temperatures.
shield bone 56 leaves,runes 1 Arcane 2.4390243902439024 Flying Library|Books or scrolls orbit as a protective screen.
vortex sand 56 shards 1 Earth 6 Sand Barrier|Whirling sand forms a defensive wall.
shield red 65 runes 1 Arcane 2.4390243902439024 Runic Door Lock|A red lattice appears when someone tries to open the door.
shield blue 66 motes 0 Arcane 2.4390243902439024 Dismiss Barrier|The protective dome contracts to a single point.
shield violet 58 sparks 0 Arcane 2.4390243902439024 Barrier Overload|A flickering ward showers warning sparks.
shield ocean 54 motes 1 Air 2.4390243902439024 Air Pocket|A bubble of air protects the wearer underwater.
aura gold 56 sparks,runes 1 Light 5 Sacred Armor|Holy armor repels darkness with a flash on every hit.
shield cosmos 65 ripple,runes 1 Arcane 2.4390243902439024 Time Barrier|A strike reverses at the point of contact.
smoke ash 56 - 1 Shadow 4.464285714285714 Smoke Cloak|A cloak of smoke conceals the target.
shield light 84 runes,motes 1 Arcane 2.4390243902439024 Camp Ward|A protective seal encircles the campsite.`
	},
	{
		category: "Teleportation",
		rows: `trail arcane 59 sparks 0 Arcane 0.72 Arcane Blink|An energy trail links two brief teleport flashes.
smoke shadow 57 ripple 0 Shadow 4.464285714285714 Shadowstep|Teleportation in a billow of black smoke.
bolt bolt 68 shards,ripple 0 Lightning 0.5194805194805194 Lightning Step|A body dissolves into electricity and reassembles in a flash.
burst fire 68 flame,smoke 0 Fire 2.86 Flame Step|Fire and ash burst from a teleport.
leaves rose 57 stars 0 Nature 2 Petal Step|A cloud of petals or leaves hides the transition.
leaves shadow 67 sparks 0 Shadow 2 Flock Step|Ravens or bats scatter during teleportation.
portal water 56 rain,ripple 0 Water 3.5211267605633805 Pool Step|The traveler sinks into one puddle and emerges from another.
portal stone 57 shards,crack 0 Earth 3.5211267605633805 Stone Step|Stone splinters as the traveler dives into solid rock.
portal blue 76 runes 1 Arcane 3.5211267605633805 Town Portal|A rotating oval of runes opens a way back to town.
portal cosmos 87 sparks,crack 1 Cosmos 3.5211267605633805 Dimensional Tear|The air splits along sparking edges.
portal arcane 65 motes 1 Arcane 3.5211267605633805 Arcane Gateway|A deep, swirling surface draws dust inward.
portal lava 77 flame,sparks,smoke 1 Fire 3.5211267605633805 Infernal Gateway|An arch of fire showers embers and black smoke.
portal rainbow 65 motes,stars,smoke 1 Nature 3.5211267605633805 Faerie Gateway|Bright mist glitters with rainbow pollen.
portal void 76 crack 1 Shadow 3.5211267605633805 Void Gateway|A black and violet fracture opens in space.
portal arcane 78 ripple 0 Arcane 3.5211267605633805 Portal Collapse|The gateway snaps inward and releases a gust.
portal violet 68 sparks,shards 1 Arcane 3.5211267605633805 Unstable Portal|A flickering gateway ejects sparks and debris.
portal arcane 56 ripple 0 Arcane 3.5211267605633805 Portal Crossing|A flash distorts the passing silhouette.
runes arcane 65 motes 1 Arcane 3.7 Summoning Circle|Runes draw themselves across the ground.
beam lava 88 crack,flame,smoke 0 Shadow 2.026833970057931 Summon Demon|Flames and sulfurous smoke rise from fractured earth.
beam gold 88 leaves,stars 0 Light 2.026833970057931 Summon Angel|A golden pillar descends in a burst of feathers.
implosion fire 67 flame,sparks 0 Fire 2.13 Call Fire Elemental|Flames gather into a living silhouette.
fountain water 76 ripple 0 Water 2.4 Call Water Elemental|A column of water rises from the ground.
implosion stone 76 shards 0 Earth 2.13 Call Earth Elemental|Floating rocks assemble in midair.
vortex wind 76 motes 0 Air 3.6 Call Air Elemental|A whirlwind gathers into a living form.
burst mint 35 sparks 0 Arcane 2.86 Call Familiar|A small flash of sparks announces a magical companion.
dust light 65 runes,stars 0 Arcane 1.7543859649122808 Call Mount|A flash underfoot draws dust into the shape of a mount.
trail cyan 56 sparks 0 Arcane 2.0943951023931953 Dismiss Summon|A stream of sparks returns to the caster.
smoke pink 56 stars 0 Arcane 4.464285714285714 Polymorph|A comic puff of smoke and stars marks a change into a sheep or frog.
burst pink 57 smoke 0 Arcane 2.86 Undo Polymorph|A flash disperses the smoke as the original form returns.
wave blood 77 smoke,bolt 0 Nature 3.6110260386089577 Werewolf Shift|Blood mist, tearing energy and gusts of wind surround the change.
vortex jade 66 leaves,beam 0 Nature 3.6 Druid Shift|Leaves and green light whirl into a bear or wolf form.
mist blood 66 leaves 0 Blood 2.4 Vampire Shift|A cloud of red mist and bats replaces the body.
wave fire 98 flame,smoke 0 Fire 3.6110260386089577 Dragon Shift|A powerful wave of fire casts an expanding shadow.
burst red 88 smoke,flame 0 Shadow 2.86 Demon Shift|Wings emerge from a red and black explosion.
aura soul 65 beam,motes 1 Cosmos 5 Astral Shift|A luminous soul separates from its body.
trail cosmos 68 stars 0 Arcane 2.0943951023931953 Trade Places|An energy ribbon links two figures as they swap positions.
implosion violet 57 motes 0 Arcane 2.13 Arcane Pull|A magic chain or streak draws the target inward.
aura blue 66 runes,beam 0 Arcane 2.4 Recall|Spinning rings lift a traveler back to a checkpoint.
sparks arcane 68 shards,runes 0 Arcane 0.92 Broken Teleport|The teleport circle breaks into erratic sparks.
runes cyan 55 beam 1 Arcane 5 Waypoint Awakening|A dormant travel stone comes to life.
portal metal 65 ripple 1 Arcane 3.5211267605633805 Mirror Gate|The traveler passes through a rippling mirror.
portal cosmos 35 stars 1 Arcane 3.5211267605633805 Pocket Dimension|A small rift opens to retrieve a stored item.
web gold 46 stars 0 Arcane 2.4 Materialize Item|Golden lines assemble an object out of thin air.
shards violet 56 stars 0 Arcane 1.5625 Pixel Dissolve|The form scatters into luminous cubes or pixels.
smoke ash 48 shards 0 Shadow 4.464285714285714 Assassin’s Escape|Smoke clears to reveal a falling piece of wood.
wall wind 56 ripple 0 Arcane 5.555555555555555 Phase Walk|A wall ripples as the traveler passes through it.
mist soul 84 beam 1 Shadow 5 Ghost Ship|A spectral ship emerges from dense fog.
eclipse amber 87 runes,beam 0 Cosmos 2.4 Ritual of Hours|Shadows and light race through a change of time.
slash metal 47 sparks 0 Arcane 1.4251895874333422 Weapon Shift|A flash turns a sword into a whip or axe.
implosion light 78 beam,stars 0 Arcane 2.13 Fusion|Two streams of light spiral into a single being.`
	}
];
//#endregion
//#region src/catalog/legacyEvents.js
const eventsCategories = [{
	category: "Status effects & auras",
	rows: `flame fire 45 - 1 Fire 5 Burning|Small flames and smoke cling to the body.
rain blood 33 - 1 Blood 5 Bleeding|Red drops and streaks fall at regular intervals.
mist venom 44 motes 1 Poison 5 Poisoned|Green bubbles rise through toxic haze.
crystals ice 53 smoke 1 Ice 5.555555555555555 Frozen|A thick layer of ice releases cold vapor.
aura ice 32 snow 1 Ice 5 Chilled|A light blue tint and thin frost edge the silhouette.
sparks bolt 36 bolt 1 Lightning 4 Shocked|Sparks jump unpredictably across the body.
bolt gold 38 sparks 1 Lightning 2.0779220779220777 Paralysis|Yellow-white arcs lock the body in place.
stars gold 35 - 1 Arcane 4 Stunned|Stars or a ring of sparks whirl overhead.
vortex violet 34 - 1 Arcane 6 Disoriented|A violet spiral turns above the head.
smoke shadow 33 sparks 1 Shadow 4.464285714285714 Blinded|Smoke or a sharp glare blocks vision.
aura void 36 smoke 1 Shadow 5 Fear|A ghostly violet skull trails trembling dark streaks.
motes pink 34 stars 1 Arcane 5 Charmed|Pink sparks and hearts drift upward.
runes ash 32 - 1 Arcane 5 Silenced|A crossed rune or sealed ring covers the mouth.
aura blue 32 motes 1 Arcane 5 Slowed|Heavy blue streaks fall around the legs.
vines wood 43 runes 1 Nature 5.555555555555555 Rooted|Roots, ice or runes hold the feet in place.
trail wind 58 motes 1 Arcane 4 Haste|Afterimages and wind trails follow the runner.
smoke red 57 sparks 1 Arcane 4.464285714285714 Berserk|Red vapor, glowing eyes and embers signal a frenzy.
heal mint 43 sparks 1 Light 2.3 Health Recovery|Green sparks and small crosses rise slowly.
motes blue 44 - 1 Arcane 5 Mana Recovery|Blue motes of energy drift upward.
aura fire 45 sparks 1 Arcane 5 Attack Boost|Red and orange chevrons rise through an aura.
aura gold 44 runes 1 Metal 5 Defense Boost|Golden plates pulse around the wearer.
aura violet 43 smoke 1 Shadow 5 Weakened|Gray and violet streaks sink toward the ground.
runes metal 45 shards,smoke 1 Metal 5 Armor Break|A cracked shield sheds dust.
runes shadow 44 flame 1 Shadow 5 Cursed|A dark circle and small black flames form underfoot.
fireflies venom 34 smoke 1 Poison 5 Diseased|Flies gather in a putrid green haze.
motes violet 32 - 1 Arcane 5 Asleep|Bubbles and lazy violet sparks drift overhead.
aura red 47 ripple 1 Arcane 5 Taunt|Red lines pulse in a sign of anger.
implosion blood 35 motes 1 Blood 2.13 Lifesteal|Red motes return to the attacker after each blow.
rain water 43 - 1 Water 5 Soaked|Water drips from the entire body.
rain shadow 34 stars 1 Water 5 Oiled|A dark gloss sheds drops of black oil.
runes red 34 - 1 Arcane 5 Marked Target|A rotating reticle or rune singles out the target.
ripple light 74 motes 1 Light 1.639344262295082 Paladin’s Aura|A soft circle of light surrounds the party’s feet.
mist shadow 54 smoke 1 Shadow 5 Death Knight’s Aura|Black vapors crawl underfoot.
aura fire 55 sparks 1 Fire 5 Fire Aura|Heat ripples and glowing embers rise.
mist ice 54 snow 1 Ice 5 Frost Aura|White vapor settles low around the body.
wind wind 55 motes 1 Air 5 Speed Aura|Light gusts spin close to the ground.
motes gold 43 stars 1 Light 5 Royal Aura|Faint gold dust surrounds a charismatic hero.
smoke white 32 rain 1 Air 4.464285714285714 Exhaustion|Heavy breaths turn to vapor as sweat falls.
mist red 56 ripple 1 Blood 5 Critical Health|Red veins and mist pulse around the body.
runes light 23 stars 1 Light 5 Death Ward|A small luminous angel or rune hovers near the heart.
orb cyan 46 motes 1 Arcane 2.4390243902439024 Elemental Charges|One to five spheres orbit the wearer.
trail white 37 - 1 Air 4 Winged Boots|Winglike streaks trail from the ankles.
aura rainbow 43 stars 1 Arcane 5 Magic Resistance|A pearly iridescence covers the skin.
runes fire 34 sparks 1 Fire 5 Elemental Weakness|A glowing symbol marks vulnerability to fire or ice.
shield shadow 32 - 1 Shadow 2.4390243902439024 Stealth|A thin edge of shadow outlines a darkened figure.
aura white 42 - 1 Metal 5 Counter Stance|A calm white aura signals readiness to strike back.
motes amber 33 smoke 1 Arcane 5 Intoxication|Bubbles rise through gently swaying vapors.
aura red 45 smoke 1 Fire 5 Overheated Gear|Weapons or armor glow red and vent steam.
implosion cyan 54 motes 1 Arcane 2.13 Channeling|Motes flow continuously from the surroundings to the caster.
burst light 33 motes 0 Arcane 2.86 Buff Expiry|A soft flash releases falling particles.`
}, {
	category: "Ultimates, bosses & loot",
	rows: `slash light 99 crack,smoke,beam 0 Cosmos 1.5179238446112504 Sky Splitter|A colossal slash parts the clouds and tears the ground.
nova cosmos 99 beam,sparks,stars 0 Cosmos 3.1 Arena Supernova|Light drains from the arena before a colossal explosion.
meteor light 99 shards,sparks 0 Metal 2.1476496554829643 Rain of a Thousand Swords|Glowing blades fill the sky and fall in a volley.
beam light 98 runes,stars,ripple 0 Light 4.5 Cathedral of Light|Giant columns of light rise across the battlefield.
eclipse void 99 rain,shards,flame 0 Shadow 4.5 Doom Eclipse|A black disk darkens the sky as meteors fall.
fountain lava 99 crack,flame,smoke 0 Fire 4.5 Volcano Awakening|The arena fractures into dozens of lava geysers.
wave ice 98 snow,shards,crack 0 Ice 3.6110260386089577 Ice Age|A wall of extreme cold freezes the entire area.
bolt storm 99 sparks,rain,ripple 0 Lightning 3.116883116883117 Wrath of the Storm|Giant lightning strikes converge at the center.
meteor gold 99 beam,crack,stars 0 Light 1.6636127458883856 Last Judgment|A giant luminous sword falls from the heavens.
crack void 99 shards,bolt,smoke 0 Cosmos 3.66 Fractured Arena|The arena cracks like a mirror to reveal the void.
wave shadow 99 smoke,motes 0 Shadow 3.6110260386089577 Shadow Legion|Spectral warriors charge through a wave of smoke.
heal jade 98 leaves,beam,stars 0 Nature 2.3 World Reborn|Greenery, flowers and golden rays revive the party.
wave lava 99 flame,sparks,smoke 0 Fire 3.6110260386089577 Dragon Apocalypse|A colossal dragon sweeps past in a torrent of fire.
slash white 99 bolt,sparks,shards 0 Arcane 1.5882711236920386 Thousand Cuts in Stilled Time|Color drains away as countless cuts flash at once.
orb void 99 crack,shards,bolt 0 Cosmos 2.4390243902439024 Abyssal Black Hole|A vast gravity vortex tears up the terrain.
ripple wind 99 crack,smoke 0 Air 1.639344262295082 Boss Roar|Repeated sound rings distort the view.
nova violet 88 sparks,runes 0 Arcane 2.13 Second Phase|An aura erupts as the lighting and surrounding particles change.
burst red 89 flame,ripple 0 Fire 2.86 Boss Enrage|A violent red burst ignites the boss’s eyes.
ripple red 74 runes 0 Arcane 1.639344262295082 Area Warning|A red circle fills on the ground before an area attack.
trail red 75 - 0 Arcane 2.0943951023931953 Line Warning|A red path with arrows marks the strike direction.
wave red 75 - 0 Arcane 3.6110260386089577 Cone Warning|An expanding fan marks the danger zone.
runes red 57 sparks 0 Arcane 2.4 Unblockable Warning|A sharp red flash and rune appear above the boss.
sparks gold 35 stars 0 Light 0.7751937984496123 Parry Window|A gold or blue glint flashes on the enemy’s weapon.
smoke soul 32 - 0 Shadow 4.464285714285714 Enemy Defeat|A faint wisp of energy escapes.
dust ash 56 smoke,sparks 0 Fire 1.7543859649122808 Death by Fire|The body turns to ash and scatters in the wind.
shards ice 58 snow 0 Ice 1.5625 Death by Frost|The frozen body shatters into ice crystals.
motes light 56 stars 0 Light 2.4 Disintegration|A body dissolves into rising points of light.
implosion lava 78 flame,smoke 0 Shadow 2.13 Demon’s End|Fire and sulfur collapse inward.
shards bone 56 motes 0 Shadow 1.5625 Undead Defeat|Blue eye light fades as bones crumble.
nova soul 99 beam,stars,shards 0 Shadow 2.13 Boss Finale|A series of internal flashes ends in an explosion of souls.
beam white 64 smoke,motes 0 Shadow 2.4 Player Defeat|Colors fade as a soul rises and dust settles.
beam gold 88 runes,ripple,sparks 0 Light 2.026833970057931 Level Up|A golden pillar, spinning runes and a wave of energy mark a new level.
burst cyan 57 sparks,stars 0 Arcane 2.86 Skill Unlocked|Sparks burst from a book or skill tree.
beam blue 42 - 1 Light 5 Common and Rare Loot|A subtle white or blue beam marks a dropped item.
beam violet 55 motes 1 Arcane 5 Epic Loot|A violet pillar pulses with floating motes.
beam amber 76 sparks,ripple 1 Light 5 Legendary Loot|A golden-orange beam erupts as the item lands.
trail gold 35 stars 0 Light 2.0943951023931953 Item Pickup|A small flash sends a streak toward the player.
dust amber 45 motes 0 Light 1.7543859649122808 Open Chest|Dust and warm light pour out of a chest.
fountain gold 77 beam,sparks,runes 0 Light 2.4 Legendary Chest|A seal breaks in a shower of sparks and shafts of light.
orb cyan 35 motes 0 Arcane 2.3255813953488373 Experience Orbs|Glowing spheres arc toward the player.
flame amber 66 ripple 1 Fire 5 Checkpoint Bonfire|A bonfire catches with a powerful heat wave.|hearthFuel=bed
motes gold 68 beam 0 Arcane 2.4 Fast Travel|The traveler dissolves into a stream of golden particles.
trail wind 64 stars 1 Air 4 Guiding Wind|A fine ribbon of wind or light points the way.
stars white 22 - 1 Light 4 Collectible Glint|A subtle glint periodically highlights an item.
ripple cyan 76 motes 1 Arcane 1.639344262295082 Hunter’s Scan|A pulse reveals tracks and enemies.
burst gold 66 stars,motes 0 Light 2.86 Quest Complete|Golden motes flare in celebration.
sparks gold 57 runes 0 Light 0.92 Upgrade Success|Gold sparks and runes burst from the forge.
smoke ash 46 sparks 0 Fire 4.464285714285714 Upgrade Failure|Black smoke and sputtering sparks mark a failed upgrade.
wind light 63 motes 0 Light 2 Location Discovered|Pollen drifts by as the horizon brightens.
nova light 99 beam,ripple,stars 0 Light 3.1 Artifact Destroyed|A vast wave of light cleanses the land as the dark artifact breaks.`
}];
//#endregion
//#region src/catalog/legacy.js
const groups = [
	...worldCategories,
	...combatCategories,
	...elementsCategories,
	...magicCategories,
	...eventsCategories
];
const categories$1 = groups.map((group) => group.category);
const palettes = {
	gold: "dc7317 ffc52b fffff1",
	light: "e0aa53 fff095 ffffff",
	fire: "ee3412 ff9317 fff6a1",
	lava: "600a0b f54007 ffa616",
	ice: "3977cc 76e1ff f9fffa",
	water: "1773ce 23c7fa e6ffff",
	wind: "4f96b7 bae9ee ffffff",
	bolt: "424af5 6dcdff ffffff",
	storm: "262553 8583cb e5f6ff",
	earth: "583528 a47749 f0c78a",
	stone: "504a46 908780 e7d6b7",
	sand: "b17d45 ecbc71 ffe4ae",
	wood: "6a351c b36d2e fcbe69",
	leaf: "297439 84c927 e9ff66",
	mint: "008471 46e99c d2ffef",
	acid: "588a08 abf90d fcff8c",
	venom: "29480f 6dd020 c5ff59",
	rose: "a51842 f04b7c ffc7b8",
	blood: "46050d a40e18 f94b47",
	red: "980b1c ff3523 ffb976",
	shadow: "181524 592385 bc7eff",
	void: "0d0915 351769 9258ee",
	arcane: "6831de c25bff ffcaff",
	cosmos: "37238e 6952ef fca7ff",
	soul: "16758d 52fcdc e0ffff",
	metal: "536482 acc9d8 ffffff",
	white: "9dbac9 e8f7ff ffffff",
	bone: "83777a d8bb93 fff4de",
	ash: "27232b 6d6770 b4a99e",
	amber: "ae3a0d f69220 ffef95",
	cyan: "02719b 07e3ef edffff",
	ocean: "073a78 009ea7 afffe8",
	jade: "115638 14ae68 b3ff78",
	blue: "2320b5 3886ff a5f8ff",
	violet: "5212a9 9855fa eeb5ff",
	pink: "cc338f fd81c0 ffeaff",
	rainbow: "ff4545 fddb3b 42e7fb",
	colliding: "0e184b 4270ff ddfbff"
};
const scale = [
	0,
	.55,
	.68,
	.8,
	.9,
	1,
	1.05,
	1.12,
	1.2,
	1.25
];
const paletteColors = Object.fromEntries(Object.entries(palettes).map(([name, value]) => [name, value.split(" ").map((c) => "#" + c)]));
const extraFields = /* @__PURE__ */ new Set([
	"fieryFilm",
	"hearthCandle",
	"hearthFuel",
	"hotGlow",
	"phases",
	"shieldMode",
	"sink",
	"wardRestore",
	"whirlpoolRig"
]);
function decodePreset(line, id, cat) {
	const [recipe, name, extras] = line.split("|");
	const [kind, palette, levels, layers, loopFlag, element, duration, ...words] = recipe.split(" ");
	const size = scale[levels[0]];
	const entry = {
		id,
		name,
		short: words.join(" "),
		cat,
		kind,
		colors: paletteColors[palette].slice(),
		size,
		energy: .375 + .125 * Number(levels[1]),
		mods: layers === "-" ? [] : layers.split(","),
		loop: loopFlag === "1",
		element,
		duration: Number(duration),
		scaleTag: size <= .8 ? "small" : size >= 1.12 ? "epic" : "medium",
		inspiration: "Originals",
		...legacyOverrides[id]
	};
	if (extras) for (const pair of extras.split(",")) {
		const eq = pair.indexOf("="), k = pair.slice(0, eq), v = pair.slice(eq + 1);
		if (eq < 1 || !extraFields.has(k)) throw Error("Unknown extra field on preset " + id + ": " + k);
		if (k === "phases") entry.phases = v.split(";").map((p) => {
			const [t, l] = p.split(":");
			return [Number(t), l];
		});
		else if (k === "sink") entry.sink = Number(v);
		else entry[k] = v === "1" ? true : v;
	}
	return entry;
}
const effects$1 = [];
for (const [cat, group] of groups.entries()) {
	const rows = group.rows.split("\n");
	if (rows.length !== 50) throw Error("Expected 50 original presets for " + group.category);
	for (const line of rows) effects$1.push(decodePreset(line, effects$1.length + 1, cat));
}
//#endregion
//#region src/core/slug.js
const slug = (text) => String(text).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/×/g, "x").replace(/[’'`]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
//#endregion
//#region src/catalog/collection.js
const shelves = registeredPacks.filter((p) => p.catalog);
[...categories$1, ...shelves.flatMap((p) => (p.categories ?? [p]).map((c) => c.label))];
const categoryKeys = [...categories$1.map(slug), ...shelves.flatMap((p) => p.categories ? p.categories.map((c) => c.key) : [slug(p.label)])];
const categoryIndex = new Map(categoryKeys.map((key, i) => [key, i]));
const origin = /* @__PURE__ */ new Map();
const from = (key, list) => {
	for (const e of list) origin.set(e, key);
	return list;
};
const builtins = [...from("classic", effects$1), ...shelves.flatMap((p) => from(p.key, p.catalog()))];
const effects = [...builtins, ...from("custom", customEffects(builtins))];
for (const e of effects) {
	if (typeof e.cat === "string") {
		if (!categoryIndex.has(e.cat)) throw Error("#" + e.id + ": unknown category " + e.cat);
		e.cat = categoryIndex.get(e.cat);
	}
	const d = kindOf(e.kind);
	d.normalize?.(e);
	if (d.defaults) for (const [key, value] of Object.entries(d.defaults)) e[key] ??= value;
}
const byId = new Map(effects.map((e) => [e.id, e]));
const packKeyOf = (e) => origin.get(byId.get(e.id));
const seenKeys = /* @__PURE__ */ new Map();
const keyIndex = /* @__PURE__ */ new Map();
const idKeys = /* @__PURE__ */ new Map();
for (const e of effects) {
	const base = packKeyOf(e) + ":" + slug(e.short), n = (seenKeys.get(base) ?? 0) + 1;
	seenKeys.set(base, n);
	const k = n === 1 ? base : base + "-" + n;
	keyIndex.set(k, e.id);
	idKeys.set(e.id, k);
}
const idOfKey = (key) => keyIndex.get(key);
const keyOfId = (id) => idKeys.get(id);
for (const [reaction, { key, kind, defaults }] of Object.entries(reactions)) {
	const record = byId.get(idOfKey(key));
	if (record?.kind !== kind) throw Error("Missing reaction source " + key);
	Object.assign(record, {
		surfaceResponse: reaction,
		mods: []
	}, defaults);
}
allKinds().find((d) => d.controls?.patterns)?.controls.patterns;
//#endregion
//#region src/engine/looks.js
const optical = {
	resolve: .94,
	lensBlur: .76,
	air: .72,
	fringe: 0,
	softness: 0,
	facets: 0
};
const cartoon = {
	...optical,
	resolve: .78,
	lensBlur: .12,
	air: 0,
	bloom: .04,
	heat: 0,
	exposure: 1,
	lightingPower: 1,
	saturation: 1.1,
	contrast: 1.02,
	outline: 1,
	levels: 5,
	vignette: .2
};
const looks = {
	cinematic: {
		...optical,
		fringe: .17,
		bloom: .75,
		heat: 1,
		exposure: 1,
		lightingPower: 1,
		saturation: 1,
		contrast: 1,
		outline: 0,
		levels: 6,
		vignette: 1
	},
	natural: {
		...optical,
		lensBlur: .48,
		air: .28,
		softness: .21,
		bloom: .12,
		heat: .28,
		exposure: 1.07,
		lightingPower: 1,
		saturation: .91,
		contrast: .97,
		outline: 0,
		levels: 8,
		vignette: .64
	},
	stylized: {
		...optical,
		lensBlur: .31,
		air: 0,
		facets: .28,
		bloom: .24,
		heat: .45,
		exposure: 1,
		lightingPower: 1,
		saturation: 1.16,
		contrast: 1.06,
		outline: 1,
		levels: 7,
		vignette: .48
	},
	ink: {
		...optical,
		resolve: .89,
		lensBlur: .54,
		air: .52,
		fringe: .13,
		bloom: .62,
		heat: .31,
		exposure: 1,
		lightingPower: 1.04,
		saturation: 1.1,
		contrast: 1.04,
		outline: .9,
		levels: 6,
		vignette: .73
	},
	cartoon: { ...cartoon },
	toon: { ...cartoon }
};
Object.keys(looks.cinematic);
//#endregion
//#region src/core/document/state.js
const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const base = {
	viewMode: reduced ? "normal" : "cinema",
	shot: "auto",
	shake: reduced ? 0 : .54,
	travel: .74,
	smoothing: .68,
	cadence: "auto",
	cameraCadence: "native",
	hz: 0,
	lod: "auto",
	style: "cinematic",
	bloom: .75,
	heat: 1,
	exposure: 1,
	lightingPower: 1,
	wind: 2.4,
	direction: 72,
	gusts: .28,
	quality: "auto",
	mood: "night",
	platform: false,
	...looks.cinematic,
	looks: {}
};
const defaults = {
	girth: 1,
	stretch: 1,
	volume: 1,
	parallax: 1,
	density: 1,
	scale: 1,
	rate: 1,
	turbulence: 1,
	height: 0,
	main: true
};
const stateFor = (record) => ({
	...base,
	...defaults,
	...record,
	seed: record.seed ?? record.id,
	repeat: record.loop,
	mods: [...record.mods ?? []],
	colors: [...record.colors ?? []]
});
const volleyRanges = {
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
({ ...reactionRanges }), { ...controlsOf({ kind: "volley" }).ranges ?? volleyRanges };
//#endregion
export { byId, createVFX, ensureKinds, isKindLoaded, keyOfId, planPaths, stateFor };
