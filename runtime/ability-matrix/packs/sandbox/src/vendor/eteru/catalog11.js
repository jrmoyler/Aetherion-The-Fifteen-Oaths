/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { t as spellbook } from "./spellbook.js";
//#region src/packs/ritual/catalog.js
function ritualCatalog() {
	const scorebook = `Red Star Oath|doom|6.8|script+pyre starseal+launch sun+spire detonate+burst
Scripture of Burning Skies|charm|6.1|ink+veil script+shower meteor+sigils detonate+shock
Spell of the Last Spark|bloodmoon|5.7|pearl+fog sigils+pyre script+void rays+detonate
Excess of Power|torch|5.9|rings+seal grid+flame script+inferno burst+blast
The Great Schism|doom|7.2|script+roots pyramid+bolt rupture+sun detonate+wavefront
Seven Hearths|charm|6.5|pyre+starseal crown+flame rings+shower blast+inferno
Chalice of Scarlet|bloodmoon|6.3|seal+lotus script+crown pearl+vortex burst+sun
Golden Exclamation|solar|5.6|glyph+harp launch+sigils spire+star detonate+spokes
Elemental Roar|oxide|6.7|wave+seal script+bolt field+inferno meteor+detonate
Night of Two Suns|demon|7.8|lune+sun script+orrery void+star detonate+arms
Call the Water Court|tide|6.2|rain+sigils shell+script crown+wave stream+lotus
Amphora of Clouds|sphere|5.7|pearl+rain cage+seal veil+wavefront shower+fog
Fountain Leap|deep|4.8|coil+wave launch+sigils burst+arch feather+rain
Seal of Deep Water|deep|6.3|script+coil void+shell snake+wave horizon+shock
Well of Blessings|tide|5.8|seal+fog rings+stream soul+heal crown+wave
Flood in a Bottle|sphere|5.4|pearl+wave pyramid+script rupture+wavefront stream+blast
Rain Bell|tide|5.6|ark+harp clock+sigils rain+spire shock+lotus
Sea Procession|deep|6.8|rain+arch shell+thorn script+snake crown+wave
Aqueous Maze|sphere|6.2|grid+seal rings+wave stream+lacework gate+rain
Great Cleansing Wave|tide|7.1|sigils+heal pearl+script bird+wavefront wave+star
Book of Winter Dust|lunar|5.3|dust+glyph snow+harp script+feather hail+shock
Icicle Vault|snow|5.7|seal+teeth ark+field thorn+hail rupture+star
Transmute Dew|tide|4.9|rain+roots lotus+sigils pearl+snow core+field
Frost on the Dial|lunar|6.3|clock+gear snow+script rings+field hail+burst
Hexagonal Tempest|snow|6.5|seal+snow sigils+bolt orrery+hail detonate+feather
Ice Road|sphere|5.5|grid+wave horizon+field arch+spire stream+snow
Captured Snowflake|snow|5.8|feather+rain cage+glyph snow+lacework heal+rupture
Frozen Bastion|lunar|6.2|seal+core teeth+script pyramid+snow ark+halo
Silver Slide|iron|4.4|pearl+seal sweep+hail wavefront+snow star+dust
Midnight Blizzard|lunar|6.8|lune+clock veil+script shower+hail vortex+snow
Absolution|halo|6.4|script+feather scale+heal starseal+bird launch+soul
Charm of Fortune|sigil|4.7|lotus+rain glyph+gear crown+pearl rays+feather
Daybreak Spell|solar|5.2|seal+horizon sun+lotus sigils+heal bird+star
Cloak of Patience|flora|5.4|roots+feather harp+lacework blaze+heal ark+soul
Healer's Crown|halo|5.9|rain+seal script+heal crown+core soul+launch
Verdant Sanctuary|root|6.2|roots+sigils thorn+lotus ark+script wave+bird
Garden Rebirth|sigil|6.6|dust+roots rain+heal spire+lotus arms+feather
Hidden Haven|breeze|5.7|fog+arch gate+lacework ark+heal veil+wave
Wheel of Redemption|halo|6.4|scale+seal script+gear orrery+heal star+shock
Dawn's Final Gift|solar|7.2|sun+star script+crown bird+spire detonate+heal
Summon a Tapestry|veil|4.6|harp+glyph grid+lace fan+sigils horizon+stream
Dance of Coins|brass|4.9|gear+seal orbit+sigils halo+crown blast+rain
Teleport Mishap|rune|5.2|seal+gate script+bolt eye+rupture detonate+dust
Lost Compass|arc|4.7|spokes+clock gear+star orrery+harp gate+launch
Apprentice Fireworks|plume|5.3|glyph+pyre launch+star burst+shower feather+detonate
Disobedient Dowser|sphere|4.9|pearl+sword sigils+roots bolt+stream wave+burst
The Hat Trick|charm|4.4|lune+fog pyramid+ink portal+fan bird+feather
Enchanted Carousel|flora|5.7|seal+gear rings+feather crown+arms burst+rain
Steal Fortune|dusk|5.4|glyph+pearl eye+scythe void+halo gate+star
Involuntary Exchange|veil|5.1|scale+sigils shell+gear gate+cross rupture+wave
Shadow Over the Tome|dusk|5.9|glyph+veil script+eye thorn+void soul+fog
Violet Edict|rune|5.4|starseal+ink grid+cage crown+prongs halo+burst
Dream Thief|veil|5.8|lune+fog lacework+eye portal+soul void+feather
Curse of the Red Bell|bloodmoon|6.1|ark+clock harp+script scythe+prongs shock+bladeRain
Venom Quill|venom|4.7|feather+ink sigils+fog snake+thorn wave+dust
Pact in the Dark|dusk|6.4|scale+ink script+void sword+crown bladeRain+gate
Tangle of Restless Spirits|rune|6.2|soul+seal lace+cage eye+orrery launch+veil
Briar Oath|venom|5.6|roots+glyph thorn+script snake+lotus rupture+fog
Rend the Spell|bloodmoon|6.7|script+grid ink+scythe cross+void burst+gate
Price of Immortality|demon|7.1|heal+clock soul+scale script+eye detonate+void
Approaching Lances|iron|5.7|seal+harp spire+sword thorn+bladeRain meteor+blast
Lightforged Hammer|halo|5.1|gear+star script+core launch+meteor shock+teeth
Armor of Enchanted Plates|iron|5.4|field+seal rings+gear ark+core sweep+halo
Sacred Riposte|solar|4.5|cross+heal sword+sigils prongs+star sweep+burst
Siege Tower|brass|6.8|teeth+script pump+spire gear+cannon detonate+rupture
Spiny Bastion|quake|5.8|roots+teeth thorn+pyramid field+seal ark+blast
Shield of Seven Vows|rune|5.6|starseal+halo script+grid ark+orbit shock+rays
Gilded Blade Verdict|brass|6.3|scale+gear sword+script bladeRain+spokes burst+star
Cursebreaker|sigil|5.2|void+glyph sword+heal cross+lacework rupture+soul
The Last Wall|iron|6.1|grid+teeth script+gear firewall+ark blast+field
Debt of Heaven|bolt|6.3|scale+veil script+bolt spire+rain shock+detonate
Ball Lightning|arc|4.8|coil+star pearl+bolt orrery+jet meteor+shock
Tempest Drums|bolt|5.6|rings+fog clock+rain bolt+spokes wavefront+blast
Cloudburst|breeze|5.8|veil+harp script+prongs fan+bolt shower+wave
Rune Relay|sphere|4.7|sigils+star grid+bolt ink+launch gate+blast
Magnetic Field|bolt|5.2|gear+coil halo+wave orrery+bolt rupture+shock
Goblet Tornado|breeze|5.4|lotus+seal helix+feather arms+wave launch+burst
Lightning Rod Array|iron|5.6|thorn+field grid+script bolt+core cannon+shock
Azure Tempest|sphere|6.2|rain+sigils veil+helix bolt+wavefront burst+spire
Night of a Thousand Bolts|bolt|7.1|lune+script halo+rain bolt+shower detonate+cross
The Great Star Chart|astral|6.2|grid+star sigils+orbit orrery+arms shower+veil
Astrolabe|nova|6.6|gear+spokes script+clock orrery+pearl star+gate
Horizon Breach|arc|6.3|horizon+seal cross+script portal+rupture gate+wavefront
Moon Vortex|lunar|5.7|lune+coil shell+sigils vortex+veil void+rain
Rosette of Three Worlds|rune|6.8|lacework+glyph script+orrery core+gate bird+arms
Cosmic Mirror|astral|6.1|portal+rain eye+grid veil+starseal cross+halo
Rain from Another Realm|nova|5.9|sigils+arch gate+orbit shower+bladeRain wave+shock
Captive Eclipse|bloodmoon|6.5|script+sun lune+cage void+thorn detonate+feather
Planetary Procession|astral|6.9|orbit+core orrery+halo rings+meteor burst+veil
Orbital Breakaway|nova|7.4|seal+orrery clock+orbit arms+rupture launch+detonate
Incantation Tower|doom|7.3|rings+script pyramid+harp spire+inferno detonate+shower
Cathedral of Fire|charm|7.1|arch+glyph script+thorn crown+sun detonate+wave
Break Seven Seals|rune|7.6|script+starseal halo+ink rupture+gate detonate+bladeRain
Forbidden Theatre|bloodmoon|7.8|horizon+veil harp+script bird+firewall detonate+fan
Fire Giant's Crown|torch|7.2|teeth+crown script+blaze sun+meteor inferno+detonate
End of the Calendar|nova|7.5|clock+sigils gear+script void+orrery detonate+grid
Prayer for Fire Rain|doom|7.9|script+heal launch+flame shower+sun detonate+pyre
Empire of Burning Roses|charm|7.8|roots+starseal script+lotus flame+lacework burst+detonate
The Final Paragraph|bloodmoon|8.1|ink+glyph script+rings starseal+cannon detonate+arms
Sun at World's End|doom|8.4|script+orrery crown+launch sun+inferno detonate+shock`.trim().split("\n");
	const quietVariants = /* @__PURE__ */ new Set([
		11,
		12,
		16,
		20,
		27,
		28,
		30,
		31,
		32,
		33,
		34,
		35,
		36,
		37,
		38,
		39,
		41,
		44,
		46,
		47,
		48,
		49,
		62,
		66
	]);
	return spellbook(scorebook).map((effect, i) => ({
		...effect,
		id: 4201 + i,
		kind: "ritual",
		cat: "grand-rituals",
		inspiration: "Grand Rituals",
		...quietVariants.has(i) ? { quietContacts: true } : {}
	}));
}
//#endregion
export { ritualCatalog as t };
