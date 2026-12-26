/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { t as gestureWindows$1 } from "./spiritTechniques.js";
//#region src/packs/spirit/catalog.js
function spiritCatalog() {
	const palette = {
		ink: "Shadow 080613 a81248 ffdfc1",
		white: "Light 482940 ffba79 fffff4",
		sea: "Water 022358 00b2cd c7ffee",
		ghost: "Air 152340 93c5de f2fcff",
		iris: "Arcane 21113e ad57de ffd9ff",
		gold: "Light 4a1f22 f2a331 fff3ab",
		storm: "Lightning 1a0a5b 616cff 93feff",
		fire: "Fire 4b0803 ff5714 fff6af",
		rose: "Nature 4d1038 f053a6 ffdcbc",
		ice: "Ice 172953 48c6ff dcfbff",
		steel: "Metal 1a1b29 8b9ecf fffcee",
		thorn: "Nature 0e302b 70c968 f0ff9a",
		dusk: "Cosmos 02052e 8a3cfd 9cffff",
		soil: "Earth 332522 b46647 fcd3a0",
		venom: "Poison 291135 b4ec29 fcffa2",
		red: "Blood 350519 f42141 ff9167",
		ash: "Shadow 080d1b 595175 bfe1ff",
		mint: "Arcane 07202c 22f8c3 e1fff9"
	};
	const lines = `Lacquered Dusk|Ink spreads beneath a broken crescent and splits along a luminous edge.|ink 2.85 L 00brush 16scoop 31arc 53scar-17 68spray
Breath Edge|Air contracts before a flat slash releases two gusts.|ghost 2.12 M 00drain 24slice 36wave 58wisp
Return Angle|The edge ricochets off three corners and pierces the enclosed space.|steel 2.48 M 00zig 20tri 41dart 67shards
Broken Pendulum|A swinging arc snaps at its lowest point and releases an upward spear.|gold 2.9 M 00bell 22fall 44reed 63flare
Single Stroke Seal|A drawn spark bisects a square and pushes its halves apart.|white 1.97 S 00square 24glint 33slice 55fork
Comet Scar|A fiery tail gouges a crater and a slash erupts from the hollow.|fire 3.6 L 00comet 21quake 30plume 48scoop-27 67spray
Mirror Split|Twin cuts meet inside a mirror and shatter it into wedges.|ice 2.72 M 00mirror 25twin 44web 60shards
Whispering Sickle|A wake curls into a tight hook, turns back and cuts its own trail.|iris 2.35 M 00wisp 16hook 42arc-46 60glint
Halved Horizon|A vertical blow splits a horizontal front and fans cracks across the ground.|red 2.95 L 00line 14fall 32fork 48quake 63gust
Edge Skip|A zigzag links two edges and folds diagonally back to a point.|storm 1.88 S 00zig 16twin 35dart-25 56drain
Weight of Silence|Layers of pressure settle on the ground and eject stone splinters.|soil 3.55 L 00crown 16press 36floor 49spires 65plume
Empty Bell|A hollow dome rings outward in three stages and its rim dissolves into dust.|gold 4.12 L 00dome 19bell 33waves 56roar 68mist
Breaking Point|Converging ribbons compress a trembling core into a spray of needles.|mint 2.82 M 00drain 20orb 40glint 49needles 66floor
Storm Threshold|Lightning cracks the ground and lifts charged dust from the fractures.|storm 3.17 L 00floor 14bolt 30quake 42plume 64chain
Vacuum Crown|Crown spires turn inward and a reverse pressure wave vanishes into darkness.|ash 3.35 M 00crown 23drain 39invert 56hole
Giant Exhalation|Expanding ribs press a cloud into a long gust across the clearing.|ghost 3.87 L 00ribs 21mist 38gust 59wave
Still Heart|Light hangs between concentric circles before bursting across the ground.|red 3.04 M 00eye 18waves 37orb 60palm 68floor
Pressure Drop|A pearl drops into an empty circle and a fountain of force strikes back.|sea 2.95 S 00droplet 27floor 34jet 55foam
Inverted Weight|Fragments rise in a ring before a vortex hurls them back down.|dusk 4.3 L 00shards 14lift 32helix 55press 71quake
Temple Piston|A stone ceiling descends between pillars and stops on a luminous shield.|soil 3.71 L 00gate 23press 39dome 57palm 69spray
Oath Chain|Links join opposing points, wrap the core and snap a lock shut.|steel 3.39 M 00chain 20lasso 38orb 50lock 68glint
Whisper Cage|Bars emerge from the ground and braid themselves into a vaulted cage.|iris 4.12 L 00floor 13bars 31dome 49braid 67seal
Hunter Loop|A cord loops around the target and tightens into a thorny snare.|thorn 2.9 M 00hook 17lasso 39thorn 61invert
Mirror Knot|Mirrors fold into a knot and release two reflected blades.|ice 3.28 M 00pages 19knot 44mirror 58twin-35
Seal of Seven Shores|A seven-sided seal arrests the water and holds it inside a solid frame.|sea 3.62 L 00wave 18polygon 32shoal 53foam 67invert
Warden Touch|A palm mark calls up a vertical ward that deflects a luminous arrow.|white 2.45 M 00palm 19veil 32arrow 51fork 68glint
Stillness Edict|Wires crisscross the void and stretch tight between the corners of a cage.|red 3.23 M 00line-35 12web 32box 55lock
Judgment Gates|Two portals fold around a spark and a third bolt seals the passage.|gold 4.05 L 00gate 16mirror 34glint 45bars 66seal
Scorched Decree|Letters smoulder before a fiery cross strikes through the decree.|fire 2.57 M 00script 22flame 41cross 65plume
Web of Time|A web catches the falling rain and sends its streaks back skyward.|dusk 3.74 L 00rain 18web 37hour 58lift
Ink Tide|A pool of ink rises into a wave whose crest bursts into droplets.|ink 3.8 L 00pool 17wave 41brush 58foam
Split Reed Script|A narrow reed splits to write broken marks on both sides.|ash 2.81 M 00reed 21fork 38script 59spray
Shadow Beneath Paper|A blot slips beneath sheets of paper and escapes between their edges.|ink 3.09 M 00pages 19pool 35scar 52wisp
Gale Calligraphy|A brush paints a spiral in midair and scatters strokes into the wind.|ghost 2.79 M 00brush 22spiral 40script 66gust
Spilled Firmament|A sliced circle spills a moving night sky across the clearing.|dusk 4.27 L 00halo 18slice 34hole 45sky 67swarm
Vermilion Signature|Three pen strokes form a mark that a red pin pierces through.|red 2.03 S 00script 19seal 38dart-45 54glint
Washed Seal|Water cuts through a symbol, blurring the edges into a pool below.|sea 3.19 M 00seal 21jet 36rain 54pool
White Negative|A dark lens inverts a luminous image and spits out a sharp streak.|white 2.88 M 00mirror 21hole 38invert 55slice
Endless Scroll|A long scroll unwinds and vanishes into a loop made from its own end.|iris 3.89 L 00pages 17braid 30script 47lasso 63drain
Smoke Letters|Thin smoke rises from a scorched mark and knots above it.|ash 4.21 M 00seal 19plume 32wisp 49knot 63mist
Blooming Blades|Crescents unfurl from a bud and disperse as falling petals.|rose 3.74 L 00orb 15lotus 36fan 58swarm
Thorn Choir|Spiny stems enclose a rosette and trap its dust in a living fist.|thorn 3.83 M 00thorn 21lotus 40swarm 58lock
Wings After Rain|Heavy droplets sprout wings tipped with sharp quills.|mint 4.12 L 00rain 21droplet 37wings 54needles 66wisp
Bursting Bud|A coiled stem scatters gilded seeds before its flower opens.|gold 3.53 M 00helix 18orb 33spray 46lotus 64sun
Ash Rose|A flame fades to reveal a delicate flower carried off on a gust.|fire 3.37 M 00flame 20plume 43lotus 64gust
Luminous Spores|A cloud bursts inside a dome and its spores form constellations.|venom 4.64 L 00dome 19mist 38swarm 58sky
Needle Garden|Cracks sprout spines that fire outward in opposing directions.|thorn 3.05 L 00quake 19thorn 34spires 53fork 66needles
Falling Crown|A crown tilts under tumbling petals and breaks against the ground.|rose 3.83 M 00crown-19 17swarm 35press 55shards 67floor
Moon Moth|Paired wings vanish into an eclipse and return as powder.|dusk 4.32 L 00wings 21halo 33hole 57swarm 68mist
Glass Orchid|An ice flower grows from crystals and casts luminous splinters sideways.|ice 3.55 L 00spires 16flake 36lotus 56shards 67wave
Dawn Step|A dash leaves a sharp trace with a sunburst at its tip.|white 1.7 S 00line 14zig 38sun 55gust
Reverse Wake|The afterimage arrives first and its twin catches up at a mirror.|iris 2.45 M 00dart 18mirror 36zig 53invert
Past the Seventh Threshold|A lunge breaks through an angular sign and scatters rays from its center.|gold 2.09 M 00polygon 18arrow 36dart 53sun
Shortcut|Light slips past an edge and springs out from behind the opposite wall.|ash 1.92 S 00slice 19hole 29veil 48fork-30
Lightning Parry|A vertical discharge rebounds from a curved guard and zigzags upward.|storm 2.29 M 00bolt 22hook 34zig-90 58chain
Beyond Sound|A cut bends the edge of vision before a condensation ring catches it.|ghost 2.37 L 00arc 16dart 40roar 61mist
Surface Sprint|A wake skips over water and breaks the surface into rings and foam.|sea 2.95 M 00pool 12zig 26waves 43floor 64foam
Serpent Trail|Trails of earth wind across the ground and rise as twin fangs.|soil 3.05 M 00floor 14braid 31lift 48twin 65spray
Last Breath Dash|A dash draws power from a circle and leaves a fading ember trail.|fire 2.13 M 00drain 18dart 28line 48flame 67wisp
Hollow Reflection|Trails cross without colliding until a delayed pulse cuts their mark.|steel 2.76 M 00zig-14 17zig+34 34glint 53cross 67seal
Lightning in Ice|A spark freezes inside a snowflake before breaking its arms apart.|ice 3.82 L 00flake 21bolt 42orb 60shards
Broken Cascade|An oblique trail cuts through rain and redirects the falling streams.|sea 3.77 L 00rain 22slice-40 38fork 54wave 66foam
Volcanic Flower|Stone spikes part to release a flower of fire and ash.|fire 4.22 L 00spires 20quake 35jet 47flame 64plume
Northern Fang|A wedge of ice pierces a vortex and splits into a crown.|ice 2.96 M 00spiral 22arrow+62 39fork 55crown 70glint
Caged Wind|Wind trapped in a cube lifts a funnel and tears apart its corners.|ghost 3.61 M 00box 17helix 34lift 53shards 66gust
Split Current|Paired edges divide a wave into two colliding currents.|sea 3.1 M 00wave 19twin 35braid 54palm 66foam
Spear of Sparks|Electrical arcs wrap the spearhead before it plunges into the ground.|storm 2.86 M 00chain 20reed 32fall 45bolt 63floor
Vacuum Under Snow|Snow collapses into a dark aperture and leaves a ring of frost.|ice 4.23 L 00rain 18flake 38hole 53drain 65halo
Basalt Scar|A slow fracture turns and drives tall blades out of the ground.|soil 3.47 L 00scar 23zig 35quake 53spires 69mist
Cinder Scythe|Glowing dust gathers into a scythe and falls in a broad curtain.|fire 3.14 M 00plume 23hook 43arc 53veil 71mist
Eclipse Ward|A dark disk swallows incoming rays and returns their light along its rim.|ash 3.9 L 00sun 15hole 37halo 53roar 63spray
Scales of Weight|Paired circles tip beneath a vertical bar of light.|gold 3.68 M 00mirror 17bell 36reed 59press 70floor
Mist Blade|An eye opens in fog and a narrow blade descends through its center.|ghost 3.34 M 00mist 19veil 34eye 54fall 67glint
Clockmaker|Clock hands align and transform the dial into a turning hourglass.|steel 4.25 L 00halo 18clock 39hour 62invert
Last Witness|A pupil widens, absorbs nearby lights and sheds one bright tear.|mint 3.53 M 00eye 20swarm 32drain 55droplet 71floor
Judgment Quill|A falling feather inscribes a glowing sentence where two lines cross.|white 3.94 M 00quill 23cross 35script 57seal 68glint
Sky Strings|Strings stretched between stars vibrate and release fans of light.|dusk 4.1 L 00sky 17bars 30braid 49fan 65sun
Bleeding Band|A broken band rains ruby splinters and closes tight again.|red 3.25 M 00halo 13scar 30rain 49shards 64lasso
Palm Intercept|A small disk stops a cut and bends its force into a counterstroke.|mint 2.3 S 00slice 21palm 36hook 52scoop
Venom Boundary|A ring of fumes grows thorns and admits the haze into its center.|venom 4.18 L 00pool 14mist 37thorn 49invert 66plume
Hollow Masks|Two ellipses spiral around an eye and vanish into its pupil.|ash 4.23 M 00eye 16mirror 32knot 57hole
Blue Breach|A breach widens under storm pressure and erupts in vertical forks.|storm 3.46 L 00scar 19press 33bolt 47fork+90 62jet
Star Well|Stars spiral down a helix and return as reflections on the well.|dusk 4.81 L 00sky 18helix 39pool 52mirror 69glint
Twin Worlds|Two orbits interlace and form an unstable knot of light.|iris 4.15 L 00orb 16halo+42 32knot 49spiral 65spray
Last Window|A frame fills with darkness torn by rays from behind a curtain.|ink 3.34 M 00square 18veil 29hole 44fan 61sun
Shadow Gorge|Rocks part along a fault and open a passage for shadow.|soil 4.21 L 00quake 17spires 32gate 51scar 64hole
Thousand Thread Pattern|Connections between distant points form a spatial net and snap.|mint 4.07 L 00sky 21web 34box 56fork 67spray
Scorched Second|A clock hand carves away part of its dial and ignites the remaining scar.|fire 3.27 M 00clock 23arc 38scar-52 49flame 69mist
Midnight Fold|Sheets of starlight roll together and unfold on the opposite side.|dusk 4.4 L 00pages 18sky 35helix 54fork 64veil
Anchor Break|A chain stretched through a gate snaps at the threshold.|steel 3.14 M 00gate 18chain 34lock 46scar 58shards
Feather Sanctuary|Wings form a vault over a flower and scatter light upon it.|white 5.42 L 00gate 14wings 28dome 42lotus 54rain 73glint
Burial of the Sun|A solar crown turns toward the ground and its rays disintegrate into dust.|gold 5.24 L 00sun 13crown 29press 42quake 56shards 70mist
Shard Tempest|A glass cube collapses into a vortex that ejects shards into the sky.|ice 4.91 L 00box 14web 27spiral 40shards 53lift 70sky
Abyss Awakening|Fractured ground rises around an open eye as shadow wings dim its light.|ink 5.85 L 00quake 12lift 26eye 40wings 57hole 71invert
Tower of Spirits|Stacked rings climb around a column and the summit bursts from within.|iris 5.45 L 00floor 11jet 21lift 33bars 48crown 62sun 75shards
Storm Concerto|Lightning plays across strings suspended between three blows.|storm 4.67 L 00tri 13bars 25bolt 33slice 39cross 52chain 65roar
Litany of Petals|Every sheet folds into a blossom before the scroll dissolves into petals.|rose 5.71 L 00pages 12script 25lotus 42wreath 54swarm 67gust
Book of Tides|Watery pages lift two waves into a canopy above a vortex.|sea 5.36 L 00pool 12pages 23wave 36dome 50helix 60foam 74waves
Ancient Deadbolt|Chains tighten around a rising pillar and a final seal closes off its light.|steel 5.28 L 00reed 13chain 23lasso 38box 51lock 63seal 72glint
Day Without Sky|Dark bands collide above the ground. A fracture uncovers the sun and scatters stars.|dusk 6.05 L 00mirror 14drain 27hole 38scar 49sun 63sky 71roar`.split("\n");
	const motifs = {
		1: "breath-edge",
		24: "seven-shores",
		40: "blooming-blades",
		72: "mist-blade",
		91: "burial-of-the-sun"
	};
	const glintScales = {
		1: .71,
		91: .8
	};
	return lines.map((row, i) => {
		const [short, name, notes] = row.split("|");
		const [pal, duration, scale, ...beats] = notes.split(" ");
		const [element, ...swatches] = palette[pal].split(" ");
		const entry = {
			id: 2801 + i,
			cat: "spirit-arts",
			kind: "spirit",
			short,
			name,
			colors: swatches.map((s) => "#" + s),
			mods: [],
			size: 1,
			energy: 1,
			duration: +duration,
			loop: false,
			variant: i,
			element,
			scaleTag: {
				S: "small",
				M: "medium",
				L: "epic"
			}[scale],
			inspiration: "Spirit Blades",
			spiritScore: beats.join(" ")
		};
		if (motifs[i]) entry.motif = motifs[i];
		if (glintScales[i] !== void 0) entry.glintScale = glintScales[i];
		return entry;
	});
}
function gestureWindows(r) {
	return gestureWindows$1(r, spiritCatalog);
}
//#endregion
export { spiritCatalog as n, gestureWindows as t };
