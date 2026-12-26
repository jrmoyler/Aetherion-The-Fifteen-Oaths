import { Quaternion, Vector3 } from 'three';

// Banners and ornamental posts are not walls: a physical camera push would
// bounce the view on every crossing. Only cut their fragments between the
// camera and the upper body. The feather uses a stationary screen pattern.
export function createForegroundCutaway() {
  const chest = { value: new Vector3() }, inverse = new Quaternion();
  function update(camera, player) {
    const p = player?.position;
    if (!camera || !p) { chest.value.set(0, 0, 0); return; }
    // MeshStandardMaterial's vViewPosition points from fragment to eye.
    chest.value.subVectors(camera.position, p);
    chest.value.y -= (player.body?.height || 1.8) * .72;
    chest.value.applyQuaternion(inverse.copy(camera.quaternion).invert());
  }
  function bind(material, key) {
    if (/^(banner:|wood\.|bark\.|metal\.gold$)/.test(key)) cut(material, 'foreground-1');
  }
  // A boss is wider than the boom is long. When it stands between the lens and the hero, open a larger hole, and
  // clear whatever is right against the lens, so the player never looks out from inside it.
  function bindGiant(material) {
    if (!material?.isMeshStandardMaterial || material.userData.cutaway === chest) return;
    material.userData.cutaway = chest;
    cut(material, 'foreground-giant-1', 2.6, 4.5); material.needsUpdate = true;
  }
  function cut(material, tag, reach = .81, lens = 0) {
    const previous = material.onBeforeCompile;
    const program = material.customProgramCacheKey();
    material.customProgramCacheKey = () => program + ':' + tag;
    material.onBeforeCompile = function (shader, renderer) {
      previous.call(this, shader, renderer);
      shader.uniforms.uHeroView = chest;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uHeroView;')
        .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
          if (vViewPosition.z < uHeroView.z - .12) {
            vec2 delta = vViewPosition.xy * (uHeroView.z / vViewPosition.z) - uHeroView.xy;
            float d2 = dot(delta, delta);
            float open = smoothstep(${(reach * .2).toFixed(3)}, ${reach.toFixed(3)}, d2);
            ${lens ? `open = min(open, smoothstep(${(lens * .6).toFixed(2)}, ${lens.toFixed(2)}, vViewPosition.z));` : ''}
            if (open < 1.) {
              float pattern = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
              if (pattern >= open) discard;
            }
          }`);
    };
  }
  return { update, bind, bindGiant };
}
