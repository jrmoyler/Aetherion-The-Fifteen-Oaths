import { solderTrace } from './SolderTrace.js';
import { circuitBoard } from './CircuitBoard.js';
import { sculpt } from '../sculpture/surface.js';
import { instruments } from '../sculpture/instruments.js';
import { ExtrudeGeometry, Mesh, Path, Shape } from 'three';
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
  rod,
  plate,
  floorHoop,
  reveal
} from './form.js';

const alloy = () => metal('#68949e', '#19383f'),
  pcb = () => metal('#183e48', '#0b292f'),
  cyan = () => neon('#94ffff'),
  orange = () => neon('#ff914c');
const authored = [
  {
    id: 'pick-and-place',
    label: 'Pick and Place',
    element: 'tech',
    accent: '#7cecdf',
    cast: 'zone',
    range: 19,
    radius: 3.2,
    duration: 2.55,
    hint: 'Place a miniature circuit assembly line. A rail-mounted vacuum head seats three chips in a triangular pattern.',
    build(group) {
      const g = node(group),
        board = pcb(),
        rail = alloy(),
        live = cyan(),
        legs = orange();
      board.roughness = 0.76;
      board.metalness = 0.22;
      const circuit = circuitBoard(g, pads);
      for (const [x, z] of pads) {
        box(g, board, x, 0.12, z, 1.69, 0.24, 1.43);
        for (const side of [-1, 1]) box(g, rail, x + side * 0.71, 0.27, z, 0.1, 0.06, 1.21);
      }
      box(g, board, -2.24, 0.11, -1.96, 0.86, 0.22, 0.73);
      for (let i = 0; i < 3; i++) {
        const [x, z] = pads[i],
          lane = 2.28 - i * 0.13,
          tail = z + 0.18 * (i + 1);
        rod(g, rail, [x, 0.21, z], [x, 0.21, tail], 0.044);
        rod(g, rail, [x, 0.21, tail], [lane, 0.21, tail], 0.044);
        rod(g, rail, [lane, 0.21, tail], [lane, 0.21, -1.98], 0.044);
        disc(g, legs, lane, 0.21, -1.98, 0.075, 0.075, 0.04);
        for (const side of [-1, 1]) box(g, live, x + side * 0.38, 0.21, z, 0.07, 0.04, 0.61);
      }
      for (const x of [-2.55, 2.55]) {
        for (const z of [-1.92, 1.92]) box(g, rail, x, 1.1, z, 0.22, 2.2, 0.22);
        box(g, rail, x, 2.16, 0, 0.2, 0.21, 4.2);
      }
      const beam = node(g);
      box(beam, rail, 0, 2.18, 0, 5.4, 0.21, 0.24);
      const head = node(beam);
      box(head, board, 0, 2, 0, 0.69, 0.64, 0.63);
      for (const side of [-1, 1]) {
        box(head, legs, side * 0.34, 2, -0.24, 0.19, 0.52, 0.18);
        box(head, live, side * 0.21, 2.12, -0.33, 0.13, 0.11, 0.06);
      }
      const piston = node(head, 0, 1.85, 0);
      disc(piston, rail, 0, -0.42, 0, 0.13, 0.13, 0.86);
      disc(piston, live, 0, -0.89, 0, 0.27, 0.12, 0.18);
      const chips = many(3, (i) => {
        const [x, z] = pads[i],
          chip = node(g, x, 0.16, z);
        box(chip, board, 0, 0.06, 0, 0.86, 0.29, 0.78);
        for (let j = -1; j <= 1; j++)
          for (const s of [-1, 1]) box(chip, legs, s * 0.51, 0.01, j * 0.25, 0.29, 0.12, 0.09);
        box(chip, live, -0.22, 0.22, -0.2, 0.13, 0.035, 0.13);
        chip.scale.setScalar(1.35);
        box(chip, legs, 0, 0.22, 0, 0.57, 0.07, 0.54);
        for (let k = 0; k < 3; k++) box(chip, board, -0.15 + k * 0.15, 0.27, 0, 0.065, 0.04, 0.35);
        return chip;
      });
      return { g, beam, head, piston, chips, circuit };
    },
    update({ g, beam, head, piston, chips, circuit }, t, reach, strike) {
      reveal(g, t, 0.88);
      const cycle = phase(t, 0.08, 0.86) * 3,
        i = Math.min(2, Math.floor(cycle)),
        u = cycle - i;
      circuit.value = cycle;
      const prev = i ? pads[i - 1] : [-2.2, -1.9],
        dest = pads[i],
        f = ease(phase(u, 0, 0.49));
      head.position.x = prev[0] + (dest[0] - prev[0]) * f;
      beam.position.z = prev[1] + (dest[1] - prev[1]) * f;
      piston.position.y = 2.04 - 0.86 * Math.sin(Math.PI * phase(u, 0.49, 0.98));
      head.rotation.y = 0.18 * Math.sin(Math.PI * f);
      chips.forEach((chip, j) => {
        chip.visible = j <= i;
        if (j === i && u < 0.73)
          chip.position.set(head.position.x, Math.max(0.29, piston.position.y - 1.03), beam.position.z);
        else chip.position.set(pads[j][0], 0.29, pads[j][1]);
      });
      if (u >= 0.73 && t < 0.88) strike('seat' + i, dest[0], dest[1], 1.32);
    }
  },
  {
    id: 'pen-plotter',
    label: 'Pen Plotter',
    element: 'tech',
    accent: '#72fff0',
    cast: 'zone',
    range: 18,
    radius: 3.1,
    duration: 2.5,
    hint: 'Plot a five-point star at the aim point. Its stylus cuts precisely along the glowing strokes.',
    build(group) {
      const g = node(group),
        rail = alloy(),
        dark = pcb(),
        light = cyan(),
        amber = orange(),
        carriage = node(g);
      for (const s of [-1, 1]) {
        box(g, dark, s * 3.2, 0.35, 0, 0.36, 0.6, 6.5);
        box(g, rail, s * 3.2, 0.68, 0, 0.13, 0.12, 6.35);
      }
      box(carriage, rail, 0, 1.25, 0, 6.5, 0.2, 0.22);
      const pen = node(carriage);
      box(pen, dark, 0, 1.24, 0, 0.59, 0.53, 0.6);
      disc(pen, amber, 0, 0.78, 0, 0.16, 0.17, 0.74);
      disc(pen, light, 0, 0.29, 0, 0.15, 0.009, 0.26);
      const cartridge = plate(
        pen,
        dark,
        [
          [-0.28, 0],
          [-0.36, 0.46],
          [-0.17, 0.76],
          [0.21, 0.76],
          [0.35, 0.45],
          [0.27, 0]
        ],
        0.46
      );
      cartridge.position.set(0, 1.37, -0.23);
      for (let j = 0; j < 3; j++)
        box(pen, j === 1 ? light : amber, -0.18 + j * 0.18, 1.84, -0.27, 0.085, 0.23, 0.06);
      const solder = many(5, (i) => {
        const n = node(g, star[i][0], 0.19, star[i][1]);
        disc(n, amber, 0, 0, 0, 0.22, 0.32, 0.11, 6);
        disc(n, light, 0, 0.08, 0, 0.09, 0.15, 0.09, 6);
        return n;
      });
      return {
        g,
        carriage,
        pen,
        solder,
        trace: solderTrace(g,star),
        strokes: many(5, () => box(g, light, 0, 0.13, 0, 0.12, 0.065, 1))
      };
    },
    update({ g, carriage, pen, solder, strokes, trace }, t, reach, strike) {
      reveal(g, t, 0.88);
      const p = phase(t, 0.08, 0.85) * 5;
      trace.value = p;
      solder.forEach((bead, i) => {
        bead.visible = p >= i;
        bead.scale.setScalar(1 + 0.35 * Math.max(0, 1 - (p - i) * 6));
      });
      for (let i = 0; i < 5; i++) {
        const from = star[i],
          to = star[(i + 1) % 5],
          f = phase(p, i, i + 1),
          dx = (to[0] - from[0]) * f,
          dz = (to[1] - from[1]) * f,
          s = strokes[i];
        s.visible = f > 0;
        s.position.set(from[0] + dx / 2, 0.13, from[1] + dz / 2);
        s.rotation.y = Math.atan2(dx, dz);
        s.scale.z = Math.hypot(dx, dz);
        if (i === Math.min(4, Math.floor(p))) {
          pen.position.x = from[0] + dx;
          carriage.position.z = from[1] + dz;
          if (t > 0.08 && t < 0.86) strike('trace', pen.position.x, carriage.position.z, 0.63);
        }
      }
    }
  },
  {
    id: 'optical-checksum',
    label: 'Optical Checksum',
    element: 'tech',
    accent: '#ff8976',
    cast: 'line',
    range: 21,
    radius: 2,
    duration: 1.95,
    hint: 'Project a striped code down the lane. The reader trips a crosswise burst at each wide bar and verifies the final checksum at the aim point.',
    build(group) {
      const g = node(group),
        amber = orange(),
        carbon = pcb(),
        led = cyan(),
        laser = neon('#ff5f54');
      const bars = many(13, (i) => box(g, i % 4 === 1 ? amber : carbon, 0, 0.07, 0, 3.35, 0.08, 1));
      const scanner = node(g);
      for (const x of [-1.94, 1.94]) {
        box(scanner, carbon, x, 0.65, 0, 0.55, 1.3, 0.85);
        box(scanner, amber, x, 1.25, 0, 0.59, 0.15, 0.9);
      }
      for (const side of [-1, 1]) {
        const head = plate(
          scanner,
          carbon,
          [
            [-0.05, 0.22],
            [-0.47, 0.38],
            [-0.64, 1.25],
            [-0.31, 1.51],
            [0.15, 1.01]
          ],
          0.42
        );
        head.scale.x = side;
        head.position.set(side * 1.94, 0.05, -0.23);
        box(scanner, led, side * 1.93, 0.82, -0.42, 0.23, 0.38, 0.11);
      }
      box(scanner, laser, 0, 0.79, 0, 3.73, 0.14, 0.13);
      const terminator = node(g);
      box(terminator, carbon, 0, 0.12, 0, 3.5, 0.13, 0.47);
      const readout = node(scanner);
      const swipe = box(readout, led, 0, 0.19, 0, 3.45, 0.1, 0.12);
      for (const side of [-1, 1])
        rod(readout, laser, [side * 1.81, 0.77, 0], [side * 1.51, 0.2, 0], 0.062);
      const check = node(terminator);
      for (const side of [-1, 1]) {
        rod(check, led, [side * 0.94, 0.23, -0.11], [side * 1.19, 0.23, 0.14], 0.07);
        rod(check, led, [side * 1.19, 0.23, 0.14], [side * 1.58, 0.23, -0.27], 0.07);
      }
      return { g, bars, scanner, terminator, check, readout };
    },
    update({ g, bars, scanner, terminator, check, readout }, t, reach, strike) {
      reveal(g, t, 0.88);
      const p = phase(t, 0.12, 0.82);
      scanner.position.z = reach * p;
      const nearest = Math.round(p * 14) - 1;
      readout.scale.y = nearest % 4 === 1 || p > 0.98 ? 1.6 : 0.62;
      terminator.position.z = reach;
      check.visible = p > 0.96;
      if (p >= 0.99 && t < 0.88) for (const x of [-1.18, 0, 1.18]) strike('checksum', x, reach, 1.18);
      bars.forEach((bar, i) => {
        const at = (i + 1) / 14;
        bar.position.z = at * reach;
        bar.scale.z = (i % 4 === 1 ? 0.052 : 0.018) * reach;
        bar.scale.y = p > at ? 2 : 1;
        if (i % 4 === 1 && Math.abs(p - at) < 0.034)
          for (const x of [-1.35, 0, 1.35]) strike('read' + i, x, at * reach, 0.92);
      });
    }
  },
  {
    id: 'perforator-bed',
    label: 'Jacquard Punch',
    element: 'tech',
    accent: '#8affd4',
    cast: 'zone',
    range: 18,
    radius: 3,
    duration: 2,
    hint: 'Stamp a staggered pattern into a punch card. The two combs strike alternately, leaving each other’s gaps open.',
    build(group) {
      const g = node(group),
        base = pcb(),
        chrome = alloy(),
        bit = cyan(),
        guide = orange();
      const card = new Shape();
      card.moveTo(-2.6, -1.88);
      card.lineTo(2.22, -1.88);
      card.lineTo(2.6, -1.48);
      card.lineTo(2.6, 1.88);
      card.lineTo(-2.6, 1.88);
      card.closePath();
      for (let i = 0; i < 2; i++)
        for (const x of punchX[i]) {
          const hole = new Path();
          hole.absarc(x, i ? 1 : -1, 0.34, 0, TAU, true);
          card.holes.push(hole);
        }
      const stock = metal('#c59460', '#674027'),
        sheet = new Mesh(
          new ExtrudeGeometry(card, { depth: 0.12, bevelEnabled: false, curveSegments: 16 }),
          stock
        );
      const stockBed = node(g);
      sheet.rotation.x = Math.PI / 2;
      sheet.position.y = 0.45;
      sheet.castShadow = sheet.receiveShadow = true;
      stockBed.add(sheet);
      for (let i = 0; i < 12; i++) box(stockBed, base, -2.26 + i * 0.39, 0.46, -1.59, 0.15, 0.055, 0.15);
      for (const side of [-1, 1])
        for (let j = 0; j < 8; j++)
          box(stockBed, j % 3 ? base : guide, side * 2.37, 0.47, -1.28 + j * 0.36, 0.11, 0.042, 0.16);
      const chads = [];
      const combs = many(2, (i) => {
        const n = node(g);
        box(n, chrome, 0, 2, 0, 4.6, 0.22, 0.3);
        box(n, base, 0, 2.23, 0, 3.8, 0.32, 0.49);
        box(n, guide, 0, 2.42, 0, 3.03, 0.075, 0.17);
        const z = i ? 1 : -1;
        n.position.z = z;
        chads[i] = [];
        for (const x of punchX[i]) {
          disc(n, chrome, x, 1.21, 0, 0.17, 0.18, 1.44, 12);
          disc(n, bit, x, 0.37, 0, 0.18, 0.085, 0.26, 12);
          disc(n, base, x, 1.65, 0, 0.28, 0.22, 0.35, 8);
          const h = floorHoop(stockBed, guide, 0.42);
          h.position.set(x, 0.48, z);
          const slug = disc(g, stock, x, 0.4, z, 0.335, 0.335, 0.12, 16);
          chads[i].push(slug);
        }
        return n;
      });
      return { g, combs, chads, stockBed };
    },
    update({ g, combs, chads, stockBed }, t, reach, strike) {
      reveal(g, t, 0.89);
      stockBed.position.z = 1.06 * ease(phase(t, 0.75, 0.9));
      combs.forEach((n, i) => {
        const start = 0.16 + i * 0.32,
          u = phase(t, start, start + 0.27);
        n.position.y = 0.79 * (1 - Math.sin(Math.PI * u) ** 4);
        if (u > 0.42 && u < 0.62)
          for (const x of punchX[i]) strike('perforate' + i, x, n.position.z, 0.77);
        const fly = ease(phase(t, start + 0.135, start + 0.39));
        chads[i].forEach((slug, j) => {
          const side = j % 2 ? -1 : 1;
          slug.position.set(
            punchX[i][j] + side * 0.72 * fly,
            0.4 + 1.1 * Math.sin(Math.PI * fly) - 0.22 * fly,
            n.position.z + (i ? 1 : -1) * 1.45 * fly
          );
          slug.rotation.set(fly * 3.14, 0, side * fly * 2.62);
        });
      });
    }
  },
  {
    id: 'packet-switch',
    label: 'Packet Switch',
    element: 'tech',
    accent: '#81e1ff',
    cast: 'line',
    range: 23,
    radius: 1.15,
    duration: 2.3,
    hint: 'One packet arrives at a junction and splits into two. Aim the stem between targets to catch both outbound branches.',
    build(group) {
      const g = node(group),
        dark = pcb(),
        live = cyan(),
        gold = orange();
      const tracks = many(3, () => {
        const strip = node(g);
        box(strip, dark, 0, 0.13, 0, 0.53, 0.12, 1);
        for (const x of [-0.19, 0.19]) box(strip, live, x, 0.21, 0, 0.045, 0.045, 1);
        return strip;
      });
      const junction = node(g);
      disc(junction, dark, 0, 0.24, 0, 0.87, 1.03, 0.48, 6);
      disc(junction, gold, 0, 0.52, 0, 0.76, 0.83, 0.13, 6);
      const fins = many(2, (i) => {
        const f = node(junction);
        const s = i ? 1 : -1;
        plate(
          f,
          dark,
          [
            [-0.23, 0],
            [-0.23, 0.73],
            [0, 1.06],
            [0.23, 0.73],
            [0.23, 0]
          ],
          0.26
        );
        box(f, live, 0, 0.58, -0.025, 0.075, 0.62, 0.07);
        f.position.set(s * 0.36, 0.52, -0.1);
        return f;
      });
      const packets = many(3, (i) => {
        const n = node(g),
          tint = i ? gold : live;
        const arrow = plate(
          n,
          dark,
          [
            [-0.38, -0.57],
            [0.38, -0.57],
            [0.38, 0.13],
            [0, 0.72],
            [-0.38, 0.13]
          ],
          0.32
        );
        arrow.rotation.x = Math.PI / 2;
        arrow.position.y = 0.73;
        for (const x of [-0.27, 0, 0.27]) box(n, tint, x, 0.76, -0.17, 0.085, 0.1, 0.44);
        for (const x of [-0.43, 0.43]) box(n, tint, x, 0.59, -0.29, 0.15, 0.17, 0.49);
        n.scale.setScalar(1.25);
        return n;
      });
      const receivers = many(2, (i) => {
        const f = node(g);
        for (const side of [-1, 1]) {
          box(f, dark, side * 0.45, 0.46, 0, 0.25, 0.58, 0.97);
          box(f, i ? live : gold, side * 0.45, 0.78, 0, 0.21, 0.075, 0.66);
        }
        box(f, dark, 0, 0.19, 0, 1.13, 0.25, 1.16);
        return f;
      });
      return { g, tracks, junction, packets, fins, receivers };
    },
    update({ g, tracks, junction, packets, fins, receivers }, t, reach, strike) {
      reveal(g, t, 0.88);
      const fork = reach * 0.4,
        spread = Math.min(4.8, reach * 0.64);
      junction.position.z = fork;
      receivers.forEach((rx, i) => {
        rx.position.set((i ? 1 : -1) * spread, 0, reach);
        rx.rotation.y = Math.atan2((i ? 1 : -1) * spread, reach - fork);
      });
      fins.forEach((fin, i) => {
        const release = ease(phase(t, 0.35, 0.49));
        fin.rotation.z = (i ? 1 : -1) * (0.29 - 0.92 * release);
      });
      for (let i = 0; i < 3; i++) {
        const dx = i ? (i === 1 ? -1 : 1) * spread : 0,
          dz = i ? reach - fork : fork,
          from = i ? fork : 0;
        const track = tracks[i];
        track.position.set(dx / 2, 0, from + dz / 2);
        track.rotation.y = Math.atan2(dx, dz);
        track.scale.z = Math.hypot(dx, dz);
        const p = i ? phase(t, 0.43, 0.84) : phase(t, 0.06, 0.42),
          packet = packets[i];
        packet.visible = i ? t >= 0.43 : t <= 0.43;
        packet.position.set(dx * p, i ? 0.78 * Math.sin(p * Math.PI) : 0, from + dz * p);
        packet.rotation.y = track.rotation.y;
        if (packet.visible && p > 0 && p < 1) strike('packet' + i, dx * p, from + dz * p, 1.15);
      }
    }
  }
];
const pads = [
  [-1.7, -1.1],
  [1.62, -0.36],
  [0.22, 1.32]
];
const star = many(5, (i) => [2.9 * Math.sin((i * TAU * 2) / 5), 2.9 * Math.cos((i * TAU * 2) / 5)]);
const punchX = [
  [-1.75, 0, 1.75],
  [-0.88, 0.88]
];

export const tech = authored.map(spell => sculpt(spell, instruments));
