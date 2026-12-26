import { BufferGeometry, Float32BufferAttribute } from 'three';

// Flat strokes are triangulated together so each imprint costs one draw.
// Local +Z follows the launch axis. All dimensions are in contact radii.
export function contactMark(element) {
  const points = [];
  function stroke(x, z, u, v, width, tip = width) {
    const l = Math.hypot(u - x, v - z);
    if (!l) return;
    const dx = (v - z) / l,
      dz = (x - u) / l;
    const a = [x + width * dx, 0, z + width * dz];
    const b = [x - width * dx, 0, z - width * dz];
    const c = [u - tip * dx, 0, v - tip * dz];
    const d = [u + tip * dx, 0, v + tip * dz];
    points.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const tau = 2 * Math.PI;
  const polar = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
  if (element === 'storm') {
    for (let i = 0; i < 7; i++) {
      const a = (tau * i) / 7,
        length = 1.1 + 0.26 * Math.sin(i * 13);
      let prev = polar(a, 0.18);
      for (let j = 1; j <= 8; j++) {
        const next = polar(a + 0.16 * Math.sin(j * 3.6 + i * 2), 0.18 + (length * j) / 8);
        stroke(...prev, ...next, 0.037 - j * 0.003);
        if (j === 4) stroke(...prev, ...polar(a + 0.35, length), 0.022, 0);
        prev = next;
      }
    }
  } else if (element === 'time') {
    for (let i = 0; i < 60; i++) {
      const a = (tau * i) / 60,
        major = i % 5 === 0;
      stroke(...polar(a, major ? 0.76 : 0.94), ...polar(a, 1.06), major ? 0.038 : 0.014);
    }
    stroke(0, 0, 0.54, -0.64, 0.045, 0);
    stroke(0, 0, -0.42, -0.19, 0.054, 0);
  } else if (element === 'motion') {
    for (const side of [-1, 1]) {
      for (const z of [-0.82, -0.28, 0.26]) stroke(side * 0.55, z, 0, z + 0.46, 0.016, 0.09);
      stroke(side * 0.75, -1.72, side * 0.75, 0.48, 0, 0.04);
    }
  } else if (element === 'arcane' || element === 'crystal') {
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6;
      if (element === 'arcane') {
        stroke(...polar(a, 1), ...polar(a + tau / 3, 1), 0.022);
        stroke(...polar(a, 1.08), ...polar(a, 1.3), 0.05, 0);
      } else {
        for (const sign of [-1, 1]) {
          const edge = polar(a + sign * 0.17, 0.72);
          stroke(...polar(a, 0.27), ...edge, 0.01, 0.036);
          stroke(...edge, ...polar(a, i % 2 ? 1.14 : 1.45), 0.036, 0);
        }
      }
    }
  } else if (['fire', 'wind', 'water', 'shadow', 'void', 'gravity', 'sound', 'cosmic'].includes(element)) {
    // [arms, arc sweep, inner radius, outer radius, ripple amplitude, stroke]
    const [arms, sweep, r0, r1, ripple, w] = {
      fire: [7, 0.68, 0.21, 1.23, 0.13, 0.087],
      wind: [3, 2.54, 0.29, 1.19, 0, 0.055],
      water: [4, 1.35, 0.79, 1, 0.14, 0.064],
      shadow: [6, -1.6, 1.38, 0.18, 0.06, 0.095],
      void: [3, -3.7, 1.17, 0.5, 0, 0.076],
      gravity: [5, -1.01, 1.31, 0.87, 0, 0.063],
      sound: [2, 2.92, 0.8, 0.8, 0.23, 0.043],
      cosmic: [3, 4.62, 0.41, 1.13, 0.21, 0.038],
    }[element];
    const steps = Math.floor(56 / arms);
    for (let i = 0; i < arms; i++) {
      const at = (t) =>
        polar((tau * i) / arms + t * sweep, r0 + (r1 - r0) * t + ripple * Math.sin(t * tau * 2));
      for (let j = 0; j < steps; j++) {
        const t = j / steps,
          v = (j + 1) / steps;
        stroke(...at(t), ...at(v), w * Math.sin(t * Math.PI), w * Math.sin(v * Math.PI));
      }
    }
  } else if (['nature', 'blood', 'poison', 'illusion', 'holy'].includes(element)) {
    // Leaf veins, lancets, paired droplets, mirrored eyes and feather fans.
    const [n, span, tilt, reach] = {
      nature: [7, 0.27, 0.36, 1.17],
      blood: [8, 0.12, 0, 1.35],
      poison: [5, 0.34, -0.13, 0.96],
      illusion: [3, 0.48, 0, 1.27],
      holy: [10, 0.16, -0.35, 1.21],
    }[element];
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n,
        tip = polar(a + tilt, reach * (i % 2 ? 0.87 : 1));
      for (const sign of [-1, 1]) {
        const edge = polar(a + tilt * 0.4 + sign * span, 0.67);
        stroke(...polar(a, 0.19), ...edge, 0.012, 0.044);
        stroke(...edge, ...tip, 0.044, 0);
      }
      stroke(...polar(a, 0.31), ...polar(a + tilt * 0.62, 0.83), 0.044, 0);
    }
  } else if (['frost', 'earth', 'tech', 'light', 'force'].includes(element)) {
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6;
      if (element === 'light') {
        stroke(...polar(a, 0.17), ...polar(a, 1.39), 0.076, 0);
        stroke(...polar(a + tau / 12, 0.37), ...polar(a + tau / 12, 0.9), 0.043, 0);
      } else if (element === 'frost') {
        stroke(...polar(a, 0.11), ...polar(a, 1.23), 0.048, 0.012);
        for (const r of [0.49, 0.78])
          for (const sign of [-1, 1])
            stroke(...polar(a, r), ...polar(a + sign * 0.27, r + 0.19), 0.032, 0.014);
      } else if (element === 'earth') {
        const edge = polar(a + 0.19, 0.74);
        stroke(...polar(a, 0.13), ...edge, 0.016, 0.064);
        stroke(...edge, ...polar(a - 0.05, i % 2 ? 1.19 : 1.41), 0.064, 0);
        stroke(...edge, ...polar(a + 0.48, 0.94), 0.035, 0);
      } else if (element === 'force') {
        for (const r of [0.63, 1.13])
          for (const sign of [-1, 1])
            stroke(...polar(a + sign * 0.41, r - 0.22), ...polar(a, r), 0.019, 0.068);
      } else {
        const corner = polar(a, 0.77);
        stroke(...polar(a, 0.29), ...corner, 0.033);
        stroke(...corner, ...polar(a + 0.32, 0.77), 0.033);
        stroke(...polar(a + 0.32, 0.77), ...polar(a + 0.32, 1.17), 0.033);
        stroke(...polar(a + 0.32, 1.11), ...polar(a + 0.32, 1.22), 0.07);
      }
    }
  } else return null;
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3));
}
