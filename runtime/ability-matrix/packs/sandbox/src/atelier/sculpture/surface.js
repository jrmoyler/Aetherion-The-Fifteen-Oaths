import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { LAYER } from '../../core/Layers.js';
import { settings } from '../../config/settings.js';
import { prefersReducedMotion } from '../../abilities/expansion-2026/ExpansionAtmosphere.js';

export const turn = Math.PI * 2;
export const arch = u => Math.sin(Math.PI * u);
export const polar = (angle, radius, height) => [radius * Math.cos(angle), height, radius * Math.sin(angle)];

// One indexed draw for all the leaves/teeth/folds attached to a moving joint.
// s runs across a panel from -1 to 1. u runs along it from root to tip.
function panels(count, surface) {
  const positions = [], coordinates = [], indices = [];
  const rows = 24, columns = 6;
  for (let panel = 0; panel < count; panel++) {
    const base = positions.length / 3;
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const u = row / rows, s = 2 * column / columns - 1;
        positions.push(...surface(panel, u, s));
        coordinates.push(u, s, panel);
        if (row < rows && column < columns) {
          const a = base + row * (columns + 1) + column, b = a + columns + 1;
          indices.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('panelCoord', new Float32BufferAttribute(coordinates, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

const finishes = {
  blood: ['#63112a','#e3334c','#ffd3a1', 'cos(18.*s + 2.*sin(5.*u+id) + sin(17.*u-t))'],
  arcane: ['#282047','#b495e6','#fff0a2','cos(19.*u + floor(5.*s)*1.4 + 1.8*sin(6.*s))'],
  illusion: ['#39275f','#e799c7','#94ffe5','cos(11.*u+8.*s+3.*sin(3.*u+id+t))'],
  time: ['#443248','#df963c','#fff3bd','cos(23.*u+5.*s+floor(6.*s)*1.5)'],
  motion: ['#294a69','#f68c42','#fff2c3','cos(15.*s+3.*u+1.4*sin(7.*u+id))'],
  tech: ['#133550','#26cbbb','#ffd678','cos(19.*s+floor(9.*u)*1.8)'],
  force: ['#513248','#ed884f','#ffedbe','cos(15.*u+5.*s+2.*sin(8.*s-t))']
};

function finish(spell, time) {
  const defaults = finishes[spell.element];
  const [base, body, edge] = spell.panelColors ?? defaults;
  const pattern = defaults[3];
  return new ShaderMaterial({
    side: DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
    uniforms: { time, opacity: { value: 1 }, base: {value: new Color(base)},
      body: {value: new Color(body)}, edge: {value: new Color(edge)} },
    vertexShader: `
      attribute vec3 panelCoord;
      varying vec3 coord, eye;
      void main() {
        coord = panelCoord;
        vec4 p = modelViewMatrix * vec4(position, 1.);
        eye = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform float time, opacity;
      uniform vec3 base, body, edge;
      varying vec3 coord, eye;
      void main() {
        float u=coord.x,s=coord.y,id=coord.z,t=time*3.0;
        float ink=smoothstep(.58,.94,${pattern});
        vec3 areaNormal=cross(dFdx(eye),dFdy(eye));
        vec3 n=areaNormal*inversesqrt(max(dot(areaNormal,areaNormal),1.e-20));
        float rim=1.-abs(dot(n,normalize(eye)));
        float lip=smoothstep(.72,.97,abs(s));
        float live=.5+.5*cos(6.28*u-1.9*t+.8*id);
        float side=.5+.5*dot(n,normalize(vec3(-.44,.7,.55)));
        vec3 pigment=mix(base,body,.19+.55*side+.15*ink);
        vec3 color=mix(pigment,edge,.53*lip+.27*ink*live+.15*rim);
        float a=opacity*(.61+.21*ink+.14*lip);
        if(a<.012)discard;
        gl_FragColor=vec4(color,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// Keep the elastic skin on the original joint. Reflection, reach editing,
// animation, pooling and the damaging contact all use that joint's transform.
export function sculpt(spell, designs) {
  return {
    ...spell,
    build(group) {
      const art = spell.build(group), time = {value: 0}, material = finish(spell, time);
      const pieces = [];
      function attach(parents, count, shape, window = [0, .10, .85, 1]) {
        const geometry = panels(count, shape);
        for (const parent of [].concat(parents)) {
          const mesh = new Mesh(geometry, material);
          mesh.name = spell.id + ' sculpture';
          mesh.layers.set(LAYER.VFX);
          parent.add(mesh);
          pieces.push({mesh, window});
        }
      }
      designs[spell.id](art, attach);
      return {art, material, time, pieces, reduced: false};
    },
    update(state, t, reach, strike) {
      spell.update(state.art, t, reach, strike);
      if (t === 0) state.reduced = prefersReducedMotion();
      state.time.value = state.reduced ? 0 : t * spell.duration;
      state.material.uniforms.opacity.value = settings.global.opacity;
      for (const {mesh, window: [open, full, hold, close]} of state.pieces) {
        const e = Math.max(0, Math.min(1, (t-open)/(full-open), (close-t)/(close-hold)));
        mesh.visible = e > .001;
        mesh.scale.setScalar(e*e*(3-2*e));
      }
    }
  };
}
