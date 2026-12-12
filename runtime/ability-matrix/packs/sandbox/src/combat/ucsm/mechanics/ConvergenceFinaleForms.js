import { Vector3 } from 'three';

const pi = Math.PI;
const tau = 2 * pi;
const point = (x, y, z) => new Vector3(x, y, z);
const polar = (angle, radius, y) => point(radius * Math.cos(angle), y, radius * Math.sin(angle));
export const FINALE_PALETTES = {
  gravity: ['#33224f', '#f3ba70'],
  shadow: ['#302440', '#c48ef0'],
  void: ['#0b0713', '#b48cff'],
  blood: ['#730f2f', '#ff9d89'],
  arcane: ['#443579', '#f1cc78'],
  illusion: ['#2f6161', '#eac3d7'],
  time: ['#4c402e', '#d7f6be'],
  motion: ['#2e586a', '#aaf3ef'],
  tech: ['#285e4d', '#c7ff85'],
  force: ['#653e25', '#ffd174']
};
const iron = ['#252934', '#a1b0be'];
const gilding = ['#78502d', '#f7ce83'];

// Each sweep has a polygonal section, with different widths across and along
// the surface normal. Hardware, cut edges and filaments share a single mesh.
function pen(sweep, element) {
  return (path, width, depth, palette = FINALE_PALETTES[element], steps = 18) => {
    sweep(
      steps,
      5,
      path,
      (t) => {
        const taper = 0.22 + 0.78 * Math.sin(t * pi) ** 0.65;
        return [width * taper, depth * taper];
      },
      palette
    );
  };
}

function gravity(sweep) {
  const draw = pen(sweep, 'gravity');
  // A tilted accretion disc folds into a suspended dark throat.
  for (let i = 0; i < 9; i++) {
    const start = (tau * i) / 9;
    draw(
      (t) => {
        const a = start + 3.4 * t,
          r = 2.75 - 2.36 * t;
        return polar(a, r, 0.55 + 1.58 * t + 0.28 * r * Math.sin(a));
      },
      0.27,
      0.11,
      i % 3 ? FINALE_PALETTES.gravity : gilding
    );
  }
  for (let i = 0; i < 5; i++)
    draw(
      (t) => polar(t * tau, 0.6 * Math.sin(((i + 1) * pi) / 6), 1.96 + 0.58 * Math.cos(((i + 1) * pi) / 6)),
      0.17,
      0.1,
      ['#150f26', '#785c91']
    );
}
function shadow(sweep) {
  const draw = pen(sweep, 'shadow');
  for (const side of [-1, 1]) {
    // A hooked wing on either seam, individual remiges turning toward the tip.
    for (let i = 0; i < 7; i++) {
      const reach = 0.65 + 0.2 * i,
        zTip = side < 0 ? 1.9 : 2.6;
      draw(
        (t) =>
          point(
            side * (reach * t + 0.12 * Math.sin(t * pi)),
            0.16 + 0.29 * i + 1.45 * Math.sin(t * pi * 0.8) - 0.71 * t * t,
            (zTip * t * reach) / 2.2
          ),
        0.245,
        0.075
      );
    }
    draw((t) => point(side * (0.35 + 1.77 * t), 0.26 + 1.0 * t, 1.9 * t), 0.14, 0.12, iron);
  }
}
function voidForm(sweep) {
  const draw = pen(sweep, 'void');
  // Two slats of a shear occupy crossing planes, with a dark opening where the jaws meet.
  for (const side of [-1, 1])
    for (const height of [0.1, 0.75, 1.45]) {
      draw((t) => point(-2.2 + 4.4 * t, height + 0.42 * Math.sin(pi * t), side * (-1.46 + 2.92 * t)), 0.32, 0.07);
      draw(
        (t) => point(-2.15 + 4.3 * t, height + 0.11 + 0.42 * Math.sin(pi * t), side * (-1.43 + 2.86 * t)),
        0.065,
        0.045,
        iron
      );
    }
  for (const side of [-1, 1])
    draw((t) => point(side * 0.64 * Math.sin(pi * t), 0.23 + 2.78 * t, -0.08), 0.18, 0.1, ['#06040a', '#c9a8ff']);
}
function blood(sweep) {
  const draw = pen(sweep, 'blood');
  // Ventricular chamber with an aortic arch and two arterial branches.
  for (let i = 0; i < 9; i++) {
    const a = (tau * i) / 9;
    draw(
      (t) => {
        const radius = (0.24 + 0.88 * Math.sin(pi * t) ** 0.76) * (0.6 + 0.4 * t);
        return point(radius * Math.cos(a) + 0.32 * (t - 0.5), 0.22 + 2.47 * t, radius * Math.sin(a) * 0.84);
      },
      0.31,
      0.16,
      i % 3 ? FINALE_PALETTES.blood : ['#502b59', '#e4a4bd']
    );
  }
  for (const side of [-1, 1]) {
    draw((t) => point(side * (0.22 + 1.78 * t), 2.44 + 1.1 * Math.sin(pi * t) - 1.77 * t, 1.33 * t), 0.29, 0.27);
    draw(
      (t) => point(side * (0.31 + 1.73 * t), 1.13 - 0.86 * t + 0.26 * Math.sin(pi * t), 1.42 * t),
      0.1,
      0.085,
      gilding
    );
  }
}
function arcane(sweep) {
  const draw = pen(sweep, 'arcane');
  // Anvil horn, two flat shoulders and a sword running along the output rail.
  for (const side of [-1, 1]) {
    for (const z of [-0.44, 0.44]) {
      draw((t) => point(side * (1.45 - 0.96 * Math.sin(pi * t)), 0.13 + 1.48 * t, z), 0.28, 0.21, iron);
      draw(
        (t) => point(side * (1.54 - 1.21 * t), 1.62 + 0.08 * Math.sin(pi * t), z * (1 - 0.7 * t)),
        0.28,
        0.19,
        gilding
      );
    }
    draw((t) => point(side * 0.48 * Math.sin(pi * t), 1.45 + 0.32 * Math.sin(pi * t), 4.54 * t), 0.25, 0.075);
  }
  for (const side of [-1, 1])
    draw((t) => point(side * (0.08 + 0.61 * t), 1.53 + 0.92 * t, -0.18), 0.14, 0.13, gilding);
}
function illusion(sweep) {
  const draw = pen(sweep, 'illusion');
  // Three hollow masks: cheekbones, brow and a nose with a deliberately empty eye socket.
  for (const [x, z, size] of [
    [0, 0, 1],
    [-2.15, 1.25, 0.68],
    [1.65, 2.1, 0.81]
  ]) {
    for (const side of [-1, 1]) {
      draw(
        (t) =>
          point(
            x + side * size * (0.14 + 0.7 * Math.sin(t * pi * 0.83)),
            0.26 + size * (0.24 + 2.3 * t),
            z + size * (0.16 + 0.33 * Math.sin(pi * t))
          ),
        0.29 * size,
        0.12 * size
      );
      draw(
        (t) =>
          point(x + side * size * (0.08 + 0.76 * t), 0.26 + size * (1.62 + 0.42 * Math.sin(pi * t)), z + 0.31),
        0.18 * size,
        0.1 * size,
        gilding
      );
    }
    draw((t) => point(x, 0.26 + size * (1.1 + 0.6 * t), z + size * (0.45 - 0.3 * t)), 0.17 * size, 0.12 * size);
  }
}
function time(sweep) {
  const draw = pen(sweep, 'time');
  for (const r of [1.63, 1.91])
    draw(
      (t) => point(r * Math.cos(t * tau), 2.1 + r * Math.sin(t * tau), 0),
      0.17,
      0.15,
      r > 1.8 ? iron : gilding,
      32
    );
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12;
    draw(
      (t) => point((1.27 + 0.3 * t) * Math.cos(a), 2.1 + (1.27 + 0.3 * t) * Math.sin(a), 0.08),
      0.1,
      0.075,
      FINALE_PALETTES.time,
      6
    );
  }
  draw((t) => point(-0.95 * t, 2.1 + 0.7 * t, 0.23), 0.15, 0.1);
  draw((t) => point(0.29 * t, 2.1 + 1.27 * t, 0.23), 0.105, 0.075);
}
function motion(sweep) {
  const draw = pen(sweep, 'motion');
  for (const [x0, z0, x1, z1, r] of [
    [0, -1.3, 0, 1.65, 0.77],
    [0, 1.65, 2.15, 3.25, 0.62],
    [2.15, 3.25, 1.2, 5.45, 0.56]
  ]) {
    const dx = x1 - x0,
      dz = z1 - z0,
      n = Math.hypot(dx, dz);
    for (const side of [-1, 1]) {
      const along = (t, offset, y) =>
        point(x0 + dx * t + ((side * dz) / n) * offset, y, z0 + dz * t - ((side * dx) / n) * offset);
      draw((t) => along(t, r, 0.24 + 0.32 * Math.sin(pi * t)), 0.16, 0.13, iron);
      draw((t) => along(t, r * (1 - t), 0.6 + 1.05 * Math.sin(pi * t)), 0.28, 0.1);
    }
  }
}
function tech(sweep) {
  const draw = pen(sweep, 'tech');
  // Split ceramic antennae, a slotted board and gold traces on three relays.
  for (const [x, z, k] of [
    [0, 0, 1],
    [-2.25, -0.8, 0.65],
    [2.25, 0.8, 0.65]
  ]) {
    for (const side of [-1, 1]) {
      draw(
        (t) => point(x + side * k * (0.62 - 0.29 * t), 0.12 + k * (2.27 * t), z + 0.12 * t),
        0.28 * k,
        0.19 * k,
        iron
      );
      draw((t) => point(x + side * k * (0.56 - 0.18 * t), 0.22 + k * (2.25 * t), z + 0.19), 0.085, 0.075);
    }
    for (let i = 0; i < 3; i++)
      draw(
        (t) => point(x + (t - 0.5) * k * (1.56 - 0.19 * i), 0.26 + k * (0.24 + i * 0.32), z + 0.2),
        0.16 * k,
        0.15 * k,
        gilding,
        9
      );
  }
}
function force(sweep) {
  const draw = pen(sweep, 'force');
  // Three distinct drop-hammers: forked housings and a heavy suspended shoe.
  for (const [z, k] of [
    [0, 1],
    [2.25, 0.76],
    [4.55, 1.18]
  ]) {
    for (const side of [-1, 1]) {
      draw((t) => point(side * k * (0.9 - 0.29 * t), 0.12 + k * 2.36 * t, z), 0.27 * k, 0.21 * k, iron);
      draw(
        (t) => point(side * k * (0.73 - 0.55 * t), k * (2.15 + 0.18 * Math.sin(pi * t)), z),
        0.22 * k,
        0.19 * k,
        gilding
      );
    }
    for (const side of [-1, 1])
      draw(
        (t) => point((t - 0.5) * k * 1.22, k * (0.91 + 0.15 * Math.sin(pi * t)), z + side * 0.21 * k),
        0.3 * k,
        0.21 * k
      );
  }
}
export const FINALE_FORMS = {
  gravity,
  shadow,
  void: voidForm,
  blood,
  arcane,
  illusion,
  time,
  motion,
  tech,
  force
};
