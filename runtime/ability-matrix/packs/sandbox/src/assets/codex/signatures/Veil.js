// A double-sided, open sheet wrapped around a moving axis. Each signature
// supplies its own optical density and profile. No closed transparent hull.
import { Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { LAYER } from '../../../core/Layers.js';

export function veil({ color, shape, density, pose }) {
  const uniforms = {
    clock: { value: 0 },
    strength: { value: 0 },
    ink: { value: new Color(color) }
  };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
      varying vec2 sheet; uniform float clock;
      void main() {
        sheet = uv;
        float h = uv.y;
        float a = uv.x * 6.2831853;
        ${shape}
        gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.0);
      }`,
    fragmentShader: `
      varying vec2 sheet; uniform float strength, clock; uniform vec3 ink;
      void main() {
        vec2 p = sheet;
        ${density}
        float alpha = clamp(d * strength, 0.0, 0.82);
        if (alpha < 0.012) discard;
        gl_FragColor = vec4(ink * (0.55 + d), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1, 56, 24), material);
  mesh.layers.set(LAYER.VFX);
  mesh.frustumCulled = false;
  mesh.renderOrder = 14;
  mesh.visible = false;
  // Nested in an assembly whose local cast frame supplies translation and yaw.
  // assembly resets child transforms after update, so place the film in a group.
  const film = mesh;
  return {
    mesh: new Group().add(film),
    update(cast, state, config, globals) {
      uniforms.clock.value = cast.age;
      uniforms.strength.value = pose(film, cast, state) * state.fade * globals.opacity * config.heroOpacity;
      film.visible = cast.isActive && uniforms.strength.value > 0.015;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    }
  };
}
