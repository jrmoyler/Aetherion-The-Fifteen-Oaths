import {
  Color, CylinderGeometry, PlaneGeometry, Shape, ShapeGeometry, TorusGeometry, Vector2,
} from 'three';
import { emblemPolys } from './architecture/emblems.js';
import { OATH_BY_ID } from '../../../shared/oaths.js';

const brass = 0xd7a35b, copper = 0x91572f, iron = 0x302c31, parchment = 0xefdbac;
const half = Math.PI / 2;

// A portable archive stands on the plaza. Its two wings leave the approach, the
// conversation marker and the view through to the shrine open down the middle.
export function buildWitnessWing(oathId, side, { add, plank, finish }) {
  const palette = OATH_BY_ID[oathId].palette;
  const dye = new Color(palette.primary).lerp(new Color(palette.secondary), .38)
    .lerp(new Color(0x15182b), .48);
  const silk = new Color(palette.glow).lerp(new Color(brass), .4);
  const pole = (r, base, height, y, color, x = 0, z = 0, facets = 10) =>
    add(new CylinderGeometry(r, base, height, facets), color, [x, y, z]);
  const cord = (x, y, len, z) => pole(.014, .014, len, y - len / 2, brass, x, z, 5);
  // Hammered brass foot, tapering cedar mast and fluted ferrules.
  pole(.43, .5, .46, .06, iron);
  pole(.25, .39, .56, .57, copper);
  pole(.066, .135, 4.22, 2.78, iron);
  for (const [y, r] of [[.28,.45],[.35,.39],[.84,.29],[1,.17],[3.64,.12],[4,.15],[4.62,.12]]) {
    pole(r * .88, r, .085, y, brass);
  }
  pole(.018, .13, .62, 5.02, brass);
  const arm = (x, y, length, slope, radius, color) =>
    add(new CylinderGeometry(radius * .6, radius, length, 7), color, [x * side, y, 0], [0, 0, side * (slope - half)]);
  arm(.57, 4, 3.46, .13, .077, brass);
  arm(.78, 3.66, 1.86, .52, .068, copper);
  // Double cloth pennants with split hems, narrow selvedges and a woven sunburst.
  for (const [offset, w, drop] of [[.9, 1.2, 2.97], [1.86, .53, 2.15]]) {
    const cloth = new PlaneGeometry(w, drop, 14, 18);
    const p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), u = x / w, v = .5 - p.getY(i) / drop;
      const fold = Math.sin(17 * u + 2.6 * v);
      const notch = Math.max(0, 1 - 2 * Math.abs(u)) * .42 * v ** 6;
      p.setXYZ(i, x + side * .18 * v ** 2, .13 * side * x - drop * v + notch,
        .055 + v * (.1 * fold + .19 * Math.sin(3.9 * v)));
    }
    cloth.computeVertexNormals();
    const baked = add(cloth, dye, [side * offset, 4 + offset * .13, 0]);
    const ink = baked.attributes.color;
    // Original UVs are discarded when baking the merged mesh. Read the indexed
    // grid to apply the same design to both triangles of each folded panel.
    const uv = cloth.attributes.uv;
    for (let i = 0; i < ink.count; i++) {
      const k = cloth.index.getX(i);
      const u = Math.abs(uv.getX(k) - .5), v = 1 - uv.getY(k);
      const ray = Math.abs(u + Math.abs(v - .42) * 1.8 - .32);
      if (u > .41 || v > .92 || v < .05 || ray < .055 || (u < .04 && v < .72))
        ink.setXYZ(i, silk.r, silk.g, silk.b);
    }
  }
  // The inset is the same seal as the city architecture, in actual geometry.
  const cx = -.59 * side;
  for (const x of [-.21, .21]) cord(cx + x, 3.88, .55, .04);
  add(new CylinderGeometry(.49, .49, .08, 28), iron, [cx, 2.94, .04], [half, 0, 0]);
  add(new TorusGeometry(.48, .038, 5, 28), brass, [cx, 2.94, .04]);
  const glyphs = emblemPolys(oathId, .65).map(poly =>
    new Shape(poly.map(([x, y]) => new Vector2(-x * .36, y * .36))));
  for (const z of [-.009, .089]) add(new ShapeGeometry(glyphs), silk, [cx, 2.94, z]);
  for (let i = -2; i <= 2; i++) {
    const x = cx + i * .14, length = .64 - Math.abs(i) * .15;
    cord(x, 2.62, length, .04);
    pole(.025, .067, .17, 2.58 - length, brass, x, .04, 6);
  }

  if (side === -1) {
    // A stack of sealed registers and scrolls on the field desk.
    const x = -1.18;
    for (const dx of [-.72, .72]) for (const z of [-.32, .32])
      plank([.1, 1.14, .1], [x + dx, .39, z], undefined, iron);
    plank([1.81, .095, .86], [x, .94, 0], undefined, copper);
    plank([1.74, .07, .79], [x, .86, 0], undefined, brass);
    for (let i = 0; i < 4; i++) {
      const y = 1.035 + i * .127;
      plank([.59, .104, .48], [x - .38, y, 0], [0, i * .12, 0], parchment);
      plank([.62, .024, .5], [x - .38, y + .061, 0], [0, i * .12, 0], dye);
    }
    for (let i = 0; i < 4; i++) {
      const point = [x + .21 + .15 * i, 1.064, 0];
      add(new CylinderGeometry(.073, .073, .61, 9), parchment, point, [half, 0, 0]);
      add(new CylinderGeometry(.078, .078, .07, 9), copper, point, [half, 0, 0]);
    }
  } else {
    // The blankets on the rail are called out in the second witness's relief dialogue.
    plank([2.5, .08, .08], [1.18, 1.13, 0], undefined, brass);
    pole(.045, .057, 1.4, .49, iron, 2.34);
    for (let i = 0; i < 5; i++) {
      const x = .46 + i * .414, h = .61 + .11 * (i % 3);
      const tint = [dye, 0x933e38, parchment, 0x31596a, silk][i];
      const drape = new PlaneGeometry(.389, 1, 5, 14);
      const p = drape.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const u = p.getX(k), v = p.getY(k) * 2;
        p.setXYZ(k, u, -.01 * Math.cos(u * 20) - h * v * v, (.11 + .024 * Math.cos(u * 34)) * Math.tanh(v * 6));
      }
      drape.computeVertexNormals();
      add(drape, tint, [x, 1.18, 0]);
    }
  }
  return finish();
}
