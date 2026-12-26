/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/shared/spellbook.js
function spellbook(scorebook) {
	const palettes = {
		jet: ["Fire", "1a2975 0795ff a2fffa"],
		torch: ["Fire", "730a11 ff4503 fff06b"],
		gas: ["Fire", "1a3b4e 05d790 f5ff91"],
		tinder: ["Fire", "411124 de2639 ffb753"],
		flash: ["Fire", "7c3608 ffc139 fffff4"],
		plume: ["Fire", "522489 f354ff ffe69d"],
		oxide: ["Fire", "732644 f63918 8ff8ff"],
		arcjet: ["Fire", "482393 6478ff fffcea"],
		demon: ["Fire", "240e3b ff144f ffe2a1"],
		oil: ["Fire", "26192a cb4216 fee09e"],
		icefire: ["Fire", "12235f 00ccfd ffd765"],
		blaze: ["Fire", "7e1c4f ff6855 fff9b0"],
		charm: ["Arcane", "641733 ef3a4d ffec8f"],
		bloodmoon: ["Arcane", "381761 f52160 ffd042"],
		rune: ["Arcane", "481375 925cff e6ffc0"],
		sphere: ["Arcane", "1c1671 21a2da fff9a5"],
		sigil: ["Arcane", "174242 26f398 fffd9c"],
		doom: ["Arcane", "490b24 ff3616 ffeb77"],
		solar: ["Light", "7c281c ffa435 fff6b5"],
		nova: ["Cosmos", "40249c be67f5 7affff"],
		astral: ["Cosmos", "132d66 138ff9 fff8be"],
		dusk: ["Shadow", "210e43 9133df ffad71"],
		lunar: ["Ice", "193783 60dffd eaffff"],
		snow: ["Ice", "0e617a 85eec7 e9fff1"],
		ruby: ["Blood", "520c27 e8124c ffa56d"],
		iron: ["Metal", "222544 8fa6c3 ffd29f"],
		brass: ["Metal", "532b20 ed8343 fff6ab"],
		tide: ["Water", "0a3860 0ccde0 b7fdff"],
		deep: ["Water", "141864 1883e5 79ffc9"],
		breeze: ["Air", "2a5263 56d9bc ffffbc"],
		bolt: ["Lightning", "172573 7d7eff e1ffff"],
		quake: ["Earth", "492b26 e69040 f3eaa5"],
		root: ["Nature", "104935 7fc455 fff697"],
		flora: ["Nature", "593273 ff74a1 fff1c7"],
		venom: ["Poison", "37234b a4de39 e8ffca"],
		halo: ["Light", "9d5a28 ffc867 fffbea"],
		veil: ["Arcane", "321562 e73eca ffc67d"],
		arc: ["Arcane", "212b75 798df3 ffefd1"],
		sunfire: ["Fire", "741122 ff4f0e fffbb6"],
		cinder: ["Fire", "631427 ee2936 ffe487"]
	};
	const cueLabels = {
		script: "Incantation seals",
		detonate: "Explosion",
		bladeRain: "Rain of blades",
		embers: "Trails of fire",
		jet: "Thrusters",
		whip: "Whip",
		ink: "Calligraphy",
		inferno: "Fire column",
		vortex: "Fire ring",
		pump: "Pistons",
		wavefront: "Wavefront",
		burst: "Eruption",
		prongs: "Claws",
		blaze: "Flame mantle",
		firewall: "Fire wall",
		meteor: "Impact",
		pyramid: "Pyramid",
		crown: "Diadem",
		lacework: "Rosette",
		starseal: "Star seal",
		orrery: "Orrery",
		thorn: "Thorns",
		sigils: "Runes",
		rings: "Power rings",
		spire: "Spire",
		bird: "Feathered wings",
		ark: "Vault",
		lotus: "Lotus",
		shell: "Seashell",
		cross: "Crossbeams",
		stream: "River current",
		roots: "Roots",
		helix: "Double helix",
		sweep: "Horizon cut",
		arch: "Gateway arc",
		launch: "Liftoff",
		shower: "Fireball shower",
		grid: "Aether grid",
		rays: "Radiant crown",
		lace: "Knots",
		cage: "Cage",
		snake: "Snake",
		shock: "Seismic wave",
		flame: "Flame tongues",
		spokes: "Spokes",
		horizon: "Curtain",
		arms: "Galactic arms",
		bolt: "Lightning",
		cannon: "Cannon",
		sword: "Phantom blade",
		feather: "Feathers",
		snow: "Ice flower",
		scale: "Balance",
		portal: "Portal",
		harp: "Strings",
		orbit: "Orbits",
		scythe: "Sickle",
		fan: "Fan",
		coil: "Whirlpool",
		sun: "Living star",
		void: "Singularity",
		clock: "Time dial",
		pearl: "Pearl",
		veil: "Nebula",
		seal: "Seal",
		gate: "Tunnel",
		eye: "Pupil",
		heal: "Life sign",
		star: "Flash",
		lune: "Half moon",
		glyph: "Inscription",
		core: "Crystal",
		field: "Prisms",
		teeth: "Stone fangs",
		hail: "Hail",
		gear: "Gears",
		rupture: "Splinters",
		halo: "Orbiting stones",
		rain: "Pearl rain",
		pyre: "Sparks",
		soul: "Soul stream",
		dust: "Dust",
		wave: "Foam",
		blast: "Detonation",
		fog: "Mist"
	};
	const lines = Array.isArray(scorebook) ? scorebook : `Twinheart Comet|astral|5.6|pearl+orbit helix shower+star shock+dust
Atlas of Dead Suns|dusk|6.4|grid+veil spokes void+arms rupture
Mirror of the Moon|lunar|5.9|lune+rain arch pearl+field sweep+wave
Law of Gravity|nova|6.1|halo launch+orbit cage+void teeth+blast
Satellite Solstice|solar|4.7|orbit+pyre halo+sun cross rays+shower
Cathedral of Silence|dusk|7.2|glyph+roots ark+harp gate+cage veil+soul
Passage through the Swarm|astral|4.2|dust+portal stream+hail cannon orbit+star
Planetary Conjunction|arc|6.6|gear+pearl scale+halo helix+orbit sun+blast
The Star Well|nova|5.4|coil+seal void+rain launch+arms rupture+veil
Birth of a Horizon|solar|7.4|void grid+star horizon+sun sweep+bird
Call of the Ruby Bird|sunfire|6.2|pyre+seal launch+flame bird+sun feather+blast
The Cinder Coffer|cinder|4.6|teeth+grid cage+core bolt+flame rupture+pyre
Crater of Kings|sunfire|5.7|roots+shock teeth+glyph sword+pyre cannon+blast
Golden Lungs|brass|5.4|fan+pyre pearl+helix sun+horizon cross+fog
Magma Wyrm|sunfire|6.1|coil+flame snake teeth+sun blast+dust
The Burnt Crown|cinder|4.3|halo+rays scythe+sun gear+flame hail+shock
Ashkeeper’s Mark|cinder|5.3|dust+glyph launch+seal helix+pyre sword+rupture
Furnace Threshold|sunfire|6.8|arch+fog gate+flame cannon+rays roots+pyre
The First Hearth|brass|4.5|core+roots pyre+flame lotus+pearl fog+feather
Dawn after the Fire|solar|6.9|shower+fog shock+teeth bird+star sun+rain
Polar Spire|lunar|5.5|snow+seal core+field launch+cross hail+dust
Brittle Cosmos|snow|6.7|veil+halo pearl+snow arms+field rupture+rain
The Crystal Codex|arc|5.3|harp+glyph fan+core arch+grid feather+veil
Glacier Nail|lunar|4.1|hail+cross sword snow+teeth shock+fog
Winter Prison|snow|6.2|roots+rain cage+seal ark+snow field+rupture
Looking-Glass Blizzard|lunar|5.6|fog+grid sweep+hail helix+snow wave+star
Shard Magnetic Pole|iron|5.1|halo+shock coil+gear core+bolt rays+rupture
Cradle of Rime|snow|5.8|lune+fan pearl+shell core+rain lotus+snow
Breath of Permafrost|lunar|4.9|teeth+fog snake+hail horizon+field sweep+dust
Winter’s Last Fracture|snow|6.5|snow+arch field+gear cage+cross sun+wave
The Drowned Throne|deep|6.2|wave+roots teeth+pearl shell+ark coil+rain
Moonless Tides|deep|5.4|lune+stream void+wave arms+rain horizon+fog
Wave of the West|tide|5.2|fan+wave stream+coil shell+sweep blast+rain
Shoal of Light|tide|4.6|rain+orbit halo+stream snake+pearl feather+wave
Treasury of the Bay|deep|5.9|shell+dust core+harp portal+rain cannon+wave
Inverted Falls|breeze|4.8|rain+horizon shock+stream launch+wave ark+fog
Crown of the Storm Sea|tide|6.6|coil+halo cage+wave bolt+shell rays+rain
The Sleeping Deep|deep|7.1|fog+seal eye+wave snake+arms gate+void
Parting of the Seas|tide|5.4|stream+cross sword+wave ark+field arch+rain
Reef of Radiance|tide|5.7|roots+pearl field+shell harp+lotus soul+wave
The Stormbearer’s Edge|bolt|4.2|glyph+bolt launch+sword cross+blast shock+pyre
Hurricane Wings|breeze|5.1|fog+feather bird+helix fan+bolt shower+wave
Orb Lightning|bolt|4.8|orbit+star pearl+bolt halo+cannon blast+fog
Polarity Shift|iron|4.9|scale+grid teeth+gear bolt+core sweep+rupture
Forking Thunder|bolt|4.1|launch+pyre cross+bolt fan+shower rays+dust
Cyclone Heart|breeze|5.7|coil+dust eye+helix orbit+feather snake+shock
Induction Cage|bolt|5.2|spokes+seal cage+bolt gear+pearl rupture+star
Skybreaker|bolt|6.1|horizon+fog launch+core cannon+bolt ark+pyre
The Cloud Forge|brass|6.4|halo+veil gear+flame sword+bolt hail+pyre
Aurora Discharge|arc|5.8|veil+harp lace+bolt horizon+fan shower+star
The Siege Clock|iron|5.6|gear+clock grid+launch cannon+shock hail+flame
Heliostat Battery|brass|5.7|sun+gear scale+rays fan+cannon sweep+pyre
Orbital Lance|iron|4.7|orbit+glyph cross+shower sword+core teeth+pyre
Weightless Forge|brass|6.3|pyre+teeth launch+halo gear+core sword+rain
Charge Tower|bolt|5.6|seal+grid field+helix cage+bolt cannon+star
Three Lines of Defense|iron|5.9|teeth+seal arch+gear horizon+grid cage+star
The Brass Horn|brass|5.4|shell+gear helix+fan rays+shock blast+feather
Planetary Mill|iron|6.2|orbit+spokes halo+gear scythe+shock dust+field
Engine Room Heart|brass|5.2|core+pyre gear+grid helix+cannon rupture+fog
Starward Bridge|arc|6.9|roots+harp arch+portal stream+launch gate+veil
Birth of the Wildwood|root|6.7|pearl+rain roots+teeth lotus+ark soul+feather
The Mountain Stirs|quake|5.2|dust+coil shock+teeth field+roots core+rupture
Pollen Sanctuary|root|5.4|dust+lotus harp+roots veil+bird soul+rain
Cairn at the Crossroads|quake|5.5|cross+dust gear+teeth core+halo spokes+shock
Venom in Bloom|venom|4.9|fog+pearl lotus+snake cage+roots blast+veil
The Thorn Spider|venom|5.3|lace+roots eye+grid fan+teeth scythe+fog
Petrified Storm|quake|6.2|bolt+shower halo+shock ark+teeth rupture+dust
Pact of the Great Tree|root|7.4|glyph+rain launch+roots cage+lotus heal+bird
Adrift in Stone|quake|5.8|field+veil sweep+teeth hail+stream shock+blast
Chasm Blossom|flora|6.1|shock+roots core+lotus bird+feather soul+star
Shadow’s Debt|dusk|6.2|scale+eye void+scythe lace+cage soul+dust
Midnight Sceptre|dusk|5.4|lune+core glyph+sword rays+eye portal+veil
Rite of the Last Drop|ruby|5.6|rain+seal coil+pearl scythe+helix blast+soul
The Sable Tide|dusk|5.9|veil+stream eye+shell void+horizon wave+rupture
Ruby Malediction|ruby|5.3|lace+glyph cage+bolt cross+scythe shower+pyre
Weight of Dreams|dusk|6.8|feather+veil harp+lune shell+void hail+fog
Blood Garden|ruby|5.8|teeth+rain roots+lace lotus+eye rupture+pyre
Blade Beyond the Veil|dusk|4.8|arch+veil portal+sword sweep+scythe void+star
Treachery of Light|ruby|5.5|heal+star sun+cross eye+void shock+rupture
Death of a Constellation|nova|7.6|grid+halo arms+lune bolt+void shower+dust
Wellspring of Hope|halo|5.6|coil+rain lotus+heal launch+soul bird+pearl
Wings of Life|flora|5.2|roots+feather bird+heal pearl+lace veil+rain
The Everlasting Bastion|halo|6.3|seal+field ark+gear cage+glyph rays+soul
Grace of Crystals|snow|5.9|core+harp heal+snow field+lotus launch+feather
Gratitude of the Stars|astral|5.8|lune+star spokes+veil heal+arms rain+soul
Call to Renewal|halo|6.8|soul+roots launch+heal sun+bird feather+shock
Garden Oath|flora|5.3|harp+rain lotus+seal arch+heal veil+fan
Litany of Courage|halo|5.8|glyph+scale sword+heal bird+halo rays+rain
Path of Light|solar|5.2|horizon+seal stream+spokes cross+launch gate+soul
Moonlit Refuge|lunar|6.4|lune+veil arch+snow ark+heal pearl+feather
The Zeroth Hour|arc|6.6|clock+gear spokes+void grid+bolt star+rupture
Leap Through Ages|nova|5.2|portal+clock snake+launch gate+cross orbit+star
Loop of Prophecy|veil|6.1|lace+clock eye+orbit helix+gear soul+glyph
Fate Rewoven|veil|6.9|harp+grid scale+lace scythe+clock lotus+rain
Still the Sun|solar|6.3|sun+clock cage+spokes void+gear cross+shower
Genesis of a Realm|nova|7.8|pearl+void star+arms grid+portal horizon+field
The Infinite Spectrum|arc|7.3|core+seal fan+orbit gate+harp rays+bird
Kingdom Under Stars|astral|7.6|shower+rain teeth+arch ark+lune sun+halo
Judgment of Yesterday|halo|7.2|scale+clock glyph+sun sword+cannon shock+feather
A World Beyond the End|nova|8.4|void+roots rupture+arms sun+bird lotus+heal`.trim().split("\n");
	const quietMythos = /* @__PURE__ */ new Set([
		2,
		6,
		16,
		19,
		26,
		34,
		58,
		60,
		63,
		68,
		76,
		93,
		97
	]);
	return lines.map((row, variant) => {
		const [short, key, span, score] = row.split("|");
		const [element, colors] = palettes[key];
		const description = score.split(" ").map((phase) => phase.split("+").map((k) => cueLabels[k]).join(" + ")).join(" → ");
		const entry = {
			id: 3201 + variant,
			cat: "arcane-summons",
			kind: "mythos",
			variant,
			short,
			name: description,
			colors: colors.split(" ").map((c) => "#" + c),
			element,
			mods: [],
			size: 1,
			energy: 1,
			duration: +span,
			loop: false,
			scaleTag: +span > 5.5 ? "epic" : "medium",
			inspiration: "Arcane Summons",
			score
		};
		if (!Array.isArray(scorebook)) {
			if (variant === 78) entry.quietContacts = false;
			else if (quietMythos.has(variant)) entry.quietContacts = true;
		}
		return entry;
	});
}
//#endregion
export { spellbook as t };
