/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/core/controls.js
const range = (key) => ({
	type: "range",
	key
});
const select = (key, label, options, value) => ({
	type: "select",
	key,
	label,
	options,
	value
});
const hint = (text) => ({
	type: "hint",
	text
});
const pair = (...keys) => ({
	type: "pair",
	keys
});
const when = (test, ...rows) => rows.map((row) => ({
	...row,
	when: test
}));
const motifs = {
	4761: "Light vaults",
	4767: "Water ribbons",
	4773: "Fire orbs",
	4779: "Hearths"
};
function studyClip(start, pool) {
	const list = (s, ui) => pool ? ui.records.filter(pool) : [
		0,
		1,
		2,
		3,
		4,
		5
	].map((i) => ui.byId.get(start(s) + i)).filter(Boolean);
	return [
		select("studyClip", "Motif", motifs, (s) => pool ? 4767 : start(s)),
		select("studyClipID", "Composition", (s, ui) => Object.fromEntries(list(s, ui).map((e) => [e.id, ui.names(e)[0]])), (s) => s.id),
		hint((s, ui) => ui.names(s)[1])
	];
}
const portalRows = [
	select("realm", "Beyond the portal", [
		"Void",
		"Ringed planet",
		"Sunken city",
		"Event horizon"
	]),
	...when((s) => s.realm, range("depth")),
	range("aperture")
];
//#endregion
//#region src/packs/atlas/mini.js
const media = [
	"plasma",
	"mist",
	"flame",
	"shell"
];
const labels = {
	plasma: "Glow",
	mist: "Vapour",
	flame: "Flame",
	shell: "Wave shell",
	ring: "Rings",
	line: "Light trails",
	crystal: "Facets",
	rock: "Fragments",
	orb: "Beads",
	box: "Tiles",
	cone: "Spikes"
};
function isolate(frame, key) {
	const keep = media.indexOf(key);
	const noop = () => {};
	const mini = Object.create(frame);
	mini.fog = (x, y, z, rx, ry, rz, c, a, mode = 0, ax, ay, az) => {
		if (mode === keep) frame.fog(x, y, z, rx, ry, rz, c, a, mode, ax, ay, az);
	};
	mini.ring = key === "ring" ? frame.ring : noop;
	mini.line = (x, y, z, X, Y, Z, r, c, a) => {
		if (key === "line") frame.line(x, y, z, X, Y, Z, r, c, a);
	};
	mini.gem = (x, y, z, rx, ry, rz, c, a, ax, ay, az, shape = "crystal") => {
		if (key === shape) frame.gem(x, y, z, rx, ry, rz, c, a, ax, ay, az, shape);
	};
	return mini;
}
//#endregion
export { pair as a, select as c, hint as i, studyClip as l, labels as n, portalRows as o, media as r, range as s, isolate as t, when as u };
