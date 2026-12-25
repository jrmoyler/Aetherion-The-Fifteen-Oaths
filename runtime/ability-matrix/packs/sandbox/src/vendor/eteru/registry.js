/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/core/registry.js
const kindFields = {
	kind: "renderer name stored in records (`kind`) and in layer lists (`mods`)",
	defaults: "record fields filled when missing",
	normalize: "(record) => void: catalog clean-up applied once to built-in records",
	duration: "(state, record) => seconds for an edited record",
	period: "(record, ctx) => emitter period of classic records in seconds",
	marks: "(state) => [[at, label]]: timeline marks before contacts and phases are read",
	phases: "[[at, label]]: default marks of one-shots",
	loopMarks: "false keeps `phases` for loops instead of quarter-cycle marks",
	cueStarts: "(state) => [onset fractions] of the named cues of one take",
	score: "{author(s, l), barrier, marks(s), ending, layered, direct(s, i, key, lines), trim, debris}: phase score, see catalog/score.js",
	search: "library data: tags, theme, reference, family filters, series, study",
	preview: "Actor action or (record) => action, optional renderer-local launch coordinates",
	contacts: "(state) => [{at, type, power, span, x, y}]: timed physical contacts",
	controls: "editor controls as data, rendered by ui/inspector.js and ui/controls.js",
	params: "parameter JSON Schema properties {name: {type, minimum?, maximum?, enum?, default?, description?, ...}} for render.params",
	interface: "component interface {inputs, anchors, events, actions} declared by this kind"
};
const runtimeFields = {
	kind: "kind the runtime belongs to (declared by a light descriptor)",
	render: "(group, recipe) => update(t, wx, wz): authored renderer used in every look",
	detailed: "classic kinds: renderer for the cinematic and natural looks",
	basic: "classic kinds: renderer for stylized and cartoon looks (default: the fallback kind)",
	detailedWhen: "(config) => true to use `detailed` in every look",
	upgrade: "(recipe) => renderer that replaces the main layer of reviewed recipes, or null",
	wetLens: "main layer gets the wet lens in Ice, Water and Arcane presets",
	loopRestart: "looping clock restarts at the loop point instead of carrying turbulence",
	windClock: "(state, t) => gust clock for windAt()",
	camera: "director, storyboard and lens data, see engine/director.js and engine/storyboard.js",
	flat: "(ctx, recipe, t, wx, wz, kit) => void: 2D fallback drawing (kit: alpha, picture, state)",
	covers: "mod layers the main 2D plate already contains",
	look: "{light, glow, hot, fiery, steady, close, cycle}: scene light and film data, see engine/scene.js and engine/film.js",
	pick: "{active(s), limit, aim(s, x, y, uv) => [patch, at], surface(s, uv), flat(s, x, y)}: aiming by click"
};
const packFields = {
	key: "stable pack key, the `<pack>` part of `<pack>:<slug>` keys in ids.lock.json",
	label: "category label of the pack in the library",
	categories: "[{key, label}] when the pack fills several categories (default: one from key and label)",
	kinds: "light kind descriptors the pack brings",
	catalog: "() => records of the pack",
	search: "library shelf data: reference tags, collection theme"
};
const packRuntimeFields = {
	key: "key of the light pack descriptor",
	kinds: "runtime kind descriptors of the pack",
	fallback: "runtime descriptor for kinds nobody declared (old layer names)",
	layers: "[{key, build(node, recipe) => tick|null, main, supports(state)}]: shared layers the engine adds on top of every kind (main: only on the main layer)"
};
function check(d, fields, what) {
	for (const key of Object.keys(d)) if (!Object.hasOwn(fields, key)) throw Error(what + ": unknown field `" + key + "`" + (Object.hasOwn(runtimeFields, key) && fields === kindFields ? " (a runtime field: declare it with defineRuntime)" : ""));
}
const validName = (v) => typeof v === "string" && v.length > 0;
function defineKind(d) {
	if (!validName(d?.kind)) throw Error("defineKind: `kind` is required");
	check(d, kindFields, "kind " + d.kind);
	return Object.freeze(d);
}
function definePack(d) {
	if (!validName(d?.key)) throw Error("definePack: `key` is required");
	check(d, packFields, "pack " + d.key);
	for (const k of d.kinds ?? []) if (!Object.isFrozen(k)) throw Error("pack " + d.key + ": kinds must come from defineKind()");
	return Object.freeze({
		...d,
		kinds: d.kinds ?? []
	});
}
function defineRuntime(d) {
	if (!validName(d?.kind)) throw Error("defineRuntime: `kind` is required");
	check(d, runtimeFields, "runtime " + d.kind);
	return Object.freeze(d);
}
function definePackRuntime(d) {
	if (!validName(d?.key)) throw Error("definePackRuntime: `key` is required");
	check(d, packRuntimeFields, "pack runtime " + d.key);
	return Object.freeze({
		...d,
		kinds: d.kinds ?? []
	});
}
const kinds = /* @__PURE__ */ new Map();
const packs = [];
const byKey = /* @__PURE__ */ new Map();
const runtimes = /* @__PURE__ */ new Map();
const layers = [];
const loaded = /* @__PURE__ */ new Set();
const loaders = /* @__PURE__ */ new Map();
const kindOwner = /* @__PURE__ */ new Map();
const inflight = /* @__PURE__ */ new Map();
const none = Object.freeze({});
let fallback = Object.freeze({ kind: "*" });
let runtimeFallback = Object.freeze({ kind: "*" });
let ready = false;
function register(...list) {
	for (const p of list) {
		if (byKey.has(p.key)) throw Error("pack " + p.key + " is registered twice");
		byKey.set(p.key, p);
		packs.push(p);
		for (const k of p.kinds) {
			if (kinds.has(k.kind)) throw Error("kind " + k.kind + " is declared twice");
			kinds.set(k.kind, k);
			kindOwner.set(k.kind, p.key);
		}
	}
}
function registerLoader(key, kindList, load) {
	loaders.set(key, load);
	for (const k of kindList) kindOwner.set(k, key);
}
const isPackRuntime = (v) => v && typeof v === "object" && typeof v.key === "string" && Array.isArray(v.kinds);
function collectRuntimes(mod) {
	if (!mod) return [];
	if (isPackRuntime(mod)) return [mod];
	if (Array.isArray(mod)) return mod.filter(isPackRuntime);
	const out = [];
	if (mod.default) out.push(...collectRuntimes(mod.default));
	for (const [k, v] of Object.entries(mod)) if (k !== "default") out.push(...collectRuntimes(v));
	return out;
}
function isKindLoaded(kind) {
	return runtimes.has(kind) || loaded.has("classic") && !kindOwner.has(kind);
}
const packKeyForKind = (kind) => kindOwner.get(kind) ?? "classic";
async function ensurePack(key) {
	if (!key || loaded.has(key)) return;
	if (inflight.has(key)) return inflight.get(key);
	const load = loaders.get(key);
	if (!load) return;
	const p = Promise.resolve(load()).then((mod) => {
		registerRuntime(...collectRuntimes(mod));
	}).finally(() => inflight.delete(key));
	inflight.set(key, p);
	return p;
}
async function ensureKinds(list) {
	const need = /* @__PURE__ */ new Set();
	if (loaders.has("classic") && !loaded.has("classic")) need.add("classic");
	for (const kind of list ?? []) {
		if (!kind) continue;
		const owner = packKeyForKind(kind);
		if (owner && !loaded.has(owner)) need.add(owner);
	}
	if (need.size) await Promise.all([...need].map(ensurePack));
}
function registerRuntime(...list) {
	for (const p of list) {
		if (loaded.has(p.key)) continue;
		if (!byKey.has(p.key) && p.key !== "*") throw Error("pack runtime " + p.key + " has no light descriptor");
		loaded.add(p.key);
		if (p.fallback) runtimeFallback = p.fallback;
		if (p.layers) layers.push(...p.layers);
		for (const k of p.kinds) {
			if (runtimes.has(k.kind)) continue;
			if (!kinds.has(k.kind)) throw Error("runtime of kind " + k.kind + " has no light descriptor");
			runtimes.set(k.kind, k);
		}
	}
	ready = true;
}
function need() {
	if (!ready) throw Error("Kind runtimes are not loaded: import src/runtime.js before rendering, drawing or directing an effect");
}
const kindOf = (kind) => kinds.get(kind) ?? fallback;
const allKinds = () => [...kinds.values()];
const allPacks = () => packs;
const runtimeReady = () => ready;
const runtimeOf = (kind) => {
	need();
	return runtimes.get(kind) ?? runtimeFallback;
};
const fallbackRuntime = () => {
	need();
	return runtimeFallback;
};
const sharedLayers = () => {
	need();
	return layers;
};
const cameraOf = (s) => runtimeOf(s.kind).camera ?? none;
const controlsOf = (s) => kindOf(s.kind).controls ?? none;
//#endregion
export { sharedLayers as _, defineKind as a, defineRuntime as c, isKindLoaded as d, kindOf as f, runtimeReady as g, runtimeOf as h, controlsOf as i, ensureKinds as l, registerLoader as m, allPacks as n, definePack as o, register as p, cameraOf as r, definePackRuntime as s, allKinds as t, fallbackRuntime as u };
