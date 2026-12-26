import { plate, lathe, chased, polar, clamp, tau } from './ChasedMetal.js';
import { veil } from './Veil.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';
import { createHolyRadiance } from '../../holy/HolyRadiance.js';

const [deep, body, trim, light] = ['#342e32', '#775846', '#c7a775', '#f7e0aa'];

export function createSignature() {
  // A stepped pipe rank plays from the bass wings into the central register.
  const pipe = chased(
    [
      lathe(
        [
          [0.05, 0],
          [0.1, 0.18],
          [0.1, 0.38],
          [0.16, 0.42],
          [0.17, 1.49],
          [0.15, 1.53],
          [0.13, 1.46],
          [0.13, 1.32]
        ],
        body
      ),
      lathe(
        [
          [0.16, 1.42],
          [0.19, 1.46],
          [0.18, 1.52],
          [0.15, 1.54]
        ],
        trim
      ),
      plate(
        [
          [-0.09, 0.42],
          [0.09, 0.42],
          [0.09, 0.58],
          [0, 0.54],
          [-0.09, 0.6]
        ],
        0.03,
        deep,
        0,
        0,
        0.15
      ),
      plate(
        [
          [-0.09, 0.4],
          [0.09, 0.4],
          [0.08, 0.45],
          [-0.08, 0.45]
        ],
        0.04,
        light,
        0,
        0,
        0.17
      )
    ],
    11,
    (p, i, n, cast, s) => {
      const k = i - 5,
        t = sinceImpact(cast),
        note = Math.max(0, Math.cos(t * 6 - Math.abs(k) * 0.65));
      const rest = Math.sign(k) * 0.21;
      p.position.set(k * 0.38 + rest, 0.11 + 0.16 * note, cast.u * cast.length + 0.085 * k * k);
      p.rotation.z = -k * 0.055;
      p.scale.y = 0.50 + 0.18 * Math.abs(k) + 0.32 * note;
    }
  );
  const reed = chased(
    [
      plate(
        [
          [-0.24, 0],
          [0.24, 0],
          [0.3, 0.14],
          [0.12, 0.29],
          [0, 0.65],
          [-0.12, 0.29],
          [-0.3, 0.14]
        ],
        0.18,
        trim
      ),
      plate(
        [
          [-0.06, 0.14],
          [0, 0.48],
          [0.06, 0.14]
        ],
        0.21,
        light
      )
    ],
    7,
    (p, i, n, cast, s) => {
      const a = (tau * i) / n;
      polar(p, a, s.radius * 0.51, 0.1 + clamp(sinceImpact(cast) * 2) * 0.4, cast);
      p.rotation.x = 0.3 * Math.cos(cast.age * 5 - i);
    }
  );
  const breath = veil({
    color: '#f9d399',
    shape: `float r=.45+.24*h;vec3 point=vec3(cos(a)*r,h*2.65,sin(a)*r);`,
    density: `float chord=pow(.5+.5*cos(p.x*31.416+1.15*sin(clock*4.0+p.y*8.0)),7.0);
      float d=chord*sin(3.14159*p.y)*.72;`,
    pose(mesh, cast) {
      mesh.position.set(0, 0.3, cast.u * cast.length);
      const t = sinceImpact(cast);
      mesh.scale.set(1, 0.62 + 0.62 * clamp(t * 3), 1);
      return clamp(t * 5) * Math.exp(-0.65 * t);
    }
  });
  return assembly(assembly(assembly(pipe, reed), breath), createHolyRadiance({
    pillars: 7, haloSize: 0.55, pattern: 'hymn', glyph: 0.36, motes: 28, moteScale: 0.49, strength: 0.48
  }));
}
