import { plate, lathe, wire, chased, polar, clamp, tau } from './ChasedMetal.js';
import { veil } from './Veil.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#211d36', '#504064', '#a67eb4', '#f7c4d9'];

export function createSignature() {
  // A cut amethyst refluxes from a three-jawed crucible.
  const crystal = chased(
    [
      lathe(
        [
          [0, -0.84],
          [0.36, -0.22],
          [0.43, 0.32],
          [0.34, 0.49],
          [0.05, 0.96],
          [0, 0.99]
        ],
        body,
        5
      ),
      lathe(
        [
          [0.34, -0.25],
          [0.39, -0.16],
          [0.4, -0.11]
        ],
        trim,
        5
      ),
      wire(
        [
          [0.04, -0.72, 0.06],
          [0.2, -0.25, 0.27],
          [0.24, 0.27, 0.31],
          [0.04, 0.84, 0.08]
        ],
        0.036,
        light
      )
    ],
    1,
    (p, i, n, cast) => {
      const t = sinceImpact(cast);
      p.position.set(
        0,
        0.75 + 0.98 * Math.sin(clamp(t * 1.6) * Math.PI) + 0.35 * clamp(t * 2),
        cast.u * cast.length
      );
      p.rotation.y = cast.age * 1.7;
      p.rotation.z = 0.22 * Math.sin(cast.age * 2.4);
      p.scale.x = p.scale.z = 1.24;
      p.scale.y = 0.68 + 0.55 * clamp(t * 4);
    }
  );
  const claw = chased(
    [
      plate(
        [
          [-0.42, 0],
          [0.24, 0],
          [0.35, 0.24],
          [0.29, 0.58],
          [0.12, 0.95],
          [-0.03, 1.07],
          [0.01, 0.62],
          [-0.16, 0.36],
          [-0.43, 0.24]
        ],
        0.27,
        deep
      ),
      plate(
        [
          [-0.32, 0.12],
          [0.1, 0.2],
          [0.21, 0.49],
          [0.16, 0.68],
          [0.06, 0.39],
          [-0.3, 0.22]
        ],
        0.31,
        trim
      )
    ],
    3,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        a = (tau * i) / n + cast.u * 0.45;
      polar(p, a, s.radius * (0.43 - 0.15 * cast.u + 0.18 * clamp(t * 2)), 0.09, cast);
      p.rotation.y += Math.PI / 2;
      p.rotation.z = -0.4 + 0.61 * clamp(t * 3);
    }
  );
  const reflux = veil({
    color: '#ce93de',
    shape: `float r=.56+.14*sin(h*6.283);
      vec3 point=vec3(r*cos(a),h*2.65,r*sin(a));`,
    density: `float lane=pow(.5+.5*cos(18.8496*p.x-10.0*p.y+clock*5.0),9.0);
      float d=lane*sin(3.14159*p.y)*.86;`,
    pose(mesh, cast) {
      const t = sinceImpact(cast);
      mesh.position.set(0, 0.13, cast.u * cast.length);
      mesh.scale.y = 0.47 + 0.77 * clamp(t * 3);
      return 0.48 + 0.46 * Math.exp(-2 * t);
    }
  });
  return assembly(assembly(crystal, claw), reflux);
}
