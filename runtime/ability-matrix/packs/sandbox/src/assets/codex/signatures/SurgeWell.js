import { plate, lathe, wire, chased, polar, clamp, tau } from './ChasedMetal.js';
import { veil } from './Veil.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#20373e', '#32616d', '#b77858', '#f2c087'];

export function createSignature() {
  // Swept scoops fold around a spiral drain, then uncoil downrange.
  const scoop = chased(
    [
      plate(
        [
          [-0.13, -0.12],
          [0.18, -0.14],
          [0.64, 0.02],
          [0.92, 0.35],
          [0.91, 0.73],
          [0.7, 0.52],
          [0.36, 0.35],
          [0.06, 0.24]
        ],
        0.17,
        body
      ),
      plate(
        [
          [0.19, -0.1],
          [0.62, 0.04],
          [0.89, 0.37],
          [0.9, 0.56],
          [0.73, 0.34],
          [0.52, 0.19]
        ],
        0.2,
        trim
      ),
      wire(
        [
          [0.11, 0.15, 0.12],
          [0.41, 0.21, 0.12],
          [0.66, 0.35, 0.12],
          [0.87, 0.66, 0.12]
        ],
        0.036,
        light
      )
    ],
    8,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        release = clamp(t * 1.8),
        a = (tau * i) / n + cast.u * 2 + release * 1.9;
      polar(
        p,
        a,
        s.radius * (0.68 - 0.43 * cast.u + 0.48 * release),
        0.14 + 0.31 * Math.sin(release * Math.PI),
        cast
      );
      p.rotation.y += 0.66;
      p.rotation.x = 0.52 * (1 - release);
    }
  );
  const scroll = chased(
    [
      wire(
        Array.from({ length: 30 }, (_, i) => {
          const f = i / 29,
            a = f * tau * 1.6;
          return [Math.cos(a) * f, 0.13 + 0.13 * f, Math.sin(a) * f];
        }),
        0.115,
        deep
      ),
      lathe(
        [
          [0.06, 0.04],
          [0.24, 0.08],
          [0.2, 0.28],
          [0.1, 0.34]
        ],
        trim,
        8
      )
    ],
    1,
    (p, i, n, cast) => {
      p.position.z = cast.u * cast.length;
      p.rotation.y = -cast.age * 1.6;
      p.scale.setScalar(1.18);
    }
  );
  const current = veil({
    color: '#79d4cc',
    shape: `float r=.20+1.98*h;
      vec3 point=vec3(r*cos(a),.10+.20*(1.0-h),r*sin(a));`,
    density: `float lanes=pow(.5+.5*cos(18.8496*p.x+12.0*p.y-clock*6.0),4.0);
      float d=lanes*sin(3.14159*p.y)*.76;`,
    pose(mesh, cast) {
      const t = sinceImpact(cast);
      mesh.position.set(0, 0.02, cast.u * cast.length);
      mesh.scale.setScalar(0.55 + 0.4 * cast.u + 0.55 * clamp(t * 2));
      return 0.85;
    }
  });
  return assembly(assembly(scoop, scroll), current);
}
