/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/packs/vault/score.js
const impacts = {
	1: "impact",
	2: "cut",
	3: "blast",
	4: "cut",
	5: "wave",
	8: "cut",
	9: "impact",
	14: "cut",
	17: "wave",
	18: "quake",
	22: "cut",
	23: "impact",
	25: "cut",
	26: "blast",
	33: "impact",
	35: "impact",
	36: "quake",
	37: "wave",
	40: "impact",
	41: "blast",
	42: "cut",
	43: "impact",
	44: "cut",
	45: "quake",
	46: "cut",
	47: "splash",
	48: "cut",
	49: "impact",
	50: "quake",
	51: "cut",
	52: "wave",
	54: "impact",
	57: "quake",
	61: "blast",
	65: "impact",
	69: "quake",
	73: "blast",
	74: "impact",
	78: "blast",
	79: "impact",
	80: "quake",
	81: "impact",
	82: "cut",
	83: "impact",
	85: "quake",
	88: "wave",
	89: "wave",
	91: "blast",
	92: "cut",
	96: "wave",
	97: "blast"
};
const scores = `52 Chain lift|Crown rise|Points fold|Oath seal
55 Hooks|Tension|Seal lock|Recoil
56 Twin vessels|Knot|Thread break|Loose ends
42 Anchor rise|Charge|Lightning|Ground current
53 Shackles|First lock|Second lock|Escape
53 Undertow|Cast|Hook set|Haul
62 Shackles|Vine climb|Bloom|Pollen
50 Near bank|Crossing|Far bank|Return
60 Threads|Stitching|Cut|Knot
54 Coils|Venom run|Jaw snap|Drain
49 Sun shower|Filling|Overflow|Last drops
43 Binding|Pages open|Constellation|Orbit
68 Plates|First beat|Second beat|Guard
50 Centre|Right swing|Crossing|Left swing
56 Reflection|Blade advance|Shatter|Glass fall
44 Censer|Smoke|Lids open|Gaze
38 Torch|Ignition|Fire circle|Embers
25 Bell|Backswing|Strike|Resonance
52 Signet|Descent|Stamp|Imprint
57 Stone seed|Root split|Branches|Flower
50 Midnight|Quarter turn|Noon|Return
49 Sand fall|Inversion|Turnover|Rising sand
63 Dial|Hand sweep|Escape|Spiral
81 Frost|Suspension|Release|Ice fall
50 Pendulums|Fanning|Crossing|Return
49 Sword rise|Cut|Reversal|Afterimages
41 Twin clocks|Charge|Arc transfer|Hand exchange
50 Engage|Index|Pawl strike|Reset
50 Suspension|Past poses|Crossing|Return
58 Sundial|Scan|Zenith|Shadow
59 Key|Insertion|Turn|Doors open
60 Two pans|Coin flight|Balance tips|Settle
75 Beam|Contact|Prism|Fan
36 Coffer|Latch|Lid release|Jewel rise
50 Shell|Rising jet|Pearl crest|Ebb
45 Arch|Conduction|Discharge|Afterglow
48 Slabs|Separation|Breach|Shaft
56 Dies|Compression|Strike|Minted coins
67 Horn|Pour|Seed fall|Sprouting
57 Enclosure|Hinges|Ice steps|Ascent
43 Anvil|Downstroke|Contact|Tempered blade
54 Axe spin|Descent|Ground strike|Heat wave
78 Bow|Draw|Arrow strike|Slipstream
47 Thorn ring|Lunge|Piercing|Barbs close
42 Buckler|Incident ray|Deflection|Crescent
67 Horizontal blade|Turn|Cleave|Divided seal
43 Mist|Sickle sweep|Cut|Veil parts
32 Pool|Trident rise|Surface break|Three crests
48 Handle|Travelling bend|Crack|Discharge
55 Paired blades|Approach|Hilt lock|Counterturn
76 Ramparts|Sliding walls|Path opens|Fortress
57 Corners|Draw in|Snare lock|Captured gem
56 Foam|Pillars rise|Crests meet|Passage
50 Mirrors|First pass|Reflection|Last mirror
53 Bars|Compression|Arc capture|Discharge
50 Roots|Ascent|Canopy|Descent
55 First step|Slabs rise|Crossing|Last step
53 Gate|Free fall|Impact|Ember bed
57 Steps|Lift|Spiral|Vortex
50 Helix|Rise|Crest|Circulation
63 Weighing|Dark stone|Light prevails|Equilibrium
43 Seal|Stroke|Cancellation|Sectors scatter
57 Scroll|First stroke|Signature|Ink sets
52 Stems|Leaf growth|Laurels meet|Star pulse
82 Sockets|Disc flight|Final lock|Seven lights
36 Tablets|Crack|Split|Letters fall
55 Light fan|Focus|Single ray|Mercy
62 Orbits|Inward flow|Accord|Ring
50 Diamond|Look right|Blink|Look left
67 Weights|Falling stones|Lever|Shield rise
50 Poles|Orbit|Alignment|Return
46 Dawn|Sunrise|Horizon|Rays open
49 Approach|Occultation|Crescent|Egress
49 Stars|Arrowhead|Thunder|Scorch
54 Frozen pair|Orbit|Collision|Ice fragments
50 Anchor|Flood|High tide|Ebb
50 Rigging|Gust|Full sail|Wake
61 Starlight|Cup fills|Five points|Radiance
56 Entry|Shell loss|Impact|Hot crater
61 Zodiac|Slide|Axis lock|Orbit
75 Gem|Fangs rise|Bite|Poison
64 Frost line|Crystals|Wall joins|Glint
56 Web|Falling drop|Capture|Rebound
55 Steel plate|Closing jaws|Clamp|Tempering
52 Lenses|Track|Focus|Refraction
39 Fault|Fracture|Venting|Cinders
67 Buds|Thorn cage|Open petals|Bloom
57 Dark core|Contraction|Seal|Lock
46 Crosswind|Vents|Turn|Updraft
67 Anchor|Descent|Submersion|Whirlpool
54 Foundation|Pillars|Throne|Crowning
61 Standards|Wind|Lightning|Aftershock
73 Spiral arms|Draw in|Blade charge|Edge glow
53 Closed eye|Crystal crown|Awakening|Gaze
56 Vortex|Petals|Rose opens|Rune
52 Foundation|Tiers rise|Monument|Rotation
62 Twin rings|Rings split|Wings spread|Glide
45 Furnace|Hammer swing|Forge|Fire crown
58 Pillars|Arches|Keystone|Passage
61 Standards|Sword turn|Investiture|Radiance`.split("\n").map((line) => {
	return {
		pivot: Number(line.slice(0, 2)) / 100,
		titles: line.slice(3).split("|")
	};
});
const focusOf = (k) => scores[k].pivot;
const vaultHits = Object.fromEntries(Object.entries(impacts).map(([k, type]) => [k, [focusOf(k), type]]));
function vaultPhases(k, loop) {
	if (k === 32) return void 0;
	const p = focusOf(k);
	return (loop ? [
		0,
		.25,
		.5,
		.75
	] : [
		0,
		p * .45,
		p,
		p + (1 - p) * .51
	]).map((at, i) => [at, scores[k].titles[i]]);
}
//#endregion
export { vaultHits as n, vaultPhases as r, focusOf as t };
