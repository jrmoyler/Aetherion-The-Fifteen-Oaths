/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/core/dispose.js
function releaseResources(roots, geometries = [], materials = []) {
	const resources = /* @__PURE__ */ new Set();
	function collectGeometry(geometry) {
		if (geometry && !geometry.userData?.shared) resources.add(geometry);
	}
	function collectTexture(texture) {
		if (texture?.isTexture && !texture.userData?.shared && !texture.isRenderTargetTexture && !texture.renderTarget) resources.add(texture);
	}
	function collectMaterial(material) {
		if (!material || material.userData?.shared || resources.has(material)) return;
		if (Array.isArray(material)) {
			for (const entry of material) collectMaterial(entry);
			return;
		}
		resources.add(material);
		for (const field of Object.values(material)) collectTexture(field);
		for (const uniform of Object.values(material.uniforms ?? {})) {
			const value = uniform?.value;
			if (Array.isArray(value)) for (const entry of value) collectTexture(entry);
			else collectTexture(value);
		}
	}
	function collect(object) {
		if (!object.isSprite) collectGeometry(object.geometry);
		if (object.isInstancedMesh) resources.add(object);
		collectMaterial(object.material);
	}
	for (const root of roots) root.traverse(collect);
	for (const geometry of geometries) collectGeometry(geometry);
	for (const material of materials) collectMaterial(material);
	for (const resource of resources) resource.dispose();
}
function disposeTree(root) {
	releaseResources([root]);
	root.removeFromParent();
}
//#endregion
export { releaseResources as n, disposeTree as t };
