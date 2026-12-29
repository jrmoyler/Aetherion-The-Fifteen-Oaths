// Silhouette locks on the painted turnaround rigs. All control points are
// millimetres in the GLB bind frame. Keep the underlying paint for coverage
// and use tapered solid locks only where they actually change the contour.
import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Matrix3, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { withRim } from '../char-material-rim.js';

function kiln(lock) {
  // The part sits over the right eye, with the longer forelock swept left.
  lock(5.2, [19,1778,50], [-14,1782,74], [-40,1758,92], [-58,1716,86]);
  lock(4.2, [12,1770,68], [-8,1768,91], [-18,1738,98], [-32,1706,84]);
  lock(3.8, [18,1764,68], [8,1752,89], [-5,1730,92], [-10,1706,80]);
  lock(4.0, [22,1764,42], [48,1765,67], [68,1744,70], [76,1706,68]);
  lock(4.4, [30,1750,52], [48,1734,84], [54,1708,74], [64,1690,62]);
  for (const s of [-1,1]) {
    for (let i=0; i<6; i++) {
      const x = -7 + s*(77 - 1.6*i), y = 1760 - i*12 + s*4, z = 54 - i*23;
      lock(4 + i%3, [x-s*21,y-20,z], [x+s*5,y+2,z-16],
        [x+s*11,y-5,z-30], [x+s*(i%2 ? 24 : 17),y-19+i*3,z-39]);
    }
    for (let i=0; i<4; i++) {
      const x = s*(12 + 13*i) - 7, y = 1818 - i*9;
      lock(6, [x,y-38,28], [x+s*9,y,-13], [x+s*12,y-8,-58],
        [x+s*22,y-11+(i%2)*9,-82-i*4]);
    }
  }
}

// Repeated coils turn around the knot instead of radiating from a point.
// Bitterglass wears a wide braided chignon, Daybreak a looser low knot.
function knot(lock, wide) {
  const x = 3, y = wide ? 1581 : 1685, z = wide ? -143 : -153;
  const rx = wide ? 46 : 36, ry = wide ? 37 : 34, rz = wide ? 40 : 32;
  for (let i=0; i<24; i++) {
    // Sweep each lock through an oblique slice of the bun. Vary the
    // parting and depth so the ends tuck back into the painted core.
    const h = (i%12 - 5.5)/6, angle = (wide ? .6 : 1.48) + .11*Math.sin(i*2.4);
    const points = [];
    for (let j=0; j<=7; j++) {
      const t = j/7, a = t*5.5 - 1.22;
      const span = Math.sqrt(1-h*h)*(.84+.09*Math.sin(i*3.7+t*4));
      const v = h*.95 + .12*Math.sin(7*t+i*.15);
      const u = span*Math.cos(a);
      points.push([x + rx*(u*Math.cos(angle)-v*Math.sin(angle)),
        y + ry*(u*Math.sin(angle)+v*Math.cos(angle)), z - rz*span*Math.sin(a)]);
    }
    lock(1.1 + (i%4)*.45, ...points);
  }
  for (const s of [-1,1]) {
    for (let i=0; i<3; i++) {
      const w = s*(rx+i*3), length = wide ? 38 : 52;
      lock(1.9-i*.5, [x+w*.38,y+12,z+12], [x+w,y-7,z-17],
        [x+w*.78,y-34,z-7-i*6], [x+w*(1.12-i*.14),y-length+i*7,z-12]);
    }
    if (wide) {
      lock(1.9, [s*61,1634,25], [s*82,1601,47], [s*71,1560,44], [s*79,1524+8*s,25]);
      lock(1.1, [s*68,1625,20], [s*84,1603,36], [s*78,1569,39], [s*76,1549,34]);
    } else {
      lock(3, [s*70,1776,4], [s*89,1747,8], [s*85,1712,4], [s*91,1694,-9]);
      lock(2, [s*76,1735,-64], [s*91,1704,-68], [s*76,1668,-78], [s*81,1643,-62]);
    }
  }
}

// Sculpted chignon / coiled bun with framing temple locks and optional split anime bangs.
function chignon(lock, { cx, by, bz, rx, ry, rz, eyeY, eyeZ, tempX, crownY, tilt = 1.0, bangs = false }) {
  for (let i = 0; i < 18; i++) {
    const h = (i % 9 - 4) / 4.5, angle = tilt + .14 * Math.sin(i * 2.3);
    const points = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6, a = t * 5.2 - 1.1;
      const span = Math.sqrt(Math.max(.08, 1 - h * h)) * (.86 + .08 * Math.sin(i * 3.1 + t * 4));
      const v = h * .92 + .1 * Math.sin(6 * t + i * .2);
      const u = span * Math.cos(a);
      points.push([
        cx + rx * (u * Math.cos(angle) - v * Math.sin(angle)),
        by + ry * (u * Math.sin(angle) + v * Math.cos(angle)),
        bz - rz * span * Math.sin(a),
      ]);
    }
    lock(1.25 + (i % 4) * .42, ...points);
  }
  const midZ = (eyeZ + bz) * .38;
  for (const s of [-1, 1]) {
    // Swept crown-to-bun contour ribbons
    lock(2.6, [cx + s * 24, crownY - 6, midZ + 38], [cx + s * (tempX * .72), crownY - 14, midZ - 12],
      [cx + s * (rx * .82), by + 18, bz + 26], [cx + s * (rx * .55), by + 4, bz + 4]);
    // Framing temple tendrils curving down past the cheekbone
    lock(2.2, [cx + s * (tempX * .78), eyeY + 52, eyeZ - 26], [cx + s * (tempX * .96), eyeY + 14, eyeZ - 6],
      [cx + s * (tempX * .88), eyeY - 30, eyeZ - 12], [cx + s * (tempX * .94), eyeY - 66 + s * 6, eyeZ - 28]);
    lock(1.4, [cx + s * (tempX * .86), eyeY + 42, eyeZ - 42], [cx + s * (tempX * 1.02), eyeY + 6, eyeZ - 32],
      [cx + s * (tempX * .92), eyeY - 34, eyeZ - 44], [cx + s * (tempX * .84), eyeY - 56, eyeZ - 52]);
    // Loose nape wisps below the bun
    lock(1.8, [cx + s * (rx * .45), by - 6, bz + 8], [cx + s * (rx * .92), by - 24, bz - 10],
      [cx + s * (rx * .75), by - 52, bz - 4], [cx + s * (rx * .95), by - 70, bz - 8]);
  }
  if (bangs) {
    const fy = eyeY + 56, fz = eyeZ + 4;
    lock(2.6, [cx + 12, crownY - 14, fz - 22], [cx - 14, fy + 16, fz + 10], [cx - 42, fy - 14, fz + 16], [cx - 60, eyeY - 12, fz + 2]);
    lock(2.2, [cx + 6, crownY - 18, fz - 16], [cx + 26, fy + 14, fz + 8], [cx + 50, fy - 12, fz + 12], [cx + 64, eyeY - 10, fz - 4]);
    lock(1.45, [cx + 4, fy + 26, fz - 6], [cx - 4, fy + 8, fz + 16], [cx - 14, eyeY + 18, fz + 15], [cx - 18, eyeY - 2, fz + 6]);
  }
}

// High samurai / elder topknot with optional windswept plume and swept brow bangs.
function topknot(lock, { cx, ky, kz, foreY, foreZ, tempX, eyeY, plume = true }) {
  // Coiled base knot
  for (let i = 0; i < 10; i++) {
    const a0 = i * Math.PI / 5, a1 = a0 + 1.45, r = 24 + (i % 3) * 4;
    lock(1.7 + (i % 3) * .35,
      [cx + r * Math.cos(a0), ky - 14, kz + r * Math.sin(a0)],
      [cx + (r + 5) * Math.cos(a0 + .5), ky + 4, kz + (r + 5) * Math.sin(a0 + .5)],
      [cx + r * Math.cos(a0 + 1.0), ky + 16, kz + r * Math.sin(a0 + 1.0)],
      [cx + (r - 6) * Math.cos(a1), ky + 6, kz + (r - 6) * Math.sin(a1)]);
  }
  // Plume locks arching back from the knot
  const plumeCount = plume ? 6 : 4;
  for (let i = 0; i < plumeCount; i++) {
    const sx = (i - (plumeCount - 1) / 2) * 11, drop = plume ? 74 + (i % 3) * 18 : 34 + (i % 2) * 12;
    const reach = plume ? 56 + (i % 2) * 16 : 26;
    lock(3.2 - (i % 3) * .55,
      [cx + sx * .35, ky + 6, kz + 2],
      [cx + sx * .75, ky + 22 - i * 2, kz - reach * .45],
      [cx + sx * 1.15, ky - drop * .42, kz - reach * .88],
      [cx + sx * 1.35, ky - drop, kz - reach]);
  }
  // Swept forelocks & temple wings
  lock(2.9, [cx + 14, foreY + 34, foreZ - 34], [cx - 12, foreY + 26, foreZ + 4], [cx - 42, foreY - 4, foreZ + 12], [cx - 60, eyeY + 2, foreZ - 4]);
  lock(2.4, [cx + 18, foreY + 30, foreZ - 30], [cx + 42, foreY + 16, foreZ - 2], [cx + 62, foreY - 12, foreZ - 6], [cx + 72, eyeY - 4, foreZ - 24]);
  for (const s of [-1, 1]) {
    lock(2.4, [cx + s * (tempX * .72), foreY + 12, foreZ - 48], [cx + s * (tempX * .96), eyeY + 24, foreZ - 40],
      [cx + s * (tempX * .92), eyeY - 16, foreZ - 54], [cx + s * (tempX * .82), eyeY - 44, foreZ - 70]);
    lock(1.45, [cx + s * (tempX * .55), foreY + 28, foreZ - 72], [cx + s * (tempX * .84), foreY - 6, foreZ - 92],
      [cx + s * (tempX * .72), eyeY - 26, kz - 16], [cx + s * (tempX * .6), eyeY - 48, kz - 22]);
  }
}

// High arching anime ponytail (Court Ninja) + sharp cheek-framing bangs.
function ponytail(lock, { cx, ky, kz, foreY, foreZ, tempX, eyeY }) {
  // Tail root collar
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    lock(1.8, [cx + 18 * Math.cos(a), ky - 10, kz + 18 * Math.sin(a)],
      [cx + 22 * Math.cos(a + .6), ky + 4, kz + 22 * Math.sin(a + .6)],
      [cx + 16 * Math.cos(a + 1.2), ky + 12, kz + 16 * Math.sin(a + 1.2)]);
  }
  // Flowing high ponytail locks sweeping gracefully down behind the head (within < 0.30m of skull)
  for (let i = 0; i < 10; i++) {
    const spread = (i - 4.5) * 9, flare = (i % 3 - 1) * 14, len = 148 + (i % 4) * 20;
    lock(3.3 - (i % 3) * .55,
      [cx + spread * .25, ky + 6, kz],
      [cx + spread * .8, ky + 24 - Math.abs(spread) * .2, kz - 38],
      [cx + spread * 1.35, ky - len * .42, kz - 74 - flare * .35],
      [cx + spread * 1.65, ky - len, kz - 84 - flare * .5]);
  }
  // Razor-sharp bangs & side framing locks
  lock(3.0, [cx + 16, foreY + 46, foreZ - 36], [cx - 14, foreY + 28, foreZ + 4], [cx - 46, foreY - 12, foreZ + 12], [cx - 64, eyeY - 28, foreZ - 6]);
  lock(2.5, [cx + 8, foreY + 44, foreZ - 28], [cx - 4, foreY + 18, foreZ + 12], [cx - 18, eyeY + 12, foreZ + 14], [cx - 24, eyeY - 16, foreZ + 2]);
  lock(2.6, [cx + 18, foreY + 42, foreZ - 36], [cx + 44, foreY + 20, foreZ - 4], [cx + 68, foreY - 16, foreZ - 8], [cx + 76, eyeY - 34, foreZ - 26]);
  for (const s of [-1, 1]) {
    lock(2.3, [cx + s * (tempX * .76), foreY + 16, foreZ - 46], [cx + s * (tempX * 1.02), eyeY + 8, foreZ - 26],
      [cx + s * (tempX * .94), eyeY - 36, foreZ - 22], [cx + s * (tempX * .88), eyeY - 72, foreZ - 34]);
    lock(1.4, [cx + s * (tempX * .88), foreY + 2, foreZ - 68], [cx + s * (tempX * 1.04), eyeY - 14, foreZ - 58],
      [cx + s * (tempX * .92), eyeY - 52, foreZ - 64], [cx + s * (tempX * .82), eyeY - 76, foreZ - 74]);
  }
}

// Swept spiky anime crop (Fault Ninja / Theatre Ninja messy shag).
function spikyCrop(lock, { cx, crownY, foreY, foreZ, tempX, backZ, flip = 1 }) {
  const s0 = flip;
  // Asymmetric parted forelocks
  lock(3.8, [cx + s0 * 24, crownY - 32, foreZ - 58], [cx - s0 * 10, foreY + 28, foreZ - 14], [cx - s0 * 40, foreY - 2, foreZ + 10], [cx - s0 * 60, foreY - 46, foreZ + 2]);
  lock(3.0, [cx + s0 * 14, crownY - 38, foreZ - 40], [cx - s0 * 8, foreY + 14, foreZ + 2], [cx - s0 * 20, foreY - 22, foreZ + 14], [cx - s0 * 32, foreY - 54, foreZ]);
  lock(2.8, [cx + s0 * 18, crownY - 40, foreZ - 36], [cx + s0 * 12, foreY + 4, foreZ + 4], [cx + s0 * 2, foreY - 26, foreZ + 8], [cx - s0 * 4, foreY - 52, foreZ - 4]);
  lock(3.0, [cx + s0 * 24, crownY - 36, foreZ - 52], [cx + s0 * 52, foreY + 16, foreZ - 18], [cx + s0 * 74, foreY - 12, foreZ - 14], [cx + s0 * 84, foreY - 52, foreZ - 20]);
  lock(3.4, [cx + s0 * 34, crownY - 48, foreZ - 44], [cx + s0 * 56, foreY - 8, foreZ - 8], [cx + s0 * 66, foreY - 36, foreZ - 18], [cx + s0 * 76, foreY - 62, foreZ - 32]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = cx + s * (tempX - 2.2 * i), y = crownY - 46 - i * 14 + s * 4, z = foreZ - 56 - i * 24;
      lock(3.6 + (i % 3) * .8, [x - s * 18, y - 16, z + 6], [x + s * 6, y + 6, z - 14],
        [x + s * 14, y - 4, z - 28], [x + s * (i % 2 ? 24 : 16), y - 22 + i * 3, z - 38]);
    }
    for (let i = 0; i < 4; i++) {
      const x = cx + s * (12 + 14 * i), y = crownY - 4 - i * 9;
      lock(4.8, [x, y - 26, foreZ - 82], [x + s * 10, y + 6, (foreZ + backZ) * .5 - 12],
        [x + s * 14, y - 6, backZ + 22], [x + s * 22, y - 14 + (i % 2) * 8, backZ - 12 - i * 4]);
    }
  }
}

// Long swept-back elder mane (Rime Archivist).
function sweptMane(lock, { cx, crownY, foreZ, tempX, eyeY, backZ }) {
  for (let i = 0; i < 8; i++) {
    const f = (i - 3.5) / 3.5, x = cx + f * (tempX * .72), arch = (1 - f * f) * 18;
    lock(3.6 - (i % 3) * .5,
      [x * .8, crownY - 44 + arch, foreZ - 24],
      [x, crownY + 4 + arch * .6, (foreZ + backZ) * .5 + 10],
      [x * 1.08, crownY - 22, backZ - 8],
      [x * 1.15, eyeY - 42 - (i % 3) * 18, backZ - 26 - (i % 2) * 14]);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const y = eyeY + 64 - i * 20, z = foreZ - 48 - i * 26;
      lock(2.8 - i * .35,
        [cx + s * (tempX * .74), y + 12, z + 14],
        [cx + s * (tempX * 1.02), y, z - 12],
        [cx + s * (tempX * 1.08), y - 34, z - 34],
        [cx + s * (tempX * .96), y - 66 - i * 6, backZ - 24]);
    }
    // Swept temple wing tips framing the elder brow
    lock(2.2, [cx + s * 28, crownY - 38, foreZ - 12], [cx + s * 64, eyeY + 56, foreZ - 2],
      [cx + s * (tempX * .96), eyeY + 26, foreZ - 28], [cx + s * (tempX * 1.06), eyeY - 8, foreZ - 54]);
    lock(1.4, [cx + s * 20, crownY - 44, foreZ - 6], [cx + s * 52, eyeY + 46, foreZ + 4],
      [cx + s * (tempX * .88), eyeY + 14, foreZ - 18], [cx + s * (tempX * .96), eyeY - 18, foreZ - 40]);
  }
}

// Sleek asymmetric anime bob with sculpted side-swept fringe (Theatre Sorcerer).
function asymmetricBob(lock, { cx, crownY, foreY, foreZ, tempX, eyeY, backZ }) {
  // Side-swept asymmetric fringe hugging the sculpted brow & left temple (no detached eye wires)
  lock(5.2, [cx + 22, crownY - 12, foreZ - 42], [cx - 6, foreY + 14, foreZ - 8], [cx - 40, eyeY + 18, foreZ - 2], [cx - 66, eyeY - 18, foreZ - 22]);
  lock(4.4, [cx + 18, crownY - 16, foreZ - 36], [cx - 18, foreY + 8, foreZ - 4], [cx - 52, eyeY + 6, foreZ - 8], [cx - 72, eyeY - 28, foreZ - 28]);
  lock(3.8, [cx + 12, crownY - 18, foreZ - 32], [cx - 4, foreY + 10, foreZ - 4], [cx - 26, eyeY + 20, foreZ - 2], [cx - 46, eyeY + 2, foreZ - 14]);
  // Sleek tucked side sweep on viewer's right
  lock(4.2, [cx + 24, crownY - 12, foreZ - 40], [cx + 54, foreY + 8, foreZ - 16], [cx + 76, eyeY + 4, foreZ - 26], [cx + 72, eyeY - 34, foreZ - 40]);
  lock(3.4, [cx + 28, crownY - 18, foreZ - 34], [cx + 62, foreY - 2, foreZ - 22], [cx + 80, eyeY - 10, foreZ - 34], [cx + 74, eyeY - 46, foreZ - 48]);
  // Tapered bob curtain hugging the temples and nape contour
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const a = .18 + i * .34, x = cx + s * (tempX * (.92 - i * .05)), z = foreZ - 42 - i * 28;
      const drop = (s < 0 ? 74 : 64) - i * 6;
      lock(4.2 - (i % 3) * .5,
        [cx + s * (tempX * (.56 - i * .04)), crownY - 10 - i * 5, z + 6],
        [x + s * 6, eyeY + 20 - i * 4, z - 8],
        [x + s * 2, eyeY - drop * .48, z - 16],
        [x - s * 14, eyeY - drop, z - 12 - a * 5]);
    }
  }
  // Crown-to-back curtain locks
  for (let i = 0; i < 6; i++) {
    const f = (i - 2.5) / 2.5, x = cx + f * (tempX * .64);
    lock(3.8 - (i % 2) * .7,
      [x * .65, crownY - 4, (foreZ + backZ) * .5],
      [x, crownY - 16, backZ + 12],
      [x * 1.04, eyeY - 10, backZ - 10],
      [x * .88, eyeY - 68 + Math.abs(f) * 14, backZ - 4]);
  }
}

const styles = {
  'oath-01-ninja':    [kiln, '#282321'],
  'oath-01-sorcerer': [lock => chignon(lock, { cx: 1, by: 1458, bz: -140, rx: 40, ry: 34, rz: 34, eyeY: 1398, eyeZ: 77, tempX: 96, crownY: 1515, tilt: .7 }), '#403b36'],
  'oath-02-sorcerer': [lock => sweptMane(lock, { cx: 2, crownY: 2046, foreZ: 138, tempX: 84, eyeY: 1927, backZ: -78 }), '#d4d0c8'],
  'oath-03-ninja':    [lock => topknot(lock, { cx: -6, ky: 1980, kz: -96, foreY: 1898, foreZ: 90, tempX: 82, eyeY: 1840, plume: true }), '#242128'],
  'oath-03-sorcerer': [lock => chignon(lock, { cx: 1, by: 1658, bz: -162, rx: 38, ry: 36, rz: 36, eyeY: 1542, eyeZ: 53, tempX: 82, crownY: 1705, tilt: 1.25 }), '#231d1b'],
  'oath-05-ninja':    [lock => spikyCrop(lock, { cx: 5, crownY: 1858, foreY: 1786, foreZ: 118, tempX: 82, backZ: -95, flip: 1 }), '#262220'],
  'oath-05-sorcerer': [lock => chignon(lock, { cx: 0, by: 1605, bz: -168, rx: 42, ry: 35, rz: 34, eyeY: 1581, eyeZ: 94, tempX: 90, crownY: 1696, tilt: .65 }), '#241f1d'],
  'oath-06-sorcerer': [lock => topknot(lock, { cx: 5, ky: 1882, kz: -18, foreY: 1814, foreZ: 120, tempX: 76, eyeY: 1759, plume: false }), '#8c8a87'],
  'oath-07-sorcerer': [lock => chignon(lock, { cx: -14, by: 1425, bz: 62, rx: 38, ry: 32, rz: 32, eyeY: 1348, eyeZ: 285, tempX: 86, crownY: 1495, tilt: .9 }), '#b5b2ac'],
  'oath-08-sorcerer': [lock => knot(lock, true), '#686364'],
  'oath-09-sorcerer': [lock => knot(lock, false), '#a29c95'],
  'oath-10-sorcerer': [lock => chignon(lock, { cx: -1, by: 1545, bz: -152, rx: 40, ry: 36, rz: 34, eyeY: 1472, eyeZ: 83, tempX: 90, crownY: 1588, tilt: 1.15 }), '#222028'],
  'oath-11-ninja':    [lock => ponytail(lock, { cx: -4, ky: 1712, kz: -96, foreY: 1638, foreZ: 118, tempX: 84, eyeY: 1582 }), '#1e1c24'],
  'oath-12-sorcerer': [lock => chignon(lock, { cx: 2, by: 1672, bz: -158, rx: 42, ry: 36, rz: 35, eyeY: 1629, eyeZ: 75, tempX: 94, crownY: 1756, tilt: 1.35 }), '#261c1d'],
  'oath-13-ninja':    [lock => spikyCrop(lock, { cx: 4, crownY: 1798, foreY: 1726, foreZ: 118, tempX: 100, backZ: -115, flip: -1 }), '#24212d'],
  'oath-13-sorcerer': [lock => asymmetricBob(lock, { cx: 2, crownY: 1772, foreY: 1712, foreZ: 104, tempX: 86, eyeY: 1653, backZ: -118 }), '#292433'],
  'oath-14-sorcerer': [lock => chignon(lock, { cx: -4, by: 1665, bz: -116, rx: 36, ry: 32, rz: 32, eyeY: 1573, eyeZ: 88, tempX: 92, crownY: 1690, tilt: 1.05, bangs: true }), '#262120'],
};

export const HAIR_ROSTER = Object.freeze(Object.keys(styles));

function sculpt([build, shade], compact) {
  const positions = [], colors = [], uvs = [], strands = [], indices = [], base = new Color(shade);
  const steps = compact ? 7 : 14, sides = compact ? 4 : 6;
  let number = 0;
  build((width, ...points) => {
    const i = number++;
    if (compact && width < 1.6) return;
    const path = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
    const { tangents, normals, binormals } = path.computeFrenetFrames(steps, false);
    const tone = .72 + .31 * Math.sin(i * 2.4);
    const seed = (i * .37) % 1;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, center = path.getPointAt(t);
      const r = width * ((1 - t) * .016 + Math.sin(Math.PI * t) ** .72 * (1.16 - .82 * t) * Math.pow(Math.max(0, 1 - t), .32));
      const rootShade = .78 + .26 * Math.min(1, t * 2.4);
      const tan = tangents[j];
      const start = positions.length / 3;
      for (let k = 0; k < sides; k++) {
        const theta = k * 2 * Math.PI / sides;
        const point = center.clone().addScaledVector(normals[j], r * Math.cos(theta))
          .addScaledVector(binormals[j], .58 * r * Math.sin(theta));
        point.multiplyScalar(.001).toArray(positions, positions.length);
        base.clone().multiplyScalar(tone * rootShade * (k % 2 ? .84 : 1.12)).toArray(colors, colors.length);
        uvs.push(seed + k / sides, t);
        strands.push(tan.x, tan.y, tan.z, t);
        const a = start + k, b = start + (k + 1) % sides;
        if (j) indices.push(a - sides, b - sides, a, a, b - sides, b);
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aStrand', new Float32BufferAttribute(strands, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const HAIR_VERT_PARS = /* glsl */`
attribute vec4 aStrand;
uniform float uHairTime;
uniform vec3 uHairWind;
uniform float uMotion;
varying vec3 vHairTan;
varying vec2 vHairProg;
`;

const HAIR_VERT_SWAY = /* glsl */`
#include <begin_vertex>
vHairTan = normalize(normalMatrix * aStrand.xyz);
vHairProg = vec2(aStrand.w, uv.x);
{
  float tip = aStrand.w * aStrand.w;
  if (uMotion > .5 && tip > .001) {
    float phase = uv.x * 6.2831853 + position.x * 17. + position.z * 13.;
    float wave = sin(uHairTime * 2.6 + phase) * .65 + sin(uHairTime * 4.3 + phase * 1.7) * .35;
    vec3 gust = vec3(
      uHairWind.x * .0045 + wave * .0055,
      -abs(wave) * .0018,
      uHairWind.z * .0045 + cos(uHairTime * 2.1 + phase * 1.3) * .0045
    );
    float mag = length(gust);
    if (mag > .0105) gust *= .0105 / mag;
    transformed += gust * tip * uMotion;
  }
}
`;

const HAIR_FRAG_PARS = /* glsl */`
varying vec3 vHairTan;
varying vec2 vHairProg;
`;

// Dual-lobe pigment-tinted Kajiya-Kay anisotropic specular (anime angel-ring sheen),
// translucent backlit rim, and a smooth luminance shoulder (lum > 1.2 -> cap < 1.8).
const HAIR_FRAG_SHEEN = /* glsl */`
{
  vec3 T = normalize(vHairTan - normal * dot(vHairTan, normal));
  vec3 V = normalize(vViewPosition);
  vec3 L = normalize(vec3(-.42, .68, .58));
  vec3 lCol = vec3(.9, .86, .8);
  #if NUM_DIR_LIGHTS > 0
    L = directionalLights[0].direction;
    lCol = min(directionalLights[0].color, vec3(2.2));
  #endif
  float strandVar = sin(vHairProg.y * 37.7 + vHairProg.x * 6.2831853) * .5 + .5;
  float shift = (strandVar - .5) * .22;
  vec3 H = normalize(L + V);
  vec3 T1 = normalize(T + normal * (-.14 + shift));
  vec3 T2 = normalize(T + normal * (.22 + shift));
  float th1 = dot(T1, H), th2 = dot(T2, H);
  float sin1 = sqrt(max(0., 1. - th1 * th1));
  float sin2 = sqrt(max(0., 1. - th2 * th2));
  float spec1 = pow(sin1, 96.) * (.42 + .58 * strandVar);
  float spec2 = pow(sin2, 24.) * (.55 + .45 * strandVar);
  float wrap = smoothstep(-.25, .65, dot(normal, L));
  float bandMask = smoothstep(.04, .22, vHairProg.x) * (1. - smoothstep(.86, 1., vHairProg.x) * .35);
  vec3 pigmentTint = max(diffuseColor.rgb, vec3(.08)) * 1.45 + vec3(.08);
  vec3 kk = lCol * (vec3(.96, .95, .93) * spec1 * .34 + pigmentTint * spec2 * .52) * wrap * bandMask;
  // Translucent backlit rim scatter along sculpted hair tips.
  float fres = pow(1. - clamp(dot(normal, V), 0., 1.), 3.2);
  float backScatter = pow(clamp(dot(V, -L), 0., 1.), 2.5) * .65 + .35;
  vec3 transRim = (cmRimColor * .65 + lCol * .35) * pigmentTint * fres * backScatter * (.28 + .42 * vHairProg.x);
  reflectedLight.directSpecular += kk + transRim;
  // Soft luminance shoulder: compress outgoing hair radiance smoothly above 1.2 -> strictly < 1.8.
  vec3 hairTotal = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse
                 + reflectedLight.directSpecular + reflectedLight.indirectSpecular;
  float hairLum = dot(hairTotal, vec3(.2126, .7152, .0722));
  if (hairLum > 1.2) {
    float excess = hairLum - 1.2;
    float target = 1.2 + (excess * .58) / (excess + .58);
    float scale = target / hairLum;
    reflectedLight.directDiffuse *= scale;
    reflectedLight.indirectDiffuse *= scale;
    reflectedLight.directSpecular *= scale;
    reflectedLight.indirectSpecular *= scale;
  }
}
`;

function hairLocksMaterial(uniforms) {
  const material = withRim(new MeshStandardMaterial({ name: 'hair-locks', vertexColors: true, roughness: .50, metalness: 0 }));
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    prev.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${HAIR_VERT_PARS}`)
      .replace('#include <begin_vertex>', HAIR_VERT_SWAY);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HAIR_FRAG_PARS}`)
      .replace('#include <opaque_fragment>', `${HAIR_FRAG_SHEEN}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `${prevKey()}|hair-kk2`;
  material.needsUpdate = true;
  return material;
}

export function fitSilhouetteHair(body, compact) {
  const rig = body.meshes.find(m => m.isSkinnedMesh && Object.hasOwn(styles, m.material?.name));
  const skull = body.sockets?.head;
  const i = rig?.skeleton?.bones.indexOf(skull);
  if (!skull || !(i >= 0) || body.silhouetteHair) return;
  const geometry = sculpt(styles[rig.material.name], compact);
  // Bind inverse, never the inverse of the currently animated pose. This
  // also works when the live inspection stage has already advanced a clip.
  const headFromBind = rig.skeleton.boneInverses[i].clone().multiply(rig.bindMatrix);
  geometry.applyMatrix4(headFromBind);
  // Rotate stored strand tangents into head-local space to match positions & normals.
  const tanRot = new Matrix3().getNormalMatrix(headFromBind);
  const aStrand = geometry.attributes.aStrand;
  const tv = new Vector3();
  for (let k = 0; k < aStrand.count; k++) {
    tv.set(aStrand.getX(k), aStrand.getY(k), aStrand.getZ(k)).applyMatrix3(tanRot).normalize();
    aStrand.setXYZ(k, tv.x, tv.y, tv.z);
  }
  aStrand.needsUpdate = true;
  const uniforms = {
    uHairTime: { value: 0 },
    uHairWind: { value: new Vector3() },
    uMotion: { value: 1 },
  };
  const material = hairLocksMaterial(uniforms);
  material.addEventListener('dispose', () => geometry.dispose());
  const hair = new Mesh(geometry, material);
  hair.name = rig.material.name + '-locks';
  hair.receiveShadow = true;
  hair.userData.noShadow = true;
  // A replacement helmet can be bound before the old one is retired.
  // Each handle releases only its own claim on the silhouette.
  let covers = 0, visible;
  body.coverHair = () => {
    if (!covers++) visible = hair.visible;
    hair.visible = false;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      if (!--covers) hair.visible = visible;
    };
  };
  body.updateHair = (dt, wind, reducedMotion) => {
    if (reducedMotion) {
      uniforms.uMotion.value = 0;
      uniforms.uHairWind.value.set(0, 0, 0);
      return;
    }
    uniforms.uMotion.value = 1;
    if (Number.isFinite(dt) && dt > 0) uniforms.uHairTime.value += Math.min(.05, dt);
    const gust = Number.isFinite(wind?.gust) && !Number.isFinite(wind?.z) ? wind.gust : 0;
    const wx = Number.isFinite(wind?.x) ? Math.max(-1, Math.min(1, wind.x * .12)) : Math.max(-1, Math.min(1, gust));
    const wz = Number.isFinite(wind?.z) ? Math.max(-1, Math.min(1, wind.z * .12)) : 0;
    uniforms.uHairWind.value.set(wx, 0, wz);
  };
  skull.add(hair);
  body.meshes.push(hair);
  body.silhouetteHair = hair;
}
