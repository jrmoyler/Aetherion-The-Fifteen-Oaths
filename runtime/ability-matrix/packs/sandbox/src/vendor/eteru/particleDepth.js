/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { P as shaderMain } from "./material.js";
import * as T from "three";
//#region src/engine/particleDepth.js
const passes = /* @__PURE__ */ new WeakMap();
const installed = /* @__PURE__ */ new WeakSet();
const depthSource = `
uniform highp sampler2D uParticleDepth;
uniform vec4 uParticleProjection;
uniform float uSoftDistance;
float particleDistance(float raw) {
  #ifdef USE_REVERSED_DEPTH_BUFFER
    float z=raw;
  #else
    float z=raw*2.-1.;
  #endif
  vec4 p=uParticleProjection;
  return (p.y-z*p.w)/(p.x-z*p.z);
}
float particleContact(){
  if(uSoftDistance<=0.)return 1.;
  float z=texelFetch(uParticleDepth,ivec2(gl_FragCoord.xy),0).r;
  #ifdef USE_REVERSED_DEPTH_BUFFER
    if(z<=0.)return 1.;
  #else
    if(z>=1.)return 1.;
  #endif
  float gap=particleDistance(z)-particleDistance(gl_FragCoord.z);
  return smoothstep(0.,uSoftDistance,gap);
}
`;
function sampleParticleDepth(renderer, camera, depth, projection) {
	return passes.get(renderer)?.sample(camera, depth, projection) ?? false;
}
function installSoftParticles(root) {
	root.traverse((obj) => {
		const mat = obj.material, g = obj.geometry;
		if (!mat?.isShaderMaterial || installed.has(mat) || !mat.transparent || mat.depthWrite || !mat.depthTest || mat.uniforms.uParticleDepth || !shaderMain.test(mat.fragmentShader) || !mat.fragmentShader.includes("gl_FragColor") || mat.fragmentShader.includes("gl_FragDepth")) return;
		const billboard = obj.isPoints || g?.isInstancedBufferGeometry && g.attributes.position?.count <= 8;
		const width = mat.userData.softDistance ?? (billboard ? .12 : 0);
		if (!(width > 0)) return;
		const depth = { value: null }, projection = { value: new T.Vector4() }, fade = { value: 0 };
		installed.add(mat);
		const output = mat.premultipliedAlpha ? "gl_FragColor" : "gl_FragColor.a";
		const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey();
		mat.customProgramCacheKey = () => key + "|particleDepth|" + output;
		mat.onBeforeCompile = function(shader, renderer) {
			compile.call(this, shader, renderer);
			shader.uniforms = {
				...shader.uniforms,
				uParticleDepth: depth,
				uParticleProjection: projection,
				uSoftDistance: fade
			};
			shader.fragmentShader = depthSource + shader.fragmentShader.replace(shaderMain, "void particleSurface()") + "\nvoid main(){particleSurface();" + output + "*=particleContact();}\n";
		};
		const before = mat.onBeforeRender;
		mat.onBeforeRender = function(renderer, scene, camera, ...args) {
			before.call(this, renderer, scene, camera, ...args);
			fade.value = sampleParticleDepth(renderer, camera, depth, projection) ? width : 0;
		};
	});
}
//#endregion
export { installSoftParticles as n, sampleParticleDepth as r, depthSource as t };
