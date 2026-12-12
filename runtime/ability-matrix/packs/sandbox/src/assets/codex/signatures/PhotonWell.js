import { plate, lathe, wire, chased, polar, clamp, tau } from './ChasedMetal.js';
import { veil } from './Veil.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#21393b', '#396363', '#b88d48', '#ffe197'];

export function createSignature() {
  // Six overlapping iris leaves close around the light and spring open.
  const leaf = chased(
    [
      plate(
        [
          [-0.9, -0.32],
          [-0.54, -0.52],
          [0.12, -0.44],
          [0.83, -0.04],
          [0.94, 0.2],
          [0.24, 0.11],
          [-0.47, 0.31],
          [-0.75, 0.14]
        ],
        0.1,
        body
      ),
      plate(
        [
          [-0.81, -0.25],
          [-0.51, -0.45],
          [0.12, -0.38],
          [0.76, -0.05],
          [0.25, -0.18],
          [-0.44, -0.31]
        ],
        0.13,
        trim
      ),
      wire(
        [
          [-0.51, 0.12, 0.08],
          [-0.22, 0.03, 0.08],
          [0.24, -0.02, 0.08],
          [0.65, 0.05, 0.08]
        ],
        0.023,
        light
      )
    ],
    6,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        iris = clamp(t * 3.4),
        a = (tau * i) / n;
      polar(p, a, s.radius * (0.41 - 0.23 * cast.u + 0.25 * iris), 0.24 + i * 0.025, cast);
      p.rotateY(0.9 * cast.u - 1.18 * iris);
      p.rotateX(-1.07 + 0.32 * iris);
    }
  );
  const lightwell = chased(
    [
      lathe(
        [
          [0.06, 0.18],
          [0.34, 0.11],
          [0.73, 0.19],
          [0.89, 0.37],
          [0.92, 0.39],
          [0.9, 0.16],
          [0.67, 0.05]
        ],
        deep,
        48
      ),
      lathe(
        [
          [0, 0],
          [0.14, 0.13],
          [0.12, 0.35],
          [0, 0.57]
        ],
        light,
        8
      ),
      lathe(
        [
          [0.83, 0.3],
          [0.9, 0.34],
          [0.92, 0.38],
          [0.89, 0.39]
        ],
        trim,
        48
      )
    ],
    1,
    (p, i, n, cast) => {
      p.position.z = cast.u * cast.length;
      const t = sinceImpact(cast);
      p.scale.y = 0.7 + 2.6 * Math.exp(-4 * (t - 0.2) ** 2) * clamp(t * 6);
    }
  );
  const focus = veil({
    color: '#ffe4a3',
    shape: `float r=.06+.56*pow(abs(2.0*h-1.0),1.5);
      vec3 point=vec3(r*cos(a),h*2.55,r*sin(a));`,
    density: `float slit=pow(0.5+0.5*cos(37.699*p.x+2.0*sin(clock*3.0+p.y*4.0)),2.0);
      float d=(.18+.68*slit)*sin(p.y*3.14159);`,
    pose(mesh, cast) {
      const t = sinceImpact(cast);
      mesh.position.set(0, 0.14, cast.u * cast.length);
      mesh.scale.y = 0.28 + clamp(t * 5);
      return (0.28 + 0.7 * clamp(t * 7)) * Math.exp(-t * 0.6);
    }
  });
  return assembly(assembly(leaf, lightwell), focus);
}
