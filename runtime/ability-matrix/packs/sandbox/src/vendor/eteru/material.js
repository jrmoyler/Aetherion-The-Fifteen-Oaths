/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import * as T from "three";
//#region \0rolldown/runtime.js
var __defProp = Object.defineProperty;
var __exportAll = (all, no_symbols) => {
	let target = {};
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!no_symbols) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return target;
};
//#endregion
//#region src/core/glsl/envelope.js
const envelopeGate = "float gate(float t,float a,float b,float c,float d){return smoothstep(a,b,t)*(1.-smoothstep(c,d,t));}";
const envelopeBell = "float bell(float x){return smoothstep(0.,.15,x)*(1.-smoothstep(.85,1.,x));}";
const shaderMain = /\bvoid\s+main\s*\(\s*(?:void)?\s*\)/;
function wrapPlayEnvelope(fragmentShader) {
	if (fragmentShader.includes("uPlayEnvelope")) return fragmentShader;
	return "uniform float uPlayEnvelope;\n" + fragmentShader.replace(shaderMain, "void renderEffect()") + "\nvoid main(){ renderEffect(); gl_FragColor.a *= uPlayEnvelope; }";
}
//#endregion
//#region src/core/glsl/math.js
const sat = "float sat(float x){return clamp(x,0.,1.);}";
const parabolicBell = "float bell(float x){return sat(4.*x*(1.-x));}";
const sq = "float sq(float x){return x*x;}";
const unit = "float unit(float x){return clamp(x,0.,1.);}";
const polar = "vec2 polar(float a){return vec2(cos(a),sin(a));}";
const ridge = "float ridge(float x,float k){return exp(-abs(x)*k);}";
const rot = "mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}";
const rotFast = "mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}";
const turn = "mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}";
const spin = "mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}";
const rotateBy = "vec2 rotateBy(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}";
const tau = "const float TAU=6.28318530718;";
const pi = "const float PI=3.14159265359;";
//#endregion
//#region src/core/glsl/hash.js
const hash21_a = "float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}";
const hash21_b = "float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}";
const hash21_c = "float hash(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));v+=dot(v,v.zxy+31.71);return fract((v.x+v.z)*v.y);}";
const hash21_d = "float hash(vec2 p){vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));h+=dot(h,h.yzx+31.71);return fract((h.x+h.z)*h.y);}";
const hash21_e = "float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.19);return fract((a.x+a.y)*a.z);}";
const hash21_f = "float hash(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));v+=dot(v,v.yzx+23.17);return fract((v.x+v.z)*v.y);}";
const hash21_g = "float hash(vec2 p){vec3 k=fract(vec3(p.xyx)*vec3(.1131,.1013,.0973));k+=dot(k,k.yzx+17.71);return fract((k.x+k.y)*k.z);}";
const hash21_h = "float hash(vec2 p){vec3 h=fract(p.xyx*vec3(.103,.097,.083));h+=dot(h,h.yzx+26.12);return fract((h.x+h.z)*h.y);}";
const hash21_i = "float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1028,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}";
const hash21_sin = "float hash(vec2 p){return fract(sin(dot(p,vec2(13.71,79.7)))*4356.72);}";
const classicHash21 = "float hsh(vec2 p){vec3 p3=fract(p.xyx*vec3(.1031,.103,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}";
const frostHash21 = "float frost(vec2 p){vec3 t=fract(vec3(p.xyx)*.1031);t+=dot(t,t.zyx+31.71);return fract((t.x+t.y)*t.z);}";
const hash11_empower = "float hash(float p){return fract(sin(p*31.73+1.79)*37453.825);}";
const hash11_duel = "float hash(float n){return fract(sin(72.31*n+1.23)*735.536);}";
const hash11_psyche = "float hash(float n){return fract(sin(n*43.+.42)*8714.52);}";
const hash11_vault = "float hash(float a){return fract(sin(a*137.21+94.27)*6210.53);}";
const hash11_volley = "float hash(float x){return fract(sin(x*71.936+17.213+seed)*7977.1);}";
const hash11_electric = "float hash(float n){vec3 p=fract((n+.071*seed)*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}";
const hash11_siege = "float hash(float n){vec3 v=fract((n+.003*seed)*vec3(.1031,.1030,.0973));v+=dot(v,v.zxy+31.7);return fract((v.x+v.y)*v.z);}";
//#endregion
//#region src/core/glsl/noise.js
const lattice = (name, hash = "hash") => `float ${name}(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(${hash}(i),${hash}(i+vec2(1.,0.)),f.x),mix(${hash}(i+vec2(0.,1.)),${hash}(i+1.),f.x),f.y);}`;
const noise2d = lattice("noise");
const n2 = lattice("n2");
const noise2 = lattice("noise2");
const fog = lattice("fog");
const cloud2d = lattice("cloud");
const classicNoise = lattice("noise2d", "hsh");
const frostNoise = lattice("grain", "frost");
const floorGrain = lattice("grain", "rnd");
const grain = lattice("grain");
const dust = lattice("dust");
const classicMist = "float mist(vec2 p){return .56*noise2d(p)+.29*noise2d(p*2.15+1.)+.15*noise2d(p*4.4-3.);}";
const frostCloud = `float cloud(vec2 p){
  mat2 m=mat2(1.74,1.17,-1.17,1.74);
  float s=.54*grain(p);
  p=m*p+4.3;
  s+=.275*grain(p);
  p=m*p+9.1;
  s+=.135*grain(p);
  return s+.05*grain(m*p+5.);
}`;
const noiseGrid1d = "float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float z=i.x+73.*i.y;return mix(mix(hash(z),hash(z+1.),f.x),mix(hash(z+73.),hash(z+74.),f.x),f.y);}";
const fbm3 = "float fbm(vec2 p){return .57*noise(p)+.29*noise(p*2.08+17.28)+.14*noise(p*4.77);}";
const fbmVortex = "float fbm(vec2 p){return n2(p)*.57+n2(p*2.13)*.29+n2(p*4.5)*.14;}";
const fbmRot4 = (fine = true) => `float fbm(vec2 p){mat2 m=mat2(1.61,1.39,-1.39,1.61);float v=.55*noise(p);p=m*p+seed;v+=.27*noise(p);p=m*p;v+=.13*noise(p);${fine ? "v+=.05*noise(m*p);" : ""}return v;}`;
function atlasFieldNoise(detailed, water = false) {
	return `float N(vec2 uv){
    vec2 f=fract(uv);
    return texture2D(atlas,(floor(uv)+f*f*(3.-2.*f)+.5)${water ? "*(1./256.)" : "/256."}).r;
  }
  float V(vec2 m){
    const mat2 r=mat2(1.59,1.39,-1.39,1.59);
    float v=.55*N(m);m=r*m+18.47;
    v+=.26*N(m);
    ${detailed ? "m=r*m+11.25;v+=.13*N(m)+.06*N(r*m);return v;" : water ? "return v*1.234568;" : "return v+.095;"}
  }`;
}
//#endregion
//#region src/core/glsl/style.js
const STYLE_INDEX = {
	cinematic: 0,
	natural: 1,
	stylized: 2,
	toon: 3
};
function lookIndex(style) {
	if (typeof style === "number") return style;
	return STYLE_INDEX[style] ?? 0;
}
const styleHelpers = `
bool isCinematic(float m){return m<.5;}
bool isNatural(float m){return m>=.5&&m<1.5;}
bool isStylized(float m){return m>=1.5&&m<2.5;}
bool isToon(float m){return m>=2.5;}
float stylePick(float m,float c,float n,float s,float t){return m<.5?c:m<1.5?n:m<2.5?s:t;}
`.trim();
//#endregion
//#region src/core/glsl/index.js
var glsl_exports = /* @__PURE__ */ __exportAll({
	GLSL_CHUNKS: () => GLSL_CHUNKS,
	STYLE_INDEX: () => STYLE_INDEX,
	atlasFieldNoise: () => atlasFieldNoise,
	classicHash21: () => classicHash21,
	classicMist: () => classicMist,
	classicNoise: () => classicNoise,
	cloud2d: () => cloud2d,
	dust: () => dust,
	envelopeBell: () => envelopeBell,
	envelopeGate: () => envelopeGate,
	fbm3: () => fbm3,
	fbmRot4: () => fbmRot4,
	fbmVortex: () => fbmVortex,
	floorGrain: () => floorGrain,
	fog: () => fog,
	frostCloud: () => frostCloud,
	frostHash21: () => frostHash21,
	frostNoise: () => frostNoise,
	grain: () => grain,
	hash11_duel: () => hash11_duel,
	hash11_electric: () => hash11_electric,
	hash11_empower: () => hash11_empower,
	hash11_psyche: () => hash11_psyche,
	hash11_siege: () => hash11_siege,
	hash11_vault: () => hash11_vault,
	hash11_volley: () => hash11_volley,
	hash21_a: () => hash21_a,
	hash21_b: () => hash21_b,
	hash21_c: () => hash21_c,
	hash21_d: () => hash21_d,
	hash21_e: () => hash21_e,
	hash21_f: () => hash21_f,
	hash21_g: () => hash21_g,
	hash21_h: () => hash21_h,
	hash21_i: () => hash21_i,
	hash21_sin: () => hash21_sin,
	lookIndex: () => lookIndex,
	n2: () => n2,
	noise2: () => noise2,
	noise2d: () => noise2d,
	noiseGrid1d: () => noiseGrid1d,
	parabolicBell: () => parabolicBell,
	pi: () => pi,
	polar: () => polar,
	resolveChunks: () => resolveChunks,
	ridge: () => ridge,
	rot: () => rot,
	rotFast: () => rotFast,
	rotateBy: () => rotateBy,
	sat: () => sat,
	shaderMain: () => shaderMain,
	spin: () => spin,
	sq: () => sq,
	styleHelpers: () => styleHelpers,
	tau: () => tau,
	turn: () => turn,
	unit: () => unit,
	wrapPlayEnvelope: () => wrapPlayEnvelope
});
const GLSL_CHUNKS = {
	sat,
	sq,
	parabolicBell,
	unit,
	polar,
	ridge,
	rot,
	rotFast,
	turn,
	spin,
	rotateBy,
	tau,
	pi,
	hash21_a,
	hash21_b,
	hash21_c,
	hash21_d,
	hash21_e,
	hash21_f,
	hash21_g,
	hash21_h,
	hash21_i,
	hash21_sin,
	classicHash21,
	frostHash21,
	hash11_empower,
	hash11_duel,
	hash11_psyche,
	hash11_vault,
	hash11_volley,
	hash11_electric,
	hash11_siege,
	noise2d,
	n2,
	noise2,
	fog,
	cloud2d,
	classicNoise,
	classicMist,
	frostNoise,
	floorGrain,
	grain,
	dust,
	frostCloud,
	noiseGrid1d,
	fbm3,
	fbmVortex,
	envelopeGate,
	envelopeBell,
	styleHelpers
};
function resolveChunks(chunks = []) {
	const seen = /* @__PURE__ */ new Set(), out = [];
	for (const item of [].concat(chunks)) {
		if (!item) continue;
		const code = GLSL_CHUNKS[item] ?? item;
		if (seen.has(code)) continue;
		seen.add(code);
		out.push(code);
	}
	return out.join("\n");
}
const shaderCache = /* @__PURE__ */ new Map();
let cacheHits = 0;
let cacheMisses = 0;
let nextShaderKey = 1;
function injectBeforeMainEnd(fragment) {
	if (fragment.includes("#include <colorspace_fragment>")) return fragment;
	const idx = fragment.lastIndexOf("}");
	if (idx < 0) return fragment + "\n#include <colorspace_fragment>\n";
	return fragment.slice(0, idx) + "\n#include <colorspace_fragment>\n" + fragment.slice(idx);
}
function prependChunks(source, chunks) {
	const code = resolveChunks(chunks);
	return code ? code + "\n" + source : source;
}
function compileShaderPair({ vertex, fragment, vertexChunks, fragmentChunks, chunks, colorspace = true, envelope = false }) {
	const vAll = [...chunks || [], ...vertexChunks || []];
	const fAll = [...chunks || [], ...fragmentChunks || []];
	const cacheKey = JSON.stringify([
		vertex?.length,
		fragment?.length,
		vAll,
		fAll,
		colorspace !== false,
		!!envelope
	]) + vertex + fragment;
	const cached = shaderCache.get(cacheKey);
	if (cached) {
		cacheHits++;
		shaderCache.delete(cacheKey);
		shaderCache.set(cacheKey, cached);
		return cached;
	}
	cacheMisses++;
	let vs = prependChunks(vertex, vAll);
	let fs = prependChunks(fragment, fAll);
	if (colorspace !== false) fs = injectBeforeMainEnd(fs);
	if (envelope) fs = wrapPlayEnvelope(fs);
	const entry = {
		vertexShader: vs,
		fragmentShader: fs,
		key: nextShaderKey++
	};
	if (shaderCache.size === 1536) shaderCache.delete(shaderCache.keys().next().value);
	shaderCache.set(cacheKey, entry);
	return entry;
}
function applyPlayEnvelope(material, powerUniform) {
	if (!material?.isShaderMaterial || material.uniforms.uPlayEnvelope) return material;
	material.uniforms = {
		...material.uniforms,
		uPlayEnvelope: powerUniform
	};
	material.fragmentShader = wrapPlayEnvelope(material.fragmentShader);
	material.needsUpdate = true;
	return material;
}
function bindDrawUniforms(material, uniforms) {
	const compile = material.onBeforeCompile;
	const key = material.customProgramCacheKey();
	material.onBeforeCompile = function(shader, renderer) {
		compile.call(this, shader, renderer);
		shader.uniforms = {
			...shader.uniforms,
			...uniforms
		};
	};
	material.customProgramCacheKey = () => key;
	return material;
}
function fxMaterial(opts = {}) {
	const { vertex = opts.vertexShader, fragment = opts.fragmentShader, uniforms = {}, chunks, vertexChunks, fragmentChunks, look, envelope = false, colorspace = true, blend, depth, vertexShader: _vs, fragmentShader: _fs, ...rest } = opts;
	const compiled = compileShaderPair({
		vertex,
		fragment,
		vertexChunks,
		fragmentChunks,
		chunks,
		colorspace,
		envelope: Boolean(envelope)
	});
	const finalUniforms = uniforms === null ? void 0 : { ...uniforms };
	if (finalUniforms) {
		if (look !== void 0 && !("uLook" in finalUniforms)) finalUniforms.uLook = typeof look === "object" && look !== null && "value" in look ? look : { value: lookIndex(look) };
		if (envelope && !("uPlayEnvelope" in finalUniforms)) finalUniforms.uPlayEnvelope = typeof envelope === "object" && "value" in envelope ? envelope : { value: 1 };
	}
	const params = {
		...rest,
		vertexShader: compiled.vertexShader,
		fragmentShader: compiled.fragmentShader
	};
	if (finalUniforms !== void 0) params.uniforms = finalUniforms;
	if (blend !== void 0 && params.blending === void 0) params.blending = blend;
	if (depth !== void 0 && params.depthWrite === void 0) params.depthWrite = depth;
	const mat = new T.ShaderMaterial(params);
	mat.userData.fxShaderKey = compiled.key;
	return mat;
}
//#endregion
export { sat as A, hash11_volley as C, polar as D, parabolicBell as E, __exportAll as F, sq as M, unit as N, ridge as O, shaderMain as P, hash11_siege as S, hash21_b as T, noise2d as _, atlasFieldNoise as a, frostHash21 as b, cloud2d as c, fbmVortex as d, frostCloud as f, noise2 as g, n2 as h, glsl_exports as i, spin as j, rot as k, dust as l, grain as m, bindDrawUniforms as n, classicMist as o, frostNoise as p, fxMaterial as r, classicNoise as s, applyPlayEnvelope as t, fbmRot4 as u, noiseGrid1d as v, hash21_a as w, hash11_electric as x, classicHash21 as y };
