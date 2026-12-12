// Cast-local sculptures share fabrication primitives. Their profiles, articulated
// parts and phase choreography are defined in the individual signature files.
import { CatmullRomCurve3, TubeGeometry, Vector3 } from 'three';
import { surface, sculpture, turned } from './Sculpture.js';
import { cutPlate } from './Profiles.js';

export const tau = 2 * Math.PI;
export const clamp = (value) => Math.min(1, Math.max(0, value));
export const plate = (points, depth, color, ...pose) =>
  surface(cutPlate(points, depth, Math.min(0.035, depth / 3)), color, ...pose);
export const lathe = (profile, color, sides = 32, ...pose) => surface(turned(profile, sides), color, ...pose);
export function wire(path, radius, color) {
  const curve = new CatmullRomCurve3(path.map((point) => new Vector3(...point)));
  return surface(new TubeGeometry(curve, Math.max(10, path.length * 4), radius, 7, false), color);
}

// A fine chased groove crosses the metal. The inlaid bright facets conduct a
// pulse along its length at contact, while the darker substrate stays shaded.
export function chased(parts, count, animate, frequency = 18) {
  const form = sculpture(parts, count, animate);
  const clock = { value: 0 };
  const heat = { value: 0 };
  form.mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.chaseTime = clock;
    shader.uniforms.chaseHeat = heat;
    shader.vertexShader =
      'varying vec3 chaseCoord;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nchaseCoord = position;'
      );
    shader.fragmentShader =
      'varying vec3 chaseCoord; uniform float chaseTime, chaseHeat;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
       float grain = dot(chaseCoord, vec3(0.8, 1.7, 0.45)) * ${frequency.toFixed(1)};
       float incision = smoothstep(0.69, 0.98, sin(grain + 0.8*sin(chaseCoord.x*8.0)));
       diffuseColor.rgb *= 1.0 - incision * 0.21;
       float inlay = smoothstep(0.21, 0.56, max(max(vColor.r, vColor.g), vColor.b));
       diffuseColor.rgb *= 1.0 + inlay * chaseHeat * pow(0.5 + 0.5*cos(grain*0.19-chaseTime*5.0), 3.0);`
      );
  };
  form.mesh.material.customProgramCacheKey = () => 'chased-' + frequency;
  const update = form.update.bind(form);
  form.update = (cast, state, config, globals) => {
    clock.value = cast.age;
    heat.value = state.phrase === 1 ? 1.15 : 0.32;
    update(cast, state, config, globals);
  };
  return form;
}
export function polar(p, a, radius, y, cast) {
  p.position.set(Math.sin(a) * radius, y, cast.u * cast.length + Math.cos(a) * radius);
  p.rotation.y = a;
}
