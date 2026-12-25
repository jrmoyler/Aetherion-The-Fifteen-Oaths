// All values are relative to the resident's own orbit. Both irises move
// together under stationary lids. Only the lid morph closes the aperture.
import { Vector2 } from 'three';
import { inlayPulse } from '../char-material-model.js';

const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export function portraitMotion(seed, lids, eyes, pulse) {
  let clock = seed * .317 + .7, combat = 0;
  const gaze = new Vector2();
  function pose(dt, animator) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    clock += dt;
    const dead = animator.state === 'dead';
    const active = /^(attack|cast)/.test(animator.action);
    combat = active ? 1 : Math.max(0, combat - dt * .45);
    if (pulse) pulse.value = inlayPulse(clock, Math.min(1, combat * 1.4));

    // A fast downstroke, brief closure and slower release. Alternate a
    // short and long interval to avoid a row of sentries blinking in time.
    const cycle = 7.73 + seed * .131;
    let phase = clock % cycle;
    if (phase >= cycle * .42) phase -= cycle * .42;
    const blink = dead ? 1 : ease(phase / .066) * (1 - ease((phase - .086) / .116));
    for (const lid of lids) lid.morphTargetInfluences[0] = blink;
    for (const eye of eyes) eye.scale.y = Math.max(.015, 1 - blink);

    // A small refixation between holds. The graph already steers the head
    // towards its target, so reduce wander when a target has its attention.
    const hold = clock / 1.13, i = Math.floor(hold), t = ease((hold - i) * 18);
    const amount = dead || active ? 0 : 1 - .85 * Math.min(1, animator.lookAt ? animator.lookWeight ?? 0 : 0);
    const a = i * 2.4 + seed, b = i * 4.81 + seed;
    gaze.set(.064 * amount * ((1 - t) * Math.sin(a) + t * Math.sin(a + 2.4)),
             .024 * amount * ((1 - t) * Math.cos(b) + t * Math.cos(b + 4.81)));
    return blink;
  }
  return { gaze, pose };
}

// The Rime court has separate sculpted eyes and lashes. Its landmarks are
// metres in mesh space and differ from the plate worn by the playable hero.
export function animateRimeEyes(body) {
  const eyes = body.meshes.find(m => m.material.name === 'human_eyes');
  if (!eyes || body.animator.poseFace) return;
  const motion = portraitMotion(2, [], []), closure = {value:0};
  body.animator.poseFace = (dt, graph) => { closure.value = motion.pose(dt, graph) ?? closure.value; };
  for (const {material} of body.meshes) {
    const part = material.name;
    if (!['human_skin','human_eyes','human_lashes'].includes(part)) continue;
    const prev = material.onBeforeCompile, key = material.customProgramCacheKey();
    const motionCode = part === 'human_eyes' ? `
      vec2 eye = position.xy - vec2(sign(position.x)*.032,1.925);
      float dome = max(0.,position.z-.196);
      transformed.xy += dome*rimeFocus;
      transformed.z -= dot(eye,rimeFocus) + .003*rimeClosed;
    ` : `
      vec2 eye = vec2(abs(position.x)-.032, position.y-1.922);
      float mask = ${part === 'human_skin' ? `(1.-smoothstep(.012,.023,abs(eye.x)))
        * (1.-smoothstep(.007,.018,abs(eye.y))) * smoothstep(.184,.201,position.z)` : '1.'};
      float seal = rimeClosed * mask;
      transformed.y -= seal*(eye.y+.002);
      transformed.z += seal*max(.0,.215-position.z);
    `;
    material.onBeforeCompile = (shader, renderer) => {
      prev.call(material, shader, renderer);
      shader.uniforms.rimeClosed = closure;
      shader.uniforms.rimeFocus = {value:motion.gaze};
      shader.vertexShader = 'uniform float rimeClosed; uniform vec2 rimeFocus;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n'+motionCode);
    };
    material.customProgramCacheKey = () => key+'|rime-'+part;
    material.needsUpdate = true;
  }
}
