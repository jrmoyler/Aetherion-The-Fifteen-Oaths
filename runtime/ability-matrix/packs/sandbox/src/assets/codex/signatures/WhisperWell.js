import { lathe, chased, polar, clamp, tau } from './ChasedMetal.js';
import { veil } from './Veil.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#273036', '#50685f', '#b49a5e', '#edd6a0'];

export function createSignature() {
  // Inward-facing acoustic trumpets feed a pleated diaphragm.
  const bell = chased(
    [
      lathe(
        [
          [0.1, 0],
          [0.13, 0.28],
          [0.21, 0.49],
          [0.46, 0.72],
          [0.55, 0.79],
          [0.55, 0.84],
          [0.44, 0.79],
          [0.17, 0.51],
          [0.07, 0.23]
        ],
        body
      ),
      lathe(
        [
          [0.48, 0.75],
          [0.565, 0.79],
          [0.565, 0.85],
          [0.52, 0.86]
        ],
        trim
      ),
      lathe(
        [
          [0.12, 0.18],
          [0.155, 0.19],
          [0.15, 0.28],
          [0.125, 0.29]
        ],
        light
      )
    ],
    7,
    (p, i, n, cast, s) => {
      const beat = clamp(sinceImpact(cast) * 3);
      const a = (tau * i) / n;
      polar(p, a, s.radius * (0.4 + 0.24 * (1 - cast.u)), 0.3, cast);
      p.rotation.x = -1.04 + beat * 1.37 + 0.07 * Math.sin(9 * cast.age - i);
    }
  );
  const throat = chased(
    [
      lathe(
        [
          [0.07, 0.02],
          [0.26, 0.3],
          [0.56, 0.43],
          [0.74, 0.4],
          [0.91, 0.49],
          [1.07, 0.45],
          [1.18, 0.54],
          [1.23, 0.47],
          [1.08, 0.18],
          [0.65, 0.03]
        ],
        deep,
        48
      ),
      lathe(
        [
          [0.71, 0.4],
          [0.75, 0.43],
          [0.78, 0.4]
        ],
        trim,
        48
      ),
      lathe(
        [
          [0.21, 0.23],
          [0.22, 0.29],
          [0.3, 0.31]
        ],
        light
      )
    ],
    1,
    (p, i, n, cast) => {
      p.position.z = cast.u * cast.length;
      p.scale.y = 0.8 + 1.15 * Math.exp(-2 * sinceImpact(cast)) * Math.abs(Math.sin(cast.age * 10));
    },
    27
  );
  const pressure = veil({
    color: '#b4dfac',
    shape: `float r=(0.13+0.72*h*h)*(1.0+0.16*cos(7.0*a-4.0*h));
      vec3 point=vec3(cos(a)*r,h*2.35,sin(a)*r);`,
    density: `float lines=pow(0.5+0.5*cos(34.0*p.y-clock*16.0+1.6*cos(p.x*43.9823)),3.0);
      float d=lines*sin(p.y*3.14159)*(0.55+0.4*cos(p.x*18.8496));`,
    pose(mesh, cast) {
      const t = sinceImpact(cast);
      mesh.position.set(0, 0.32, cast.u * cast.length);
      mesh.scale.set(1, 0.38 + clamp(t * 5), 1);
      return clamp(t * 9) * Math.exp(-t * 0.9);
    }
  });
  return assembly(assembly(throat, bell), pressure);
}
