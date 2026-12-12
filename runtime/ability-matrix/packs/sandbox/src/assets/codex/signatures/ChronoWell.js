import { plate, lathe, wire, chased, polar, clamp, tau } from './ChasedMetal.js';
import { veil } from './Veil.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';

const [deep, body, trim, light] = ['#302d30', '#75624b', '#c9ab74', '#eedabc'];

export function createSignature() {
  const glass = chased(
    [
      lathe(
        [
          [0, -0.83],
          [0.42, -0.82],
          [0.37, -0.68],
          [0.1, -0.53],
          [0, -0.49]
        ],
        body,
        24
      ),
      lathe(
        [
          [0, 0.21],
          [0.18, 0.37],
          [0.34, 0.61],
          [0.43, 0.76],
          [0.42, 0.79],
          [0, 0.79]
        ],
        body,
        24
      ),
      lathe(
        [
          [0.5, -0.94],
          [0.59, -0.91],
          [0.59, -0.81],
          [0.48, -0.78]
        ],
        trim
      ),
      lathe(
        [
          [0.5, 0.78],
          [0.59, 0.83],
          [0.59, 0.91],
          [0.5, 0.94]
        ],
        trim
      ),
      ...[-1, 1].map((k) =>
        wire(
          [
            [k * 0.45, -0.8, 0],
            [k * 0.57, -0.33, 0],
            [k * 0.57, 0.39, 0],
            [k * 0.45, 0.83, 0]
          ],
          0.047,
          deep
        )
      ),
      wire(
        [
          [0, -0.59, 0.27],
          [0, -0.16, 0.08],
          [0, 0.1, 0.08],
          [0, 0.58, 0.31]
        ],
        0.037,
        light
      )
    ],
    1,
    (p, i, n, cast) => {
      const flip = clamp(sinceImpact(cast) * 1.75);
      p.position.set(0, 1.81, cast.u * cast.length);
      p.rotation.z = Math.PI * flip * flip * (3 - 2 * flip);
      p.rotation.y = 0.28;
      p.scale.setScalar(1.15);
    }
  );
  const teeth = chased(
    [
      plate(
        [
          [-0.19, 0],
          [0.22, 0],
          [0.28, 0.11],
          [0.14, 0.29],
          [-0.1, 0.29],
          [-0.15, 0.13]
        ],
        0.3,
        body
      ),
      plate(
        [
          [-0.13, 0.25],
          [0.13, 0.25],
          [0.12, 0.32],
          [-0.08, 0.32]
        ],
        0.33,
        trim
      )
    ],
    16,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        a = (tau * i) / n + cast.u * 0.83 - clamp(t * 1.7) * 0.83;
      polar(
        p,
        a,
        s.radius * (0.56 - 0.17 * clamp(t)),
        0.12 + 0.22 * Math.max(0, Math.cos(i - cast.age * 6)),
        cast
      );
    }
  );
  const sand = veil({
    color: '#e7bd78',
    shape: `float r=.034+.08*h*h;
      vec3 point=vec3(r*cos(a),h-.52,r*sin(a));`,
    density: `float d=(.45+.49*pow(.5+.5*cos(48.0*p.y+clock*19.0+p.x*12.566),2.0))*sin(3.14159*p.y);`,
    pose(mesh, cast) {
      const flip = clamp(sinceImpact(cast) * 1.75);
      mesh.position.set(0, 1.81, cast.u * cast.length);
      mesh.rotation.set(0, 0.28, Math.PI * flip * flip * (3 - 2 * flip));
      mesh.scale.setScalar(1.75);
      return 0.98;
    }
  });
  return assembly(assembly(glass, teeth), sand);
}
