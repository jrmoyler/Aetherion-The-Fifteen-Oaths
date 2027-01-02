// The waymark of a place the animals use: a post with a roofed board and a cord of river stones. Where the ground is worn
// the cord is down and the tools of the work lie ready; where it is well the cord is tied up and seed heads hang from it.
import * as THREE from 'three';
import { OATHS, OATH_BY_ID } from '../../../../shared/oaths.js';
import { broadleafPlant, fernPlant } from '../biome-flora.generated.js';
import { Kit } from './kit.js';

export function careModel(oath, stage, detail = 1) {
  const o = OATH_BY_ID[oath] ?? OATHS[6], worn = stage === 'worn', k = new Kit(907 + o.index, detail), iron = '#6f6a62';
  k.log({ r: .085, r2: .07, len: 1.72, at: [0, -.22, 0], rot: [0, .3, worn ? .07 : .015], color: '#7d6248', knots: 1 });
  // the board and its little roof
  k.block('wood', [.62, .4, .045], { at: [0, .92, .085], rot: [-.1, 0, worn ? .05 : 0], color: '#b08c60', knock: .01 });
  for (const s of [-1, 1]) k.block('wood', [.44, .03, .3], { at: [s * .19, 1.42, .05], rot: [0, 0, s * -.5], color: '#86684a', knock: .01 });
  for (let i = 0; i < 3; i++) k.strut('metal', [-.2 + i * .2, 1.0, .125], [-.14 + i * .2, 1.2 - (i % 2) * .07, .12], .012, { color: o.accent });
  for (const s of [-1, 1]) { // two low stakes carry the cord
    k.log({ r: .05, r2: .04, len: .86, at: [s * 1.05, -.18, .12], rot: [0, s, worn && s > 0 ? -.55 : s * .05], color: '#84694c', knots: 0 });
    const a = [0, .78, 0], b = [s * 1.05, worn ? .12 : .6, .12], sag = worn ? .3 : .16; let was = a;
    for (let i = 1; i <= 6; i++) { const t = i / 6, p = [a[0] + (b[0] - a[0]) * t, Math.max(.03, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag), a[2] + (b[2] - a[2]) * t]; k.strut('wood', was, p, .012, { color: '#c8b48a' }); was = p; if (i === 2 || i === 4) k.add('ashlar', new THREE.IcosahedronGeometry(.052, 1), { at: [p[0], p[1] - .05, p[2]], scale: [1, .8, .7], color: '#b9b0a2' }); }
  }
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + .4; k.add('ashlar', new THREE.IcosahedronGeometry(.1 + (i % 3) * .035, 1), { at: [Math.cos(a) * .24, .02, Math.sin(a) * .22], scale: [1.1, .7, .9], rot: [0, a * 2, 0], color: '#a79d90' }); }
  if (worn) { // spade, rake and a basket of what the place needs
    k.strut('wood', [.34, 0, .42], [.1, 1.16, .14], .018, { color: '#a5835a' }); k.block('metal', [.17, .25, .016], { at: [.37, -.05, .45], rot: [-.25, 0, -.2], color: iron, knock: .005 });
    k.strut('wood', [-.42, .03, .5], [.48, .05, .78], .016, { color: '#a5835a' }); k.strut('metal', [-.5, .05, .34], [-.35, .05, .66], .014, { color: iron }); for (let i = 0; i < 6; i++) { const t = i / 5; k.strut('metal', [-.5 + t * .15, .05, .34 + t * .32], [-.53 + t * .15, -.03, .35 + t * .32], .007, { color: iron }); }
    k.turned('wood', [[.001, 0], [.15, .01], [.2, .2], [.215, .22], [.19, .22], [.14, .05], [.001, .05]], { at: [-.5, 0, -.15], color: '#b6935f', seg: 14 }); k.add('leaf', broadleafPlant(3, { leaves: 6, len: .3, dark: [.06, .16, .05], light: [.28, .42, .16] }), { at: [-.5, .1, -.15] });
  } else {
    for (const [x, z, s] of [[-.45, .2, .5], [.5, .32, .42], [.2, -.4, .5], [-.8, -.1, .36]]) k.add('leaf', fernPlant(4, { fronds: 6, len: s, leaflets: 8 }), { at: [x, -.02, z] });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.strut('wood', [s * .5, .56, .06], [s * .5 + (i - 1) * .05, .34, .07], .006, { r2: .016, color: '#d2b56a' });
  }
  return k.build();
}
