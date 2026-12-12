import { DoubleSide, ShaderMaterial } from 'three';

// Narrow opaque slit, hot inner lip and feathery glow in one bounded draw.
// Object-space contours hold the ends fixed while the two sides shear.
export function fractureLight() {
  return new ShaderMaterial({
    side: DoubleSide, transparent: true, depthWrite: false,
    uniforms: { clock: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float clock;
      void main() {
        float y = vUv.y;
        float t = clock * .85;
        float taper = sin(3.141593 * y);
        float bend = .18 * sin(10. * y) + .11 * sin(23. * y) + .036 * sin(49. * y + t);
        float tremor = .012 * sin(158. * y - 2. * t) + .009 * sin(83. * y + t);
        float x = 2. * vUv.x - 1. - bend - tremor * taper;
        float lip = (.11 + .042 * sin(7. * y + t) + .032 * sin(21. * y - t)) * taper;
        float d = abs(x) - lip;
        float branch = abs(x - .86 * (y - .33) - .037 * sin(38. * y));
        float thread = exp(-88. * branch) * smoothstep(.42, .52, y) * (1. - smoothstep(.62,.76,y));
        float rim = exp(-39. * abs(d)) + thread;
        float fire = exp(-7. * max(0., d)) * taper;
        float inside = 1. - smoothstep(-.014, .014, d);
        vec3 interior = vec3(.017, .006, .043) + vec3(.13,.02,.17) * pow(.5 + .5 * cos(64.*x + 7.*y + t), 4.);
        vec3 tint = mix(vec3(1.35, .145, .064) * fire, interior, inside);
        tint += vec3(4., 1.96, .95) * rim;
        float alpha = max(inside, min(1., fire * 1.48 + 2. * rim)) * smoothstep(.0,.1,taper);
        gl_FragColor = vec4(tint, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
