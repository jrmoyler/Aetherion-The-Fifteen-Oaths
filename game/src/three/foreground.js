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
    if (!/^(banner:|wood\.|bark\.|metal\.gold$)/.test(key)) return;
    const previous = material.onBeforeCompile;
    const program = material.customProgramCacheKey();
    material.customProgramCacheKey = () => program + ':foreground-1';
    material.onBeforeCompile = function (shader, renderer) {
      previous.call(this, shader, renderer);
      shader.uniforms.uHeroView = chest;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uHeroView;')
        .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
          if (vViewPosition.z < uHeroView.z - .12) {
            vec2 delta = vViewPosition.xy * (uHeroView.z / vViewPosition.z) - uHeroView.xy;
            float d2 = dot(delta, delta);
            if (d2 < .81) {
              float pattern = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
              if (pattern >= smoothstep(.16, .81, d2)) discard;
            }
          }`);
    };
  }
  return { update, bind };
}
