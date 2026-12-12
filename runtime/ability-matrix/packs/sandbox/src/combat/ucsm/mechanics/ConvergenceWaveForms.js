import { FINALE_FORMS, FINALE_PALETTES } from './ConvergenceFinaleForms.js';
import { Vector3 } from 'three';

const tau = Math.PI * 2;
const v = (x, y, z) => new Vector3(x, y, z);
const arc = (a, r, y, x = 0, z = 0) => v(x + Math.sin(a) * r, y, z + Math.cos(a) * r);
const colors = {
  ...FINALE_PALETTES,
  wind: ['#26777d', '#c8ffed'],
  sound: ['#633a29', '#ffcf83'],
  nature: ['#235746', '#ffb492'],
  poison: ['#4c2455', '#bdd95a'],
  light: ['#917340', '#fff1a5'],
  holy: ['#8a5a14', '#ffe9a8'],
  cosmic: ['#353c83', '#ffa66d'],
};
export const WAVE_PALETTES = colors;

// The section swells between narrow ends. Changing its depth independently
// produces a waxy leaf, an enamel lip, or a steel rib from the same sweep.
function strokes(sweep, element) {
  return (
    path,
    width,
    depth,
    shades = colors[element],
    steps = { nature: 9, poison: 8, holy: 14, cosmic: 10, sound: 19 }[element] ?? 22,
    sides = 5,
  ) =>
    sweep(
      steps,
      sides,
      path,
      (t) => {
        const f = 0.15 + 0.85 * Math.pow(Math.sin(Math.PI * t), 0.68);
        return [width * f, depth * f];
      },
      shades,
    );
}

function wind(sweep) {
  const draw = strokes(sweep, 'wind');
  for (const [x, z, r, h] of [
    [0, 0, 1.42, 3.2],
    [-0.9, 2.4, 1.05, 2.4],
    [0.5, 4.5, 0.78, 1.7],
  ])
    for (let i = 0; i < 4; i++)
      draw((t) => arc((i * tau) / 4 + 4.6 * t, r * (0.38 + 0.62 * t), 0.1 + h * t, x, z), 0.26, 0.065);
}
function sound(sweep) {
  const draw = strokes(sweep, 'sound');
  for (const side of [-1, 1]) {
    draw(
      (t) => v(side * 1.2 * Math.sin((Math.min(t * 3, 1) * Math.PI) / 2), 0.15 + 2.2 * t, 3.6 * t),
      0.36,
      0.21,
    );
    for (let i = 0; i < 6; i++)
      draw(
        (t) =>
          v(
            side * (1.2 + 0.27 * Math.cos(t * tau)),
            0.38 + i * 0.32 + 0.23 * Math.sin(t * tau),
            0.92 + i * 0.49,
          ),
        0.07,
        0.06,
        ['#8f6045', '#f0dbb2'],
      );
  }
  for (let i = 0; i < 4; i++) draw((t) => arc(t * tau, 1.15 - i * 0.17, 0.19 + i * 0.21), 0.1, 0.065);
}
function nature(sweep) {
  const draw = strokes(sweep, 'nature');
  for (const [x, z, size] of [
    [0, 0, 1.22],
    [-2.15, 1.7, 0.87],
    [2.15, 1.7, 0.98],
  ]) {
    for (let i = 0; i < 7; i++) {
      const a = (tau * i) / 7;
      draw(
        (t) =>
          arc(
            a + 0.36 * t,
            size * (0.1 + 0.92 * t),
            size * (0.17 + 1.66 * t - 0.66 * t * t + 0.49 * Math.sin(Math.PI * t)),
            x,
            z,
          ),
        size * 0.32,
        size * 0.09,
        i % 2 ? colors.nature : ['#305444', '#ed857f'],
      );
      draw((t) => arc(a + 0.12 * t, 0.33 * size * t, 0.22 + size * 1.6 * t, x, z), 0.056, 0.055, [
        '#92692a',
        '#fff5a3',
      ]);
    }
  }
}
function poison(sweep) {
  // A crown of recurved ivory fangs rises around each colony, beaded with hanging venom;
  // low outward thorns armour the rim. Violet roots darken into acid-green drips.
  const bead = (t, at, width) => width * (0.28 + 3.4 * Math.exp(-(((t - at) / 0.075) ** 2)));
  for (const [x, z, size] of [
    [0, 0, 1.15],
    [-1.8, -1, 0.75],
    [2.2, 0.55, 0.97],
  ]) {
    const count = 7;
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count + 0.4 * size;
      const rim = size * 0.96,
        tipR = size * 0.2,
        top = size * (1.85 + 0.2 * ((i * 3) % 4) * 0.25);
      const fang = (t) => arc(a + 0.28 * t, rim + (tipR - rim) * Math.pow(t, 1.35), size * 0.06 + top * t - size * 0.1 * t * t * t, x, z);
      sweep(
        11,
        5,
        fang,
        (t) => {
          const w = size * 0.2 * Math.pow(1 - t, 0.72) + 0.012;
          return [w, w * 0.88];
        },
        ['#33203e', '#f2f3bd'],
      );
      // Outward thorn between two fangs.
      const mid = a + tau / count / 2;
      sweep(
        5,
        4,
        (t) => arc(mid, size * (1.0 + 0.34 * t), size * (0.06 + 0.86 * t - 0.26 * t * t), x, z),
        (t) => {
          const w = size * 0.09 * Math.pow(1 - t, 0.8) + 0.01;
          return [w, w];
        },
        ['#2b1a35', '#b9d65c'],
      );
      // Every other fang lets a bead of venom hang from its tip.
      if (i % 2 === 0) {
        const tx = Math.sin(a + 0.28) * tipR,
          tz = Math.cos(a + 0.28) * tipR,
          drop = top * 0.92;
        sweep(
          8,
          4,
          (t) => v(x + tx, size * 0.06 + drop * (1 - 0.72 * t), z + tz),
          (t) => {
            const w = bead(t, 0.9, size * 0.03);
            return [w, w];
          },
          ['#5a8f26', '#e8fc7c'],
        );
      }
    }
  }
}
function light(sweep) {
  const draw = strokes(sweep, 'light');
  for (const [z, h] of [
    [-0.3, 1.0],
    [2.2, 1.4],
    [4.9, 1.12],
  ]) {
    for (const side of [-1, 1]) {
      draw(
        (t) => v(side * 0.46 * Math.sin(t * Math.PI), h + (t - 0.5) * 1.72, z + 0.14 * Math.cos(t * tau)),
        0.12,
        0.1,
      );
      draw((t) => v(side * 0.36 * t, 0.13 + 0.63 * t, z - 0.3 + 0.3 * t), 0.16, 0.13, ['#504735', '#d6a052']);
    }
  }
  for (let j = -1; j <= 1; j++)
    draw(
      (t) => v(j * 0.23 * Math.sin(Math.PI * t * 2), 1.12 + 0.09 * Math.sin(3 * t), -1.3 + 7.2 * t),
      0.07,
      0.04,
    );
}
function holy(sweep) {
  const draw = strokes(sweep, 'holy');
  for (const z of [-0.7, 0.7])
    for (const side of [-1, 1]) {
      draw(
        (t) =>
          v(
            side * 2.0 * Math.cos((t * Math.PI) / 2),
            0.13 + 2.9 * Math.sin((t * Math.PI) / 2),
            z + 0.12 * Math.sin(t * Math.PI),
          ),
        0.24,
        0.17,
      );
      for (let i = 0; i < 6; i++)
        draw(
          (t) =>
            v(side * (1.85 - i * 0.16 - 0.64 * t), 0.29 + i * 0.3 + 0.9 * t, z + 0.16 * Math.sin(Math.PI * t)),
          0.15,
          0.08,
          ['#b28d72', '#f5dfa1'],
        );
    }
  draw((t) => v(0, 2.94, -0.8 + 1.6 * t), 0.15, 0.12);
  // A nimbus hangs over the consecrated archway: two interleaved rings so the
  // pinched ends of the sweep never line up, and a tilted third that wheels.
  for (const [r, off, y] of [
    [1.05, 0, 3.78],
    [0.9, Math.PI, 3.78],
  ])
    draw((t) => v(r * Math.sin(t * tau + off), y, r * Math.cos(t * tau + off)), 0.17, 0.09, ['#b88a2a', '#fff3c4']);
  draw((t) => v(0.62 * Math.sin(t * tau), 3.78 + 0.34 * Math.cos(t * tau), 0.62 * Math.cos(t * tau) * 0.35), 0.07, 0.045, [
    '#b88a2a',
    '#fff3c4',
  ]);
}
function cosmic(sweep) {
  const draw = strokes(sweep, 'cosmic');
  for (const [x, z, size] of [
    [0, 0, 1.05],
    [2.25, 1.4, 0.7],
    [0, 3.1, 0.9],
    [-2.25, 1.4, 0.75],
  ]) {
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      draw(
        (t) => {
          const b = t * tau,
            r = size * 0.87;
          return v(
            x + r * (Math.cos(a) * Math.cos(b) - 0.32 * Math.sin(a) * Math.sin(b)),
            1.12 + r * 0.87 * Math.sin(b),
            z + r * (Math.sin(a) * Math.cos(b) + 0.32 * Math.cos(a) * Math.sin(b)),
          );
        },
        0.09,
        0.052,
      );
    }
    for (let i = 0; i < 6; i++)
      draw(
        (t) => arc((i * tau) / 6 + 1.2 * t, size * 0.4 * Math.sin(Math.PI * t), 0.56 + size * t, x, z),
        0.19,
        0.11,
        ['#9b5731', '#ffe0aa'],
      );
  }
}
export const WAVE_FORMS = { ...FINALE_FORMS, wind, sound, nature, poison, light, holy, cosmic };

// Ionic filaments travel inside the opaque object, illuminating cut edges.
// Sample only four primary strokes to keep the animated surface inexpensive.
export function waveRibbons(element, builder) {
  let index = 0;
  WAVE_FORMS[element]((steps, sides, path, section) => {
    if (index++ % 3 || index > 28) return;
    const points = Array.from({ length: 17 }, (_, i) => path(i / 16).toArray());
    builder.ribbon(points, Math.min(0.09, section(0.5)[0] * 0.49), 'xz');
  });
}
