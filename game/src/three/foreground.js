import { Quaternion, Vector3 } from 'three';

// Banners and ornamental posts are not walls: a physical camera push would
// bounce the view on every crossing. Only cut their fragments between the
// camera and the upper body. The feather uses a stationary screen pattern.
export function createForegroundCutaway() {
  const chest = { value: new Vector3() }, hero = { value: new Vector3(0, -1e5, 0) }, inverse = new Quaternion();
  function update(camera, player) {
    const p = player?.position;
    if (!camera || !p) { chest.value.set(0, 0, 0); hero.value.set(0, -1e5, 0); return; }
    hero.value.copy(p); hero.value.y += (player.body?.height || 1.8) * .5;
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
  function bindGiant(material) { open(material, 'foreground-giant-1', 2.6, 4.5); }
  // Anyone else who steps between the lens and the hero, a stag as much as a friend: a hole of the hero's own size, and
  // only what is about to touch the lens thins out, so that a beast fighting at the hero's side stays whole.
  // `who.aside` rises while that body stands in the way (stepAside): all of it thins, so that what is left of a stag
  // reads as a beast seen through and not as one that lost its head.
  function bindBody(material, who) { open(material, 'foreground-body-1', 1.5, 2.2, who.aside ??= { value: 0 }); }
  // Crags, sea stacks and trees: what the boom does not collide with opens around the hero, and is gone at the lens.
  function bindScenery(material) { open(material, 'foreground-scenery-2', 4.2, 2.4, null, '#include <clipping_planes_fragment>', .4); return material; }
  const eye = new Vector3(), line = new Vector3(), spot = new Vector3();
  function stepAside(camera, player, bodies, dt) {
    const p = player?.position; if (!camera) return;
    if (p) { eye.copy(camera.position); line.copy(p).sub(eye); line.y += (player.body?.height || 1.8) * .62; }
    const long = line.length();
    bodies.forEach((a) => {
      if (!a.aside) return; let want = 0;
      if (p && a !== player && a.visible !== false && long > .5) {
        const scale = a.root?.scale?.y ?? 1, tall = (a.body?.height ?? 1.8) * scale, wide = Math.max(.45, (a.body?.radius ?? .5) * scale);
        spot.copy(a.position).sub(eye); spot.y += tall * .5; const along = spot.dot(line) / long;
        if (along > -.3 && along < long - .35) { spot.addScaledVector(line, -along / long); want = Math.hypot(spot.x, spot.z) < wide + .55 && Math.abs(spot.y) < tall * .5 + .8 ? 1 : 0; }
      }
      const v = a.aside.value; a.aside.value = v < want ? Math.min(want, v + dt * 5) : Math.max(want, v - dt * 3);
    });
  }
  function open(material, tag, reach, lens, aside, at, clear) {
    if (!material?.isMeshStandardMaterial || material.userData.cutaway === chest) return;
    material.userData.cutaway = chest;
    cut(material, tag, reach, lens, aside, at, clear); material.needsUpdate = true;
  }
  function cut(material, tag, reach = .81, lens = 0, aside = null, at = '#include <alphatest_fragment>', clear = .2) {
    const previous = material.onBeforeCompile;
    const program = material.customProgramCacheKey();
    material.customProgramCacheKey = () => program + ':' + tag;
    material.onBeforeCompile = function (shader, renderer) {
      previous.call(this, shader, renderer);
      shader.uniforms.uHeroView = chest; if (aside) shader.uniforms.uAside = aside;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform vec3 uHeroView;${aside ? 'uniform float uAside;' : ''}`)
        .replace(at, `${at}
          if (vViewPosition.z < uHeroView.z - .12) {
            vec2 delta = vViewPosition.xy * (uHeroView.z / vViewPosition.z) - uHeroView.xy;
            float d2 = dot(delta, delta);
            float open = smoothstep(${(reach * clear).toFixed(3)}, ${reach.toFixed(3)}, d2);
            ${lens ? `open = min(open, smoothstep(${(lens * .6).toFixed(2)}, ${lens.toFixed(2)}, vViewPosition.z));` : ''}
            ${aside ? 'open *= 1. - .62 * uAside;' : ''}
            if (open < 1.) {
              float pattern = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
              if (pattern >= open) discard;
            }
          }`);
    };
  }
  return { hero, update, bind, bindGiant, bindBody, bindScenery, stepAside };
}
/** One for the whole landscape: its materials are made long before there is a hero to clear the view for. */
export const scenery = createForegroundCutaway();
