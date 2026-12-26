/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { t as spellbook } from "./spellbook.js";
//#region src/packs/pyre/catalog.js
function pyreCatalog() {
	const scorebook = `Twin Recoil|jet|3.8|pyre+coil jet+flame launch+embers shock+fog
Forge Leap|torch|4.4|roots+embers pump+blast jet+launch burst+dust
Comet Dash|oxide|3.1|pearl+pyre meteor+jet sweep+blast shock+wave
Cloud Pivot|icefire|3.4|helix+launch scythe+jet vortex+embers meteor+burst
Orbital Drive|arcjet|4.2|orbit+pyre pump+gear jet+helix sun+star
Ember Corkscrew|flash|3.6|coil+fog helix+jet snake+pyre shower+blast
Ballistic Ascension|blaze|4.1|pyre+shock launch+burst arch+jet feather+embers
Flame Propeller|jet|3.2|pump+gear arms+jet spokes+blast launch+star
Skim the Surface|icefire|4.3|wave+fog stream+jet whip+wave horizon+embers
Final Afterburner|torch|5.7|coil+pump jet+pyre launch+inferno burst+shower
Ignition Edge|gas|3.1|pearl+embers sword+pyre sweep+flame prongs+star
Steel Talon|oxide|3.2|gear+pyre prongs+fan sword+meteor rupture+blast
Dance of Sickles|blaze|3.7|scythe+pyre whip+lune prongs+vortex burst+feather
Plasma Lunge|arcjet|2.9|spokes+star sword+jet cannon+bolt shock+embers
Incandescent Cross|flash|3.6|cross+pyre prongs+embers sweep+cross star+blast
Rain of Molten Steel|oil|4.5|pyre+gear sword+launch bladeRain+shower teeth+embers
Ash Lash|tinder|3.5|dust+flame whip+snake ink+burst sweep+fog
Fan of Sparks|sunfire|3.8|fan+pyre bladeRain+vortex scythe+feather embers+blast
Flash Duel|jet|3.2|pearl+cross sword+bolt prongs+jet sweep+star
Smelter's Harvest|oil|4.4|field+pyre scythe+ink bladeRain+firewall rupture+dust
Turbine Heart|torch|4.6|gear+flame pump+core spokes+jet vortex+embers
Pressure Stack|oil|5.5|fog+pyre pump+teeth inferno+burst launch+dust
Piston Shot|oxide|3.3|pump+coil gear+bolt cannon+jet blast+shock
Circuit Overload|arcjet|4.6|grid+bolt roots+pump inferno+gear detonate+burst
Stellar Gearbox|flash|5.1|gear+orbit sun+spokes pump+cannon jet+star
Rotary Furnace|blaze|5.3|teeth+pyre vortex+gear inferno+arms bladeRain+dust
Pressure Relief|gas|3.8|fog+halo cage+pump burst+jet wavefront+blast
Core Meltdown|torch|5.8|core+field coil+gear sun+inferno burst+rupture
Detonation Chamber|tinder|4.6|pump+ark gear+cage pearl+jet detonate+shock
Hydraulic Hammer|jet|4.1|gear+wave pump+stream meteor+teeth wave+blast
Script of Soot|oil|4.2|pyre+fog ink+stream whip+glyph feather+dust
Sign of Noon|flash|4.6|sun+embers ink+cross rays+vortex star+rays
Night Script|demon|4.7|lune+pyre ink+lace eye+prongs scythe+embers
Knot of Sparks|icefire|3.8|pearl+whip lace+ink helix+jet arms+pyre
Brushstroke|blaze|3.2|stream+pyre ink+fan sweep+feather whip+blast
Seal of the Hearth|tinder|4.9|seal+flame ink+lotus cage+sun burst+fog
Vermilion Circle|demon|4.2|lune+ink portal+vortex glyph+arms blaze+shock
Storm Script|arcjet|5.3|veil+rain ink+bolt grid+whip inferno+jet
Record of Ashes|oil|4.6|roots+dust harp+ink clock+flame feather+embers
Firebird's Signature|plume|5.7|ink+pyre arch+feather bird+blaze sun+shower
Gale Wall|torch|4.9|dust+roots firewall+wavefront blaze+bolt shock+fog
Paladin's Mantle|flash|5.1|seal+arch blaze+sword ark+pyre fan+embers
Boiler Guard|oxide|4.4|pump+seal cage+firewall blast+gear vortex+shock
Sentinel Wings|jet|5.2|launch+flame bird+jet arch+vortex cross+feather
Cooling Dome|icefire|5.1|stream+fog ark+snow vortex+jet wave+embers
Charcoal Armor|oil|4.8|teeth+dust field+blaze cage+core rupture+firewall
Reactor Shield|gas|5.2|gear+core grid+vortex cage+orbit arms+jet
Escape Ring|sunfire|4.2|shock+seal blaze+vortex firewall+arch launch+pyre
Emergency Stairway|blaze|4.5|roots+pyre pump+helix gear+launch jet+fan
Rescue Curtain|plume|5.3|fog+veil heal+firewall lace+ark bird+embers
Suspended Burst|icefire|5.5|clock+gear burst+shock detonate+blast rupture+embers
Minute Without Heat|jet|5.8|lune+clock snow+flame vortex+inferno wavefront+pyre
Sparks in Amber|flash|5.7|core+pyre clock+field burst+halo arms+embers
Blade Intermission|arcjet|4.9|clock+sword bladeRain+jet cross+prongs sweep+burst
Interrupted Avalanche|icefire|6.1|snow+gear hail+shower meteor+inferno teeth+shock
Wind at Rest|gas|5.2|stream+feather clock+whip arms+vortex blast+jet
Swallowed Second|demon|5.9|clock+void flame+eye jet+cage detonate+scythe
Igniter Loop|oxide|5.6|coil+clock pump+gear cannon+bladeRain bolt+burst
Frozen Wings|plume|6.3|clock+veil bird+snow feather+blaze vortex+launch
End of Stillness|tinder|6.2|gear+grid clock+shower sun+firewall inferno+shock
Incandescent Tide|torch|5.4|flame+stream wavefront+vortex wave+burst horizon+pyre
Petrol Cascade|oil|5.1|fog+rain shower+firewall stream+inferno burst+embers
Abyssal Tide|icefire|5.5|coil+wave shell+jet snake+wavefront vortex+fog
Furnace Wind|oxide|4.1|teeth+embers stream+pump whip+wavefront blaze+dust
Chimney Breath|gas|4.8|fog+roots flame+helix snake+pyre arch+jet
Eclipse Heat|demon|6.2|sun+lune void+vortex rays+firewall detonate+shower
Plasma Thunder|arcjet|4.5|veil+bolt jet+spokes cannon+wavefront star+shock
Copper Aurora|gas|5.8|horizon+embers veil+firewall lace+bird coil+feather
Blazing Downpour|sunfire|4.7|rain+star shower+prongs hail+jet burst+wave
Storm Mane|jet|4.9|whip+pyre bolt+blaze wavefront+fan stream+blast
Crimson Lion|tinder|5.7|flame+eye prongs+blaze sun+vortex burst+teeth
Dragon of Burning Ore|torch|6.3|teeth+gear snake+inferno bird+prongs cannon+embers
Scarlet Swarm|demon|4.8|lotus+pyre arms+feather bladeRain+whip vortex+blast
Comet Tail|jet|4.7|pearl+launch arch+helix meteor+stream burst+star
Quicksilver Serpent|oxide|5.4|gear+coil snake+jet scale+sword sweep+rupture
Salamander Crown|gas|5.7|seal+teeth flame+crown snake+bladeRain wavefront+fog
Ash Moth|plume|5.6|veil+flame bird+lace eye+feather blaze+dust
Foundry Phoenix|sunfire|6.6|pump+launch gear+inferno bird+sun burst+feather
Hound's Roar|oil|4.3|fog+eye teeth+prongs wavefront+whip shock+star
Wolf Sun|flash|5.5|lune+flame rays+prongs sun+jet cross+blast
Subterranean Fire|oil|5.3|roots+pyre teeth+burst field+flame shock+dust
City Kindling|torch|6.1|grid+embers horizon+flame firewall+inferno detonate+fog
Dam Break|jet|5.2|ark+fog grid+rupture wavefront+wave stream+jet
River of Steel|oxide|5.4|gear+stream shower+bladeRain sweep+firewall blast+spokes
Piston Volcano|tinder|6.2|teeth+pump inferno+launch shower+burst rupture+fog
Rift of Wildfire|blaze|5.8|roots+bolt portal+flame bladeRain+inferno sweep+embers
Sky Ignition|icefire|6.4|veil+arms launch+jet sun+bolt horizon+detonate
Vertical Shock Front|arcjet|4.7|spokes+jet arch+cross vortex+cannon wavefront+blast
Crawling Fire|gas|4.9|roots+fog coil+whip flame+wave burst+firewall
Corequake|sunfire|6.3|core+shock teeth+bolt rupture+jet arms+inferno
Doom Chalice|demon|6.4|lotus+flame cage+sun void+burst launch+detonate
Beyond the Boiler Gate|oxide|6.6|gear+arch portal+pump gate+cannon meteor+firewall
Banner of Burning Night|plume|6.1|lune+horizon ink+harp bird+bladeRain inferno+feather
Ninth Orbit|jet|6.4|orbit+gear arms+jet shower+vortex sun+blast
Trial by Fire|flash|6.8|scale+flame sword+ink sun+bladeRain detonate+shock
Inner Sun|torch|6.4|core+orbit pearl+inferno sun+blaze rays+detonate
City of Smoke|oil|6.6|fog+field grid+teeth horizon+firewall shower+dust
Infinite Heat Threshold|icefire|6.9|gate+clock void+jet helix+inferno detonate+wavefront
Star's Last Flame|tinder|6.8|sun+arms void+rupture coil+blast bird+pyre
The Great Ignition|sunfire|7.2|seal+gear pump+vortex jet+inferno detonate+burst`.trim().split("\n");
	const quietVariants = /* @__PURE__ */ new Set([
		34,
		35,
		40,
		41,
		42,
		43,
		44,
		45,
		46,
		47,
		48,
		49,
		52,
		63
	]);
	return spellbook(scorebook).map((effect, i) => ({
		...effect,
		id: 3601 + i,
		kind: "pyre",
		cat: "pyrokinesis",
		inspiration: "Pyrokinesis",
		...quietVariants.has(i) ? { quietContacts: true } : {}
	}));
}
//#endregion
export { pyreCatalog as t };
