/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/packs/gesture/catalog.js
function gestureCatalog() {
	const ink = {
		s: ["Light", "3f172c fcb343 fffad5"],
		v: ["Arcane", "210d4e a352f5 86ffeb"],
		b: ["Lightning", "0c1a68 369bff ffffcd"],
		a: ["Air", "203555 49cdc9 d9fff6"],
		w: ["Water", "121948 048fde b9fcff"],
		f: ["Fire", "640800 f45711 fff784"],
		n: ["Nature", "104339 38d482 eff772"],
		k: ["Blood", "29031b e41e43 ffd199"],
		m: ["Metal", "141c2b 889ec1 fef3e6"],
		d: ["Shadow", "110117 7321aa ff438b"],
		c: ["Cosmos", "141a52 7348f9 52f8ff"],
		i: ["Ice", "0b2a57 42b2e9 e4fcff"]
	};
	const scores = `
Dawn Riposte|s 2.4 spark slash wings spark
Bamboo Whisper|n 3.8 field stalk fan leaves
Falcon Dive|a 2.6 feathers wings spiral crash
Moon Mirror|w 3.9 lake arc mirrors drops
Weightless Pulse|v 4.7 cage orbit bloom flare
Crimson Reversal|k 2.9 wound ribbon claws cracks
Flickering Flash|b 2.2 spark dash zigzag stars
Inner Eye Seal|d 4.3 eye glyphs chains ash
Northern Edge|i 3.1 lake slash stalagmites shards
Crane's Final Flight|s 4.2 feathers fan wings leaves
Ember Palm Rhythm|f 2.9 spark fist wave blast
Lightning Braid|b 3.7 storm braid column forks
Frozen Curtain|i 4.4 field wall mirrors shards
Seven Seals|v 4.9 circle glyphs spiral stars
Scarlet Web|k 3.1 wound threads cage drops
Silent Boil|w 3.8 lake column braid mist
Star Hunter|c 4.5 eye lance arrows stars
Paper Kite Shadow|d 3.5 ink fan dash ash
Iron Dust Edge|m 3.8 field sword spiral sparks
Fire Carousel|f 4.1 circle orbit claws blast
Lotus Prison|n 5.2 lake bloom cage leaves
Velocity Tunnel|a 2.3 storm dash orbit mist
Bell Strike|s 3.4 circle fist reverberate flare
Double Helix|v 3.6 twin braid crossing stars
Needle Wheel|m 3.5 circle arrows orbit shards
Lantern Fish Dance|w 4.5 lake fish ribbon drops
Pixel Scatter|c 3.1 eye mirrors wall shards
Brush Frenzy|k 2.7 ink zigzag slash drops
Pale Rose|i 4.4 wound bloom stalk shards
Sky Breach|b 3.4 storm column lance crash
Inverted Cascade|w 3.9 field wave column drops
Memory Splinter|c 4.6 twin mirrors eye stars
Viper's Coil|n 4.1 field spiral chains leaves
Tunnel Ignition|f 2.6 storm lance dash sparks
Ash Fan|d 3.1 ink fan reverberate ash
Sky Fang|i 2.9 spark lance stalagmites cracks
Constellation Fall|c 4.7 circle stars rain crash
Demon Sickle|k 3.2 wound arc threads ash
Clock Fracture|v 4.1 eye clock crossing shards
Second Impact Echo|s 2.8 twin fist dash sparks
Underground Thunder|b 3.6 field zigzag stalagmites forks
Scroll Unfurling|m 4.2 ink wall glyphs sparks
Shadow Hop|d 2.6 twin dash mirrors mist
Spring Eddy|n 4.2 feathers spiral bloom leaves
Glass Cage|i 4.3 cage mirrors threads shards
Blazing Mill|f 3.3 circle crossing fan ash
Zenith Split|s 3.8 spark sword column flare
Deep Sea Flare|w 4.5 eye fish spiral mist
Blood Weave|k 3.2 ink braid ribbon cracks
Raging Gale|a 3.3 storm claws wings mist
Thread Constellation|c 4.6 field threads stars flare
Shrine Collapse|m 3.7 cage wall fist crash
Purple Knot|v 4.8 circle braid glyphs blast
Azure Serpent|w 5.3 storm ribbon fish drops
Folding Wind|a 3.6 feathers fan wave mist
Plasma Knuckle|b 2.7 spark fist zigzag forks
Swallowed Sun|d 4.6 circle eye orbit ash
Petal Vault|n 3.5 field stalk wings bloom
Red Hot Wire|f 4.3 wound threads wall sparks
Icy Tears|i 4.1 eye rain bloom shards
Chained Lightning|b 3.9 cage chains lance sparks
Scarlet Plumage|k 4.3 feathers wings rain drops
Edge Halo|m 3.1 spark orbit sword shards
Thousandth Instant|v 5.2 twin clock cage stars
Flight Through Light|s 3.1 eye wings dash flare
Empty Arena|a 4.3 circle reverberate storm mist
Drifting Archipelago|c 5.6 field stalagmites orbit stars
Thorn Awakening|n 4.4 wound stalk claws leaves
Fire on the Waves|f 3.9 lake wave arrows ash
Ink Rain|d 4.1 ink rain chains drops
Submerged Squall|w 3.4 lake spiral crossing blast
Dancing Discs|s 4.6 twin orbit mirrors sparks
Hail Sphere|i 4.2 storm orbit rain cracks
Black Tornado|d 4.4 ink spiral column ash
Magnetic Spires|m 3.9 twin stalagmites arrows shards
Ember Ribbon Flight|f 3.6 spark ribbon wings flare
Enchanted Mechanism|v 4.9 cage clock threads sparks
Silver Leap|a 2.8 field dash arc leaves
Water Guillotine|w 3.2 storm wall slash drops
Subdermal Light|k 3.9 wound glyphs column blast
Evernight Bow|c 4.8 eye arc arrows stars
Dragon Charge|f 3.5 ink ribbon lance crash
Grove Awakening|n 5.4 field bloom wings flare
Broken Time Echo|i 4.7 twin clock stalagmites mist
Circuit Heart|b 3.5 circle threads zigzag sparks
Shield Breaker|m 3.3 cage reverberate slash cracks
Solar Carp|s 3.9 lake fish wings stars
Pit of Sorrow|d 4.8 wound eye stalagmites ash
Comet Cut|c 3.2 storm dash slash flare
Winged Seeds|a 4.1 feathers wings stalk leaves
Blood Clock|k 4.2 twin clock claws drops
Spirit Impact|v 3.5 ink glyphs fist blast
Gravity Shear|c 5.1 storm orbit wall crash
Crack of Heaven|b 3.7 eye crossing rain forks
Kindled Mask|f 4.3 cage eye claws sparks
Verdant Maze|n 5.2 circle wall stalk leaves
Fountain Edge|w 3.8 lake sword braid drops
Reflection Ray|s 4.2 twin mirrors lance flare
Steel Meteor|m 3.3 field rain fist cracks
Horizon Awakening|v 6.1 circle wings clock blast`;
	const phrases = {
		slash: "diagonal cut",
		wings: "unfurling wings",
		stalk: "rising stems",
		fan: "cutting fan",
		spiral: "vortex",
		arc: "arc",
		mirrors: "mirror planes",
		orbit: "orbit",
		bloom: "blossom",
		ribbon: "ribbon",
		claws: "claws",
		dash: "dash",
		zigzag: "zigzag",
		glyphs: "seals",
		chains: "chains",
		stalagmites: "spires",
		fist: "strike",
		wave: "wave",
		braid: "braid",
		column: "column",
		wall: "wall",
		threads: "threads",
		cage: "cage",
		lance: "lance",
		arrows: "arrows",
		sword: "blade",
		reverberate: "shock",
		crossing: "crossing",
		fish: "leap",
		eye: "eye",
		stars: "stars",
		rain: "rain",
		clock: "clock",
		storm: "storm"
	};
	return scores.trim().split("\n").map((line, variant) => {
		const [short, script] = line.split("|");
		const [code, time, ...sequence] = script.split(" "), [element, palette] = ink[code];
		const [first, then] = sequence.slice(1, 3).map((k) => phrases[k]);
		const duration = +time;
		return {
			id: 3301 + variant,
			variant,
			cat: "kinetic-gestures",
			inspiration: "Kinetic Gestures",
			kind: "gesture",
			sequence,
			short,
			name: short + " · " + first + ", then " + then + ".",
			colors: palette.split(" ").map((x) => "#" + x),
			size: 1,
			energy: 1,
			mods: [],
			duration,
			loop: false,
			element,
			scaleTag: duration > 4 ? "epic" : "medium"
		};
	});
}
function gestureBeatWindows(r) {
	const onset = [
		0,
		.14,
		.31,
		.57
	], lifetime = [
		.35,
		.52,
		.49,
		.38
	];
	return r.sequence.map((shape, i) => ({
		shape,
		start: onset[i],
		span: lifetime[i]
	}));
}
//#endregion
export { gestureCatalog as n, gestureBeatWindows as t };
