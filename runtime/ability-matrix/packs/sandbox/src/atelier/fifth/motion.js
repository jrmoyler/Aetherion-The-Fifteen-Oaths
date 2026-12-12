import { relayRunner } from './RelayRunner.js';
import { sculpt } from '../sculpture/surface.js';
import { instruments } from '../sculpture/instruments.js';
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh } from 'three';
import {
  TAU,
  phase,
  ease,
  many,
  metal,
  neon,
  node,
  box,
  disc,
  hoop,
  rod,
  plate,
  floorHoop,
  reveal
} from './form.js';

const ember = () => neon('#ff8558'),
  chalk = () => neon('#fff0cf'),
  enamel = () => metal('#285969', '#123a40');
const authored = [
  {
    id: 'vaulting-spar',
    label: 'Vaulting Spar',
    element: 'motion',
    accent: '#ffaa73',
    cast: 'line',
    range: 17,
    radius: 2.45,
    duration: 1.7,
    hint: 'Plant a fiberglass spar short of the aim point. Its weighted shoe vaults overhead and lands in a broad heel strike.',
    build(group) {
      const g = node(group),
        mast = node(g),
        shell = enamel(),
        tip = ember(),
        tape = chalk();
      const ribs = many(12, (k) =>
        box(mast, k % 4 === 1 ? tip : k % 4 === 2 ? tape : shell, 0, 0, 0, 0.21, 1, 0.21)
      );
      const shoe = node(mast, 0, 5, 0);
      shoe.rotation.y = 0.67;
      const boot = plate(
        shoe,
        shell,
        [
          [-0.94, -0.22],
          [-0.88, 0.4],
          [-0.48, 0.61],
          [-0.24, 0.26],
          [0.24, 0.02],
          [0.73, 0.055],
          [0.96, -0.11],
          [0.84, -0.25]
        ],
        0.5
      );
      boot.position.z = -0.25;
      box(shoe, tip, -0.02, -0.27, 0, 1.89, 0.13, 0.64);
      for (let k = 0; k < 3; k++)
        rod(
          shoe,
          tape,
          [-0.41 + k * 0.17, 0.37 - k * 0.095, -0.29],
          [-0.27 + k * 0.17, 0.29 - k * 0.095, -0.29],
          0.048
        );
      for (const x of [-0.65, -0.1, 0.55])
        for (const z of [-0.21, 0.21]) disc(shoe, tape, x, -0.42, z, 0.08, 0.025, 0.18, 7);
      const socket = disc(g, shell, 0, 0.12, 0, 0.44, 0.59, 0.25, 8),
        target = floorHoop(g, tip, 2.4);
      return { g, mast, socket, target, ribs };
    },
    update({ g, mast, socket, target, ribs }, t, reach, strike) {
      const span = Math.min(reach * 0.58, 5),
        sweep = 0.77,
        pivot = reach - span * Math.cos(sweep),
        lateral = -span * Math.sin(sweep),
        p = phase(t, 0.16, 0.73);
      reveal(g, t, 0.86);
      mast.position.set(lateral, 0.42, pivot);
      socket.position.set(lateral, 0.12, pivot);
      target.position.z = reach;
      mast.scale.y = span / 5;
      mast.rotation.order = 'YXZ';
      mast.rotation.set(-1.38 + 2.95 * ease(p), sweep, 0);
      // Bow in the plane of the vault: the shaft trails the rising heel and
      // straightens just before the shoe reaches the floor. Both ends stay pinned.
      const flex = 1.85 * Math.sin(Math.PI * phase(t, 0.06, 0.7)) * (1 - ease(phase(t, 0.54, 0.7)));
      ribs.forEach((rib, k) => {
        const a = k / 12,
          b = (k + 1) / 12;
        const z = -flex * Math.sin(Math.PI * a),
          nz = -flex * Math.sin(Math.PI * b),
          dy = 5 / 12;
        rib.position.set(0, (5 * (a + b)) / 2, (z + nz) / 2);
        rib.rotation.x = Math.atan2(nz - z, dy);
        rib.scale.y = Math.hypot(nz - z, dy) * 1.035;
      });
      target.scale.setScalar(0.77 + 0.23 * p);
      if (p === 1 && t < 0.85) strike('heel', 0, reach, 2.45);
    }
  },
  {
    id: 'banked-slalom',
    panelColors: ['#394d64','#96cbd5','#fff5df'],
    reliefScale: 0.37,
    contactScale: 0.65,
    label: 'Banked Slalom',
    element: 'motion',
    accent: '#ff9674',
    cast: 'line',
    range: 22,
    radius: 1.25,
    duration: 1.95,
    hint: 'A downhill ski carves a visible S-track. Bodies on its alternating banks take the hit.',
    build(group) {
      const g = node(group),
        ski = node(g),
        blue = enamel(),
        white = chalk(),
        edge = ember();
      const runners = [];
      for (const side of [-1, 1]) {
        const blade = node(ski, side * 0.34, 0.22, 0);
        runners.push(blade);
        plate(
          blade,
          blue,
          [
            [-0.18, -1.45],
            [0.18, -1.45],
            [0.27, 0.8],
            [0.18, 1.4],
            [0, 1.62],
            [-0.2, 1.35],
            [-0.26, 0.8]
          ],
          0.12
        ).rotation.x = Math.PI / 2;
        box(blade, edge, 0, 0.13, 0, 0.085, 0.085, 2.5);
        box(blade, white, 0, 0.29, -0.06, 0.27, 0.24, 0.58);
      }
      const ribbons = many(34, () => {
        const pair = node(g);
        box(pair, edge, -0.27, 0, 0, 0.095, 0.065, 1);
        box(pair, white, 0.27, 0, 0, 0.065, 0.05, 1);
        return pair;
      });
      const poles = many(3, (i) => {
        const n = node(g),
          side = i % 2 ? -1 : 1;
        rod(n, white, [0, 0.04, 0], [side * 0.13, 1.64, 0], 0.055);
        const flag = plate(
          n,
          i % 2 ? blue : edge,
          [
            [0, 0],
            [side * 0.69, -0.14],
            [0, -0.46]
          ],
          0.035
        );
        flag.position.set(side * 0.13, 1.62, 0);
        return n;
      });
      const spray = many(10, (i) =>
        plate(
          g,
          i % 3 ? blue : edge,
          [
            [-0.08, 0],
            [0.08, 0.01],
            [0.12, 0.46],
            [0.02, 0.68]
          ],
          0.04
        )
      );
      return { g, ski, ribbons, poles, spray, runners };
    },
    update({ g, ski, ribbons, poles, spray, runners }, t, reach, strike) {
      reveal(g, t, 0.86);
      const p = ease(phase(t, 0.07, 0.85)),
        amp = Math.min(2.1, reach * 0.14);
      const x = (s) => amp * Math.sin(s * TAU * 1.5) * Math.sin(s * Math.PI);
      poles.forEach((pole, i) => {
        const at = (i + 0.5) / 3,
          side = i % 2 ? -1 : 1;
        pole.position.set(x(at) + side * 0.64, 0, at * reach);
        pole.rotation.z = side * 0.32 * Math.exp(-60 * (p - at) ** 2);
      });
      ribbons.forEach((r, i) => {
        const a = i / 34,
          b = (i + 1) / 34,
          dx = x(b) - x(a),
          dz = reach / 34;
        r.visible = b <= p;
        r.position.set((x(a) + x(b)) / 2, 0.06, ((a + b) * reach) / 2);
        r.rotation.y = Math.atan2(dx, dz);
        r.scale.z = Math.hypot(dx, dz);
      });
      ski.position.set(x(p), 0.24, reach * p);
      ski.rotation.y = Math.atan2(x(p + 0.001) - x(p), 0.001 * reach);
      const bank = Math.sin(TAU * 1.5 * p);
      ski.rotation.z = 0.54 * bank;
      runners.forEach((runner, i) => {
        const side = i ? 1 : -1,
          inside = Math.max(0, side * bank);
        runner.position.y = 0.22 + 0.53 * inside;
        runner.rotation.z = side * 0.63 * inside;
        runner.rotation.x = -0.28 * inside;
      });
      spray.forEach((chip, j) => {
        const a = (p * 5 + j * 0.19) % 1,
          side = Math.sin(TAU * p * 1.5) > 0 ? -1 : 1;
        chip.visible = p > 0.07 && p < 0.96;
        chip.position.set(
          x(p) + side * (0.32 + a * 0.84),
          0.18 + 1.04 * Math.sin(a * Math.PI),
          p * reach - 0.67 - a * 0.84
        );
        chip.rotation.set(-0.78 + a, 0, side * (-0.54 - a));
        chip.scale.setScalar(1 - a * 0.74);
      });
      if (p > 0 && p < 1) strike('edge', x(p), p * reach, 1.25);
    }
  },
  {
    id: 'lemniscate-silk',
    contactScale: 0.44,
    label: 'Figure Eight Silk',
    element: 'motion',
    accent: '#ffc6a2',
    cast: 'zone',
    range: 16,
    radius: 3.6,
    duration: 2.2,
    hint: 'Lay a figure eight on the ground. A silk streamer whips along both lobes and crosses the center twice.',
    build(group) {
      const g = node(group),
        silk = new BufferGeometry(),
        strips = 36;
      const pos = new BufferAttribute(new Float32Array((strips + 1) * 4 * 3), 3).setUsage(
        DynamicDrawUsage
      );
      const indices = [[], [], []];
      for (let i = 0; i < strips; i++)
        for (let j = 0; j < 3; j++) {
          const a = i * 4 + j;
          indices[j].push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
        }
      silk.setAttribute('position', pos);
      silk.setIndex(indices.flat());
      indices.forEach((ix, j) => silk.addGroup(j * ix.length, ix.length, j));
      const cloth = new Mesh(silk, [chalk(), metal('#f78764', '#822a2c'), ember()]);
      cloth.frustumCulled = false;
      g.add(cloth);
      const baton = node(g);
      disc(baton, enamel(), 0, 0, 0, 0.12, 0.18, 1.16, 12);
      for (const y of [-0.57, 0.57]) disc(baton, chalk(), 0, y, 0, 0.19, 0.19, 0.12);
      const stitchInk = metal('#b96a57', '#713524');
      const stitches = many(44, (i) => {
        const a = (i * TAU) / 44,
          b = ((i + 0.72) * TAU) / 44;
        return rod(
          g,
          i % 4 === 0 ? chalk() : stitchInk,
          [3.14 * Math.sin(a), 0.07, 1.8 * Math.sin(2 * a)],
          [3.14 * Math.sin(b), 0.07, 1.8 * Math.sin(2 * b)],
          0.052
        );
      });
      return { g, silk, pos, baton, strips, stitches };
    },
    update({ g, silk, pos, baton, strips, stitches }, t, reach, strike) {
      reveal(g, t, 0.89);
      const p = phase(t, 0.08, 0.86);
      stitches.forEach((stitch, i) => {
        stitch.visible = p >= (i + 1) / 44;
      });
      for (let i = 0; i <= strips; i++) {
        const trail = i / strips,
          q = Math.max(0, p - trail * 0.28),
          a = q * TAU;
        const x = 3.14 * Math.sin(a),
          y = 1.22 + 0.75 * Math.cos(2 * a),
          z = 1.8 * Math.sin(2 * a);
        const dx = 3.14 * Math.cos(a),
          dz = 3.6 * Math.cos(2 * a),
          len = Math.hypot(dx, dz);
        const roll = 0.52 + 1.05 * Math.sin(a * 2.1 - trail * 2),
          width = (0.49 + 0.23 * Math.sin(Math.PI * trail)) * (1 - trail * 0.86);
        const wx = (-dz / len) * width * Math.cos(roll),
          wy = width * Math.sin(roll),
          wz = (dx / len) * width * Math.cos(roll);
        for (let j = 0; j < 4; j++) {
          const offset = silkEdges[j];
          pos.setXYZ(i * 4 + j, x + wx * offset, y + wy * offset, z + wz * offset);
        }
        if (i === 0) {
          baton.position.set(x, y, z);
          baton.rotation.z = p * TAU * 2;
          if (p > 0 && p < 1) strike(p < 0.5 ? 'near-lobe' : 'far-lobe', x, z, 0.88);
        }
      }
      pos.needsUpdate = true;
      silk.computeVertexNormals();
    }
  },
  {
    id: 'relay-handoff',
    reliefScale: 0.37,
    contactScale: 0.69,
    label: 'Relay Handoff',
    element: 'motion',
    accent: '#ffc08d',
    cast: 'line',
    range: 21,
    radius: 1.4,
    duration: 1.85,
    hint: 'A luminous baton changes runners twice. Each exchange sends it diagonally into the next lane.',
    build(group) {
      const g = node(group),
        black = enamel(),
        amber = ember(),
        ivory = chalk(),
        baton = node(g);
      disc(baton, black, 0, 0, 0, 0.19, 0.19, 1.42, 16);
      for (const s of [-1, 1]) disc(baton, amber, 0, s * 0.69, 0, 0.2, 0.2, 0.24, 16);
      const gates = many(2, () => {
        const n = node(g);
        for (const x of [-2.7, 2.7]) {
          box(n, black, x, 0.7, 0, 0.18, 1.4, 0.3);
          box(n, ivory, x, 1.37, 0, 0.33, 0.17, 0.4);
        }
        for (let j = 0; j < 6; j++) box(n, ivory, j - 0.5 * 5, 0.06, 0, 0.65, 0.06, 0.28);
        return n;
      });
      const grips = many(2, (i) => {
        const arm = node(g),
          hand = node(arm);
        const sign = i ? 1 : -1;
        const palm = plate(
          hand,
          black,
          [
            [-0.45, -0.18],
            [-0.22, -0.62],
            [0.18, -0.57],
            [0.51, -0.03],
            [0.34, 0.19],
            [-0.18, 0.25]
          ],
          0.2
        );
        palm.rotation.x = 0.16;
        const fingers = many(4, (j) => {
          const finger = node(hand, (j - 1.5) * 0.2, 0.12, 0),
            len = 0.41 + 0.14 * Math.sin(((j + 0.5) * Math.PI) / 4);
          rod(finger, ivory, [0, 0, 0], [0, len, 0.09], 0.065);
          rod(finger, amber, [0, len, 0.09], [sign * 0.045, len + 0.13, 0.21], 0.067);
          return finger;
        });
        rod(hand, ivory, [sign * 0.38, -0.1, 0], [sign * 0.61, 0.18, 0.2], 0.105);
        const relayMark = node(arm, 0, -0.5, 0);
        for (const side of [-1, 1]) rod(relayMark, amber, [side * 0.6, 0, -0.4], [0, 0, 0.31], 0.075);
        const runner=relayRunner(arm,-sign);
        return { arm, hand, fingers, relayMark, runner };
      });
      return { g, baton, gates, grips };
    },
    update({ g, baton, gates, grips }, t, reach, strike) {
      reveal(g, t, 0.87);
      const p = phase(t, 0.09, 0.82),
        step = Math.min(2, Math.floor(p * 3)),
        u = p * 3 - step;
      const stations = [0, 2.1, -2.1, 0],
        x = stations[step] + (stations[step + 1] - stations[step]) * ease(u),
        z = p * reach;
      gates.forEach((gate, i) => {
        gate.position.z = (reach * (i + 1)) / 3;
      });
      grips.forEach(({ arm, hand, fingers, relayMark, runner }, i) => {
        const side = i ? -1 : 1,
          at = (i + 1) / 3,
          clutch = Math.exp(-((p - at) ** 2) / 0.004);
        arm.position.set(side * (2.12 + 0.6 * (1 - clutch)), 0.66, at * reach);
        hand.scale.setScalar(.62);
        runner.rotation.z = side * .14 * clutch;
        runner.rotation.x = .10 * Math.sin(p * TAU * 1.5 + i);
        hand.rotation.set(0.18, -side * 0.22, -side * (0.48 + 0.58 * (1 - clutch)));
        relayMark.visible = p >= at;
        relayMark.scale.setScalar(1 + 0.38 * clutch);
        fingers.forEach((f, j) => {
          f.rotation.x = clutch * (1.02 - j * 0.09);
        });
      });
      baton.position.set(x, 0.84 + 1.45 * Math.sin(Math.PI * u), z);
      baton.rotation.set(Math.PI * 0.36, u * TAU, step * 0.8);
      if (p > 0 && p < 1) strike('leg' + step, x, z, 1.4);
    }
  },
  {
    id: 'skipjack-trio',
    reliefScale: 0.50,
    contactScale: 0.65,
    label: 'Skipjack Trio',
    element: 'motion',
    accent: '#ffb079',
    cast: 'line',
    range: 19,
    radius: 1.55,
    duration: 2,
    hint: 'Three skipping discs fan out. Only their staggered touchdowns strike, leaving gaps between the skips.',
    build(group) {
      const g = node(group),
        light = chalk(),
        hot = ember(),
        hull = enamel();
      const discs = many(3, (index) => {
        const n = node(g);
        disc(n, hull, 0, 0, 0, 0.69, 0.46, 0.27, 24);
        for (let i = 0; i < 3 + index; i++) {
          const v = node(n);
          v.rotation.y = (i * TAU) / (3 + index);
          const wing = plate(
            v,
            hull,
            [
              [-0.19, 0.18],
              [0.13, 0.1],
              [0.53, 0.53],
              [0.38, 0.83],
              [0.07, 0.81],
              [-0.22, 0.53]
            ],
            0.11
          );
          wing.position.y = 0.2;
          wing.rotation.x = Math.PI / 2;
          wing.scale.set(1.22 - index * 0.24, 1.25 + index * 0.21, 1);
          rod(v, light, [-0.06, 0.22, 0.23], [0.2, 0.22, 0.71], 0.07);
        }
        const h = hoop(n, hot, 0, 0, 0, 0.66, 0.075);
        h.rotation.x = Math.PI / 2;
        disc(n, hot, 0, 0.24, 0, 0.19, 0.28, 0.17, 8);
        return n;
      });
      const wakes = many(3, () => many(6, () => box(g, light, 0, 0, 0, 0.095, 0.052, 1)));
      const divots = many(3, () =>
        many(3, () => {
          const n = node(g);
          for (const side of [-1, 1]) rod(n, hot, [0, 0.07, -0.52], [side * 0.42, 0.09, 0.21], 0.058);
          return n;
        })
      );
      return { g, discs, wakes, divots };
    },
    update({ g, discs, wakes, divots }, t, reach, strike) {
      reveal(g, t, 0.9);
      discs.forEach((d, i) => {
        const p = phase(t, 0.03 + 0.055 * i, 0.77 + 0.055 * i),
          bounce = p * 3,
          index = Math.min(2, Math.floor(bounce)),
          u = bounce - index,
          x = (i - 1) * 2.45 * p,
          z = reach * p;
        const heightScale = [0.65, 1.15, 1.48][i];
        d.position.set(x, 0.18 + heightScale * (1.7 - index * 0.38) * Math.sin(Math.PI * u), z);
        d.rotation.set(0.31 * Math.sin(u * Math.PI), bounce * 4, 0.38 * (i - 1));
        divots[i].forEach((mark, j) => {
          const q = (j + 1) / 3;
          mark.visible = p >= q - 0.025;
          mark.position.set((i - 1) * 2.45 * q, 0, reach * q);
          mark.rotation.y = (i - 1) * 0.22;
        });
        wakes[i].forEach((trail, j) => {
          const q = Math.max(0, p - j * 0.014),
            r = Math.max(0, p - (j + 1) * 0.014);
          const yi = 0.18 + (skipHeight(q) - 0.18) * heightScale,
            yj = 0.18 + (skipHeight(r) - 0.18) * heightScale,
            dz = (q - r) * reach,
            dx = (i - 1) * 2.45 * (q - r),
            dy = yi - yj;
          trail.visible = p > j * 0.014 && p < 1;
          trail.position.set(((i - 1) * 2.45 * (q + r)) / 2, (yi + yj) / 2, (reach * (q + r)) / 2);
          trail.rotation.order = 'YXZ';
          trail.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0);
          trail.scale.set(1 - j * 0.12, 1, Math.hypot(dx, dy, dz));
        });
        if (p > 0 && u > 0.89) strike('skip' + i + '-' + index, x, z, 1.55);
      });
    }
  }
];
function skipHeight(p) {
  const hops = p * 3,
    leg = Math.min(2, Math.floor(hops));
  return 0.18 + (1.7 - leg * 0.38) * Math.sin(Math.PI * (hops - leg));
}
const silkEdges = [-1, -0.83, 0.79, 1];

export const motion = authored.map(spell => sculpt(spell, instruments));
