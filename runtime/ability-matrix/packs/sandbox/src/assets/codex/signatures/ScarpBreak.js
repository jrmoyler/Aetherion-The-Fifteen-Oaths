import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { patchOnBeforeCompile } from '../../../utils/shaderPatch.js';
import { sculpture } from './Sculpture.js';

function strata() {
  // Fractured bedding planes share corners. The thin seams are iron stained,
  // and the broken face carries mineral grain across the entire outcrop.
  const positions = [],
    colors = [];
  const rock = new Color();
  const sides = 11;
  const levels = [-0.15, 0.02, 0.23, 0.29, 0.48, 0.67, 0.72, 0.95, 1.11];
  const rings = levels.map((h, row) =>
    Array.from({ length: sides }, (_, k) => {
      const a = (k * Math.PI * 2) / sides;
      const joint = Math.sin(k * 15.8 + row * 0.55);
      const r = (0.85 - h * 0.21) * (1 + 0.14 * Math.sin(k * 7.3) + 0.065 * joint);
      const x = Math.cos(a) * r + h * 0.16;
      return [x, h + 0.24 * x + 0.11 * Math.sin(a * 3 + 0.6) + 0.045 * joint, Math.sin(a) * r * 0.75];
    })
  );
  function triangle(a, b, c, band, chip) {
    for (const v of [a, b, c]) {
      positions.push(...v);
      rock.setHex(band).multiplyScalar(0.75 + 0.29 * chip + 0.13 * Math.sin(v[0] * 6.4 + v[2] * 8.3));
      colors.push(rock.r, rock.g, rock.b);
    }
  }
  const beds = [0x645746, 0x806e57, 0x63513f, 0x8c765b, 0x7d6b58, 0x645846, 0x897b69, 0x827560];
  for (let j = 0; j < beds.length; j++) {
    for (let k = 0; k < sides; k++) {
      const q = (k + 1) % sides;
      const a = rings[j][k],
        b = rings[j][q],
        c = rings[j + 1][k],
        d = rings[j + 1][q];
      const chip = 0.5 + 0.5 * Math.sin(k * 2.7 + j * 0.46);
      triangle(a, c, b, beds[j], chip);
      triangle(b, c, d, beds[j], chip * 0.86);
    }
  }
  const rim = rings.at(-1);
  for (let k = 0; k < sides; k++) triangle(rim[k], [0.09, 1.21, -0.02], rim[(k + 1) % sides], 0x968470, 0.5);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createSignature() {
  const fault = sculpture([strata()], 11, (p, i, n, cast, s, c) => {
    const t = i / (n - 1),
      a = (t - 0.5) * 2.45;
    const lift = Math.min(1, Math.max(0, cast.u * 2.4 - t));
    const slump = Math.min(1, s.beat * (0.55 + t * 0.8));
    p.position.set(
      Math.sin(a) * s.radius * 0.9,
      -0.62 * (1 - lift) - 0.28 * slump,
      cast.u * cast.length + (Math.cos(a) - 0.78) * s.radius + 0.14 * Math.cos(i * 1.8)
    );
    p.rotation.set(
      slump * (0.5 + 0.33 * Math.sin(i)),
      a + 0.36 * Math.sin(i * 2.7),
      Math.sin(i * 3.9) * 0.25
    );
    p.scale.set(0.74, 0.26 + lift * (0.67 + 0.24 * Math.sin(i * 1.8)), 0.7 + 0.17 * Math.cos(i * 3.8));
  });
  patchOnBeforeCompile(fault.mesh.material, shader => {
    shader.vertexShader = 'varying vec3 vStrata;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vStrata = position + vec3(float(gl_InstanceID) * 2.37,0.0,0.0);'
    );
    shader.fragmentShader = `
      varying vec3 vStrata;
      float rockHash(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      float rockNoise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(rockHash(i),rockHash(i+vec3(1,0,0)),f.x),
                       mix(rockHash(i+vec3(0,1,0)),rockHash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(rockHash(i+vec3(0,0,1)),rockHash(i+vec3(1,0,1)),f.x),
                       mix(rockHash(i+vec3(0,1,1)),rockHash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float weather = rockNoise(vStrata * 4.1);
      float grit = rockNoise(vStrata * 37.0);
      float bed = vStrata.y * 19.0 + vStrata.x * 1.8 + weather * 1.7;
      float seam = 1.0 - smoothstep(0.03, 0.19, abs(fract(bed) - 0.5));
      diffuseColor.rgb *= (0.58 + 0.68 * weather + 0.32 * grit) * (1.0 - seam * 0.32);
    `);
  }, 'scarp-weathered-bedding');
  return fault;
}
