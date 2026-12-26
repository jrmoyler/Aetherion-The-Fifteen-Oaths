import { lathe, wire, chased, polar, clamp, tau } from './ChasedMetal.js';
import { veil } from './Veil.js';
import { assembly } from './Sculpture.js';
import { sinceImpact } from './Profiles.js';
import { createHolyRadiance } from '../../holy/HolyRadiance.js';

const [deep, body, trim, light] = ['#362c26', '#78523b', '#c19c58', '#ffce7a'];

export function createSignature() {
  const censer = chased(
    [
      lathe(
        [
          [0.06, -0.8],
          [0.23, -0.73],
          [0.38, -0.52],
          [0.45, -0.39],
          [0.46, -0.3],
          [0.35, -0.25],
          [0.32, -0.12],
          [0.18, -0.03],
          [0.07, 0.07]
        ],
        body
      ),
      lathe(
        [
          [0.38, -0.48],
          [0.46, -0.4],
          [0.47, -0.34],
          [0.43, -0.33]
        ],
        trim
      ),
      lathe(
        [
          [0.32, -0.26],
          [0.36, -0.23],
          [0.34, -0.19]
        ],
        light
      ),
      ...[-1, 1].map((k) =>
        wire(
          [
            [k * 0.38, -0.3, 0],
            [k * 0.22, 0.23, 0],
            [0, 0.78, 0]
          ],
          0.027,
          trim
        )
      ),
      wire(
        [
          [0, 0.78, 0],
          [0.08, 0.9, 0],
          [0, 1.01, 0],
          [-0.08, 0.89, 0],
          [0, 0.78, 0]
        ],
        0.032,
        light
      )
    ],
    5,
    (p, i, n, cast, s) => {
      const a = (tau * i) / n,
        t = sinceImpact(cast),
        swing = Math.sin(cast.u * 2.7 + t * 7) * Math.exp(-t * 1.15);
      polar(p, a, s.radius * 0.54 + swing * 0.5, 1.58 + 0.2 * Math.cos(swing), cast);
      p.rotation.x = swing * 0.84;
    }
  );
  const smoke = chased(
    [
      wire(
        [
          [0, 0, 0],
          [0.13, 0.28, 0.03],
          [-0.1, 0.58, 0.08],
          [0.15, 0.81, 0],
          [0.07, 1, 0.03]
        ],
        0.057,
        deep
      )
    ],
    10,
    (p, i, n, cast, s) => {
      const t = sinceImpact(cast),
        a = (tau * (i % 5)) / 5;
      polar(
        p,
        a,
        s.radius * 0.53 * (1 - 0.74 * clamp(t * 2)) + 0.17 * Math.cos(cast.age * 4 + i),
        1.18 + (i > 4 ? 0.49 : 0),
        cast
      );
      p.rotation.y += cast.age * (i % 2 ? 1 : -1);
      p.scale.y = 0.7 + 0.3 * Math.sin(cast.age * 4 + i);
    }
  );
  const incense = veil({
    color: '#ab9886',
    shape: `float r=0.19+0.6*h;
      float twist=a+3.0*h+0.35*clock;
      vec3 point=vec3(r*cos(twist)+0.42*h*sin(clock*2.0+h*5.0),h*2.8,r*sin(twist));`,
    density: `float curl=sin(p.x*18.8496+7.0*p.y+clock)+0.55*cos(p.y*16.0-clock*2.0+sin(p.x*12.566));
      float d=smoothstep(-0.5,1.4,curl)*sin(3.14159*p.y)*0.62;`,
    pose(mesh, cast) {
      mesh.position.set(0, 0.24, cast.u * cast.length);
      return clamp(sinceImpact(cast) * 5);
    }
  });
  return assembly(assembly(assembly(censer, smoke), incense), createHolyRadiance({
    pillars: 5, haloSize: 0.42, pattern: 'incense', glyph: 0.32, motes: 32, moteScale: 0.54, strength: 0.56
  }));
}
