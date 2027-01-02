// One dungeon, built from its plan (shared/dungeons.js) in the realm's own dress (dress.js): five rooms with their walls, vaults,
// lamps and furniture, the doors between them, everything a hand can be laid on, and the four things a fight is fought around.
// All in the hall's own metres; the floor is y = 0. A room is one merged mesh for each material, and only the rooms next to the
// one you stand in are drawn.
import * as THREE from 'three';
import { Stage, hallMaterials, lampLight } from './stage.js';
import { DRESS, PIER, RIB, LAMP, IRON, BRASS, WOOD, PALE, INK, table, papers, lampOn, leaf, gauge, chain, crate, many } from './dress.js';
import { LOOK, PILLAR, MID, THING, rubble } from './look.js';
import { hallOf, does, fixtures, posts, puzzleOf, spot, inward, lie, floorAt, WALK, DOOR_W, WALL } from '@shared/dungeons.js';

const TAU = Math.PI * 2, DOOR_H = 3.7, FOOT = 1.35;   // FOOT: how high the tiled foot of a wall goes
const high = (r) => { const s = Math.min(r.w, r.d); return s > 31 ? 10.6 : s > 21 ? 7.4 : 4.9; };
/** The four walls of a room: where each starts, which way it runs, which way it looks, and the doorways in it. */
export function wallsOf(hall, r) {
  const out = [
    { x: r.x0, z: r.z1, ux: 1, uz: 0, nx: 0, nz: -1, len: r.w }, { x: r.x1, z: r.z0, ux: -1, uz: 0, nx: 0, nz: 1, len: r.w },
    { x: r.x1, z: r.z1, ux: 0, uz: -1, nx: -1, nz: 0, len: r.d }, { x: r.x0, z: r.z0, ux: 0, uz: 1, nx: 1, nz: 0, len: r.d },
  ];
  for (const w of out) {
    w.ry = Math.atan2(w.nx, w.nz);
    w.gaps = hall.doors.filter((d, i) => (i === r.i || i === r.i - 1) && Math.abs((d.x - w.x) * w.nx + (d.z - w.z) * w.nz) < WALL).map((d) => (d.x - w.x) * w.ux + (d.z - w.z) * w.uz);
  }
  return out;
}
const along = (w, s, off = 0) => [w.x + w.ux * s + w.nx * off, w.z + w.uz * s + w.nz * off];

// ---------------------------------------------------------------- what a hand is laid on
/** A small painted plate that says what a part is set to. It is redrawn only when its words change. */
export function plate(w, h, low, lit = false, big = false) {
  const c = document.createElement('canvas'), k = low ? 128 : 192; c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshStandardMaterial({ map, roughness: .9 }) : new THREE.MeshBasicMaterial({ map, toneMapped: true })); mesh.name = 'Plate'; let was;
  mesh.write = (lines) => {
    const said = lines.join('|'); if (said === was) return; was = said;
    const W = c.width, H = c.height; g.fillStyle = '#d8ccb0'; g.fillRect(0, 0, W, H); g.strokeStyle = '#6d5a3a'; g.lineWidth = W * .018; g.strokeRect(W * .03, W * .03, W * .94, H - W * .06);
    g.fillStyle = '#2b241b'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const wrap = (text, px) => { g.font = `600 ${px}px Georgia, serif`; const out = []; let l = ''; for (const word of text.split(' ')) { if (l && g.measureText(`${l} ${word}`).width > W * .86) { out.push(l); l = word; } else l = l ? `${l} ${word}` : word; } out.push(l); return out; };
    let px = H * (big ? .66 : .3), rows; do { rows = lines.flatMap((t) => wrap(t, px)); px *= .93; } while (rows.length * px * 1.25 > H * .84 && px > 9);
    rows.forEach((t, i) => g.fillText(t, W / 2, H / 2 + (i - (rows.length - 1) / 2) * px * 1.25, W * .9)); map.needsUpdate = true;
  };
  mesh.drop = () => { map.dispose(); mesh.material.dispose(); mesh.geometry.dispose(); };
  return mesh;
}
const cap = (t) => t[0].toUpperCase() + t.slice(1), short = (t) => t.replace(/^the /, '');
const stand = (k, h = .95, color = IRON) => { k.turned('metal', [[.34, 0], [.34, .06], [.1, .14], [.08, h - .1], [.16, h]], { color }); };
const SHAPE = { ring: [[0, 0], [.2, .02], [.24, .2], [.1, .38], [.1, .52]], square: [[0, 0], [.2, 0], [.2, .4], [.08, .42], [.08, .54]], triangle: [[0, 0], [.27, .01], [.07, .42], [.07, .54]], drop: [[0, 0], [.13, .03], [.22, .17], [.14, .32], [.05, .5], [.05, .56]], wave: [[0, 0], [.18, .03], [.1, .15], [.2, .28], [.09, .4], [.09, .54]] };
/**
 * The parts of each puzzle. still(k, key, i) is drawn once; move(k, key, i) is the piece that answers a hand, and set(node, lit, state, key, i)
 * puts it where the state says. says(rule, state, key, i) is what its plate reads.
 */
const PARTS = [
  { still(k) { k.pipe('glaze', [[-.95, .45, 0], [.95, .45, 0]], .3, { color: '#b5694a' }); for (const s of [-1, 1]) k.hoop('metal', .32, .05, { at: [s * .5, .45, 0], rot: [0, Math.PI / 2, 0], color: IRON }); k.block('ashlar', [.5, .9, .5], { color: '#8a6350' }); k.strut('metal', [0, .9, 0], [0, 1.25, 0], .06, { color: IRON }); },
    move(k) { k.gear('metal', .38, 8, .07, { color: '#a54a34' }); k.turned('metal', [[.09, 0], [.06, .1], [0, .12]], { rot: [Math.PI / 2, 0, 0], color: BRASS }); }, y: 1.28, z: .18, set: (m, v) => { m.rotation.z = v * 1.57; }, says: (r, s, k) => [`${k.toUpperCase()} · ${s.on?.[k] ? 'open' : 'shut'}`, `${short(r.names?.[r.from] ? r.ask(s, k).act.split(': ')[1] : '')}`] },
  { still(k) { k.block('trim', [.9, .8, .6], { color: '#c3d0d9' }); k.block('trim', [1.05, .1, .75], { at: [0, .8, 0], color: '#d2dde4' }); },
    move(k, key, i) { k.cut('rock', [[-.3, 0], [.3, .02], [.27 - i * .02, .62], [.05, .7 - i * .03], [-.28, .6]], .06, { color: ['#7f8c96', '#96a2a8', '#a9b4b6', '#8f9aa6'][i] }); many(4, (j) => k.block('soil', [.36 - (j % 2) * .1, .015, .01], { at: [0, .14 + j * .11, .037], color: '#3b4750' })); }, y: .92, set: (m, v) => { m.rotation.x = v ? 0 : -1.15; }, says: (r, s, k) => [r.name(s, k)[1].replace(/^The /, '').replace(/^./, (c) => c.toUpperCase()), s.put.includes(r.name(s, k)[0]) ? `set ${s.put.indexOf(r.name(s, k)[0]) + 1}` : 'not set'] },
  { still(k) { k.block('metal', [.8, 1.25, .4], { color: '#4c5563' }); k.block('metal', [.12, .5, .05], { at: [0, .68, .21], color: '#22252b' }); many(3, (i) => k.turned('ore', [[.04, 0], [.03, .05], [0, .06]], { at: [-.25, .7 + i * .19, .2], rot: [Math.PI / 2, 0, 0], color: '#b06a44' })); k.cord([0, 1.25, 0], [.2, 5, -.1], .1, { r: .03, color: '#2c2d31' }); },
    move(k, key) { const big = key === 'pull'; k.strut('metal', [0, 0, 0], [0, .1, big ? .55 : .38], .028, { color: '#a9afb6' }); k.turned('glaze', [[0, 0], [.07, .02], [.08, .08], [0, .13]], { at: [0, .1, big ? .55 : .38], color: big ? '#b03a2a' : '#d9b548' }); }, y: .93, z: .2, set: (m, v, s, k) => { m.rotation.x = k === 'pull' ? (v ? .7 : -.7) : .6 - (v - 1) * .6; }, says: (r, s, k) => (k === 'pull' ? ['Main breaker', s.ok ? 'closed' : 'open'] : [`${cap(short(r.need[k][0]))} · ${r.need[k][1]}`, `${r.lines[s.v[k]]} line, bears ${r.hold[s.v[k]]}`]) },
  { still(k) { k.block('trim', [.9, .7, .5], { color: '#8ea19c' }); k.pipe('glaze', [[.72, 0, 0], [.72, 1.9, 0]], .13, { color: '#9fb8b2' }); k.hoop('metal', .15, .03, { at: [.72, 1.9, 0], rot: [Math.PI / 2, 0, 0], color: BRASS }); k.strut('metal', [0, .7, 0], [0, 1.1, 0], .06, { color: IRON }); many(8, (i) => k.block('metal', [.07, .015, .02], { at: [.57, .2 + i * .21, .1], color: INK })); },
    move(k) { k.turned('glow', [[0, 0], [.15, 0], [.15, 1], [0, 1]], { at: [.72, 0, 0], color: '#4fc7d8' }); }, y: .08, set: (m, v) => { m.scale.y = Math.max(.02, v * .21); }, wheel: 1.12, says: (r, s, k) => [{ tide: 'Tide gate', sm: 'Sea · middle', mg: 'Middle · garden', drain: 'Drain' }[k], { tide: `sea ${s.v?.[0]}`, sm: `middle ${s.v?.[1]}`, mg: `garden ${s.v?.[2]}, needs 3`, drain: 'empties the sea' }[k]] },
  { still(k) { stand(k, .95, '#6c6459'); chain(k, 0, 2.6, 6, 0, .09); k.block('timber', [1.5, .14, .2], { at: [0, 2.5, 0], color: '#7a5c3c' }); },
    move(k, key, i) { const s = .3 + [8, 7, 6, 4, 3, 2][i] * .05; k.block('ashlar', [s, s, s], { at: [0, -s, 0], color: '#b7a48b', knock: .03 }); k.hoop('metal', .08, .025, { at: [0, .06, 0], color: IRON }); k.strut('metal', [0, .1, 0], [0, .9, 0], .018, { color: IRON }); }, y: 1.72, set: (m, v) => { m.position.x = (v - 1) * .52; m.position.y = 1.72 - Math.abs(v - 1) * .12; }, says: (r, s, k) => [`Weight ${r.w[k]}`, `${r.chains[s.v[k]]} chain`] },
  { still(k, key, i) { for (const s of [-1, 1]) { k.pole([s * .62, 0, 0], [s * .62, 2.9, 0], .05); k.block('wood', [.14, .1, .8], { at: [s * .62, 0, 0], color: WOOD }); } const y = 1.1 + [2, 3, 1, 3, 2][i] * .42; for (const s of [-1, 1]) k.cut('glow', [[0, 0], [s * .16, .09], [s * .16, -.09]], .03, { at: [s * .68, y, .06], color: '#ffd894' }); },
    move(k) { k.hoop('wood', .5, .06, { color: '#b58d57' }); k.turned('cloth', [[0, .02], [.48, 0]], { rot: [Math.PI / 2, 0, 0], color: '#ead9b4' }); many(8, (i) => k.strut('metal', [Math.cos(i * TAU / 8) * .5, Math.sin(i * TAU / 8) * .5, -.06], [Math.cos(i * TAU / 8) * .5, Math.sin(i * TAU / 8) * .5, .08], .014, { color: BRASS })); }, y: 1.1, set: (m, v) => { m.position.y = 1.1 + v * .42; }, says: (r, s, k) => [`${s.v[+k]}`, `the wall wants ${r.goal[+k]}`] },
  { still(k, key) { k.block('timber', [1, .5, .6], { color: '#6b5236' }); k.turned('soil', [[0, .5], [.42, .48]], { scale: [1.1, 1, .6], color: '#3d3122' }); if (key === 'ward') { k.sheet((u, v) => [(u - .5) * .9, .56 + .07 * Math.sin(u * 3.1), (v - .5) * .5], 1, .5, { key: 'cloth', color: '#c9bda4' }); } if (key === 'store') many(3, (i) => k.turned('cloth', [[0, 0], [.15, .04], [.16, .24], [.05, .34], [.08, .4]], { at: [(i - 1) * .3, .48, 0], color: '#b59c68' })); if (key === 'prop' || key === 'trellis') { k.pole([-.3, .5, 0], [-.1, 2.2, 0], .04); k.pole([.3, .5, 0], [.1, 2.2, 0], .04); k.pole([-.25, 1.3, 0], [.25, 1.3, 0], .03); } if (key === 'water') k.turned('glow', [[0, .52], [.4, .52]], { scale: [1, 1, .55], color: '#4aa7b0' }); if (key === 'light') k.turned('glow', [[0, .52], [.38, .52]], { scale: [1, 1, .55], color: '#efffc0' }); },
    move(k) { k.pipe('leaf', [[0, .4, 0], [.1, .9, .05], [-.06, 1.4, 0], [.05, 1.9, .03]], .035, { color: '#6f9f4a' }); many(9, (i) => leaf(k, (i % 2 ? .1 : -.1) + Math.sin(i) * .05, .7 + i * .13, .02, .26, i % 3 ? '#86b85a' : '#a4c96e')); }, y: 0, set: (m, v) => { m.scale.setScalar(v ? 1 : .001); }, says: (r, s, k) => [cap(short(r.name[k])), s.p[s.p.length - 1] === k ? 'the shoot is here' : s.p.includes(k) ? 'passed' : k === 'ward' || k === 'store' ? 'in use' : ''] },
  { still(k) { k.block('trim', [.8, .9, .6], { color: '#b9c4b2' }); k.block('metal', [.9, .06, .7], { at: [0, .9, 0], color: '#8f9a8c' }); }, shapes: true,
    move() {}, y: .97, set() {}, says: (r, s, k) => [cap(s.v[+k]), `place ${+k + 1}`] },
  { still(k, key) { const big = key === 'seal'; k.turned('trim', [[.36, 0], [.36, .1], [.16, .2], [.14, .85], [.3, 1]], { color: '#e6dabb' }); k.block('wood', [big ? 1.1 : .8, .06, .6], { at: [0, 1, 0], rot: [.35, 0, 0], color: '#8c6a42' }); },
    move(k, key) { if (key === 'seal') { k.turned('metal', [[.1, 0], [.12, .04], [.05, .1], [.05, .24], [.09, .3], [0, .34]], { color: BRASS }); return; } k.block('cloth', [.5, .01, .4], { color: '#f1e8d2' }); many(4, (i) => k.block('soil', [.36 - (i % 2) * .08, .004, .02], { at: [0, .01, -.13 + i * .08], color: '#4a3f30' })); }, y: 1.1, set: (m, v, s, k) => { if (k === 'seal') m.position.y = v ? 1.06 : 1.16; else { m.rotation.set(.35, 0, v ? (v === 1 ? .28 : -.28) : 0); m.position.x = v ? (v === 1 ? -.16 : .16) : 0; } }, says: (r, s, k) => (k === 'seal' ? ['Close the record'] : [r.ask(s, k).title, s.v[k] === undefined ? 'not placed' : ['seen', 'made of it'][s.v[k]]]) },
  { still(k) { k.turned('metal', [[.3, 0], [.28, .08], [.06, .16], [.05, 2.1], [.09, 2.2], [0, 2.4]], { color: BRASS }); many(4, (i) => k.hoop('metal', .07, .012, { at: [0, .6 + i * .4, 0], rot: [Math.PI / 2, 0, 0], color: '#6a5230' })); },
    move(k) { k.hoop('glow', .17, .02, { color: '#cdb6ff' }); }, y: 1.75, set: (m, v) => { m.scale.setScalar(v ? 1 : .001); }, far: true, says: (r, s, k) => [`Near post ${k.toUpperCase()}`, s.done.includes(k) ? 'taken' : 'hide the far one'] },
  { still(k, key, i) { k.block('wood', [1.3, 2.3, .08], { at: [0, .1, -.3], color: '#5c4c62' }); if (i === 0) { k.block('wood', [.6, .06, .5], { at: [0, .46, .2], color: '#4c3747' }); k.block('wood', [.6, .9, .06], { at: [0, .48, -.04], color: '#4c3747' }); for (const a of [-1, 1]) for (const b of [0, 1]) k.block('timber', [.06, .46, .06], { at: [a * .25, 0, b * .4], color: '#4c3747' }); } if (i === 1) { k.block('wood', [.9, 1.1, .05], { at: [0, .9, -.22], color: BRASS }); k.block('cloth', [.72, .92, .02], { at: [0, .99, -.19], color: '#2f2838' }); } if (i === 2) k.pipe('cloth', [[-.6, .16, .2], [.6, .16, .2]], .16, { color: '#7a4a5c' }); if (i === 3) { k.block('trim', [1.2, .14, .6], { at: [0, 0, .1], color: '#85798f' }); k.strut('metal', [0, 1.9, -.25], [0, 1.9, -.05], .02, { color: BRASS }); } },
    move(k) { k.cut('glow', [[-.07, 0], [.07, 0], [0, .12]], .02, { color: '#e2d2ff' }); }, y: 2.45, set: (m, v, s, k, i) => { m.visible = v > i; }, says: () => null },
  { still(k, key) { k.block('metal', [.7, 1.1, .5], { color: '#8d4a3e' }); k.pipe('metal', [[0, 1.1, 0], [0, 2.3, -.1], [0, 2.9, -.8]], .1, { color: key === 'spare' ? '#b06a44' : '#a8503f' }); gauge(k, 0, .7, .26, .17); },
    move(k, key) { k.strut('metal', [0, 0, 0], [0, .5, .1], .03, { color: '#c9c2b8' }); k.turned('glaze', [[0, 0], [.07, .02], [.07, .1], [0, .13]], { at: [0, .5, .1], color: key === 'spare' ? '#5f8a5a' : '#b03a2a' }); }, y: 1.08, z: .24, set: (m, v) => { m.rotation.x = v ? 1.25 : -.15; }, says: (r, s, k) => (k === 'spare' ? ['Plain replacement', s.spare ? 'joined' : 'not joined'] : [r.lines[k][0], s.cut.includes(k) ? 'ended' : 'running']) },
  { still(k, key, i) { k.block('cloth', [1.6, 2.7, .04], { color: ['#c89aa0', '#a9b8c9', '#c9b98c', '#b0a0bd'][i] }); for (const s of [-1, 1]) k.strut('timber', [s * .7, 2, -.03], [s * .7, 0, -.9], .035, { color: '#a5825a' }); k.block('wood', [.9, 2, .05], { at: [0, .05, .04], color: ['#8a5f3a', '#936a44', '#7d5636', '#87603e'][i] }); k.turned('metal', [[.05, 0], [.06, .05], [0, .08]], { at: [.32, 1, .07], rot: [Math.PI / 2, 0, 0], color: BRASS }); k.cut('wood', [[-.6, 0], [.6, 0], [0, .45]], .05, { at: [0, 2.15, .04], color: '#c7a24e' }); },
    move(k) { k.turned('glow', [[.02, 0], [.08, .06], [.07, .16], [0, .22]], { color: '#ffdca8' }); }, y: 2.75, set: (m, v, s, k, i) => { m.visible = v > i; }, says: () => null },
  { still(k, key, i) { if (i === 0) { k.pole([0, 0, 0], [0, 2, 0], .05); k.strut('metal', [0, 1.95, 0], [.4, 1.95, 0], .02, { color: IRON }); } if (i === 1) { k.hoop('metal', .62, .08, { at: [-.5, .64, 0], color: IRON, turns: 26 }); many(6, (j) => k.strut('timber', [-.5, .64, 0], [-.5 + Math.cos(j * TAU / 6) * .56, .64 + Math.sin(j * TAU / 6) * .56, 0], .035)); k.turned('metal', [[.3, 0], [.28, .1], [.12, .16], [.1, .6], [.2, .66]], { at: [.5, 0, 0], color: '#8a3c2a' }); } if (i === 2) { k.pole([0, 0, 0], [0, 2.1, 0], .05); k.strut('wood', [-.4, 1.9, 0], [.4, 1.9, 0], .03); k.sheet((u, v) => [(u - .5) * (.55 + v * .25), 1.85 - v * 1.15, .1 + Math.sin(u * 9) * .05], .8, 1.1, { key: 'cloth', color: '#5f6b4a' }); } if (i === 3) { k.block('wood', [.7, 2.1, .4], { color: '#6b4a2e' }); k.turned('glaze', [[0, .03], [.27, 0]], { at: [0, 1.7, .22], rot: [Math.PI / 2, 0, 0], color: PALE }); k.block('metal', [.02, .2, .02], { at: [0, 1.7, .26], color: INK }); k.block('metal', [.15, .02, .02], { at: [.07, 1.69, .26], color: INK }); } },
    move(k, key, i) { if (i === 0) { k.at(.4, 1.5, 0); lampOn(k, 0, '#ffe0a0'); k.at(); } else k.turned('glow', [[0, 0], [.045, .02], [0, .06]], { at: [0, i === 3 ? 2.15 : 1.05, i ? .1 : 0], color: '#ffe0a0' }); }, y: 0, set: (m, v, s, k, i) => { if (i) m.visible = v > i - 1; else m.position.y = -v * .06; }, says: () => null },
  { still(k) { k.block('metal', [.9, 1.15, .35], { color: '#59616a' }); k.block('metal', [1, .08, .45], { at: [0, 1.15, 0], color: '#c6922f' }); },
    move(k) { k.turned('metal', [[.11, 0], [.11, .05], [.08, .07]], { rot: [Math.PI / 2, 0, 0], color: INK }); k.turned('glow', [[0, .08], [.07, .07]], { rot: [Math.PI / 2, 0, 0], color: '#9be08a' }); }, y: .25, z: .18, set: (m, v) => { m.scale.setScalar(v ? 1 : .001); }, says: (r, s, k) => [r.name(s, k)[1], s.put.includes(r.name(s, k)[0]) ? `step ${s.put.indexOf(r.name(s, k)[0]) + 1}` : ''] },
];
const FIX = {
  board(k) { for (const s of [-1, 1]) k.pole([s * .85, 0, 0], [s * .85, 2.2, 0], .06); k.block('wood', [1.9, 1.25, .07], { at: [0, .85, 0], color: '#9a7748' }); k.block('wood', [2.1, .1, .3], { at: [0, 2.15, 0], color: '#6b5138' }); many(5, (i) => k.block('cloth', [.3, .4, .006], { at: [-.68 + i * .34, .98 + (i % 2) * .25, .042], rot: [0, 0, (k.rnd() - .5) * .12], color: i % 2 ? '#efe6cf' : '#e0d3b4' })); },
  rest(k) { k.block('wood', [1.9, .07, .5], { at: [0, .42, 0], color: WOOD }); for (const s of [-1, 1]) k.block('timber', [.09, .42, .44], { at: [s * .8, 0, 0], color: '#6b5138' }); k.sheet((u, v) => [-.55 + u * .7, .5 + .02 * Math.sin(u * 14), -.26 + v * .62 - Math.max(0, v - .85) * .2], .7, .8, { key: 'cloth', color: '#a3503c' }); k.turned('metal', [[.1, .49], [.12, .55], [.1, .66], [.05, .7]], { at: [.45, 0, 0], color: '#6b7a78' }); k.turned('glow', [[.03, 0], [.09, .07], [.08, .19], [.02, .25]], { at: [.78, .5, 0], color: '#ffd59a' }); k.turned('metal', [[.1, .26], [.05, .31], [0, .33]], { at: [.78, .5, 0], color: BRASS }); },
  out(k) { for (const s of [-1, 1]) k.pole([s * .3, 0, .25], [s * .3, 4.6, -.35], .045, { color: '#a5825a' }); many(11, (i, f) => k.strut('wood', [-.3, .35 + i * .4, .25 - (.35 + i * .4) * .13], [.3, .35 + i * .4, .25 - (.35 + i * .4) * .13], .028)); k.turned('glow', [[.03, 0], [.08, .06], [.07, .17], [.02, .22]], { at: [.55, 2, -.1], color: '#bfe8b0' }); k.strut('metal', [.3, 2.3, -.05], [.58, 2.3, -.1], .015, { color: IRON }); },
  exit(k) { for (const s of [-1, 1]) k.block('trim', [.4, 2.9, .5], { at: [s * 1.1, 0, 0], color: '#a59a88' }); k.block('trim', [2.8, .4, .6], { at: [0, 2.9, 0], color: '#a59a88' }); outside(k); many(5, (i) => k.block('trim', [1.8, .18 * (i + 1), .3], { at: [0, 0, .1 - i * .06], color: '#b3a893' })); },
  case(k) { table(k, 1.5, .7, .85); papers(k, 5, 1.1, .87, .4); k.turned('metal', [[.06, 0], [.07, .03], [.03, .07], [.05, .12], [0, .14]], { at: [-.55, .86, .4], color: '#8d2f26' }); for (const x of [-.72, .72]) for (const z of [.08, .76]) k.strut('metal', [x, .85, z], [x, 1.35, z], .014, { color: BRASS }); for (const z of [.08, .76]) k.strut('metal', [-.72, 1.35, z], [.72, 1.35, z], .014, { color: BRASS }); k.turned('glow', [[.02, 0], [.06, .05], [.05, .13], [0, .17]], { at: [.55, .88, .35], color: '#ffe2b0' }); },
  // A panel that does not sit quite true: its edge is worn where hands have been, and that is all there is to see.
  secret(k) { k.block('trim', [1.15, 1.9, .12], { at: [0, .1, -.72], rot: [0, .09, 0], color: '#9a9088' }); k.block('soil', [.03, 1.9, .03], { at: [.6, .1, -.66], color: '#15110e' }); k.hoop('metal', .08, .016, { at: [.36, 1.05, -.6], color: '#8a7a55' }); },
};

// What a public room is for, whatever the realm: where a case is read, the long desk, the bench, the tools, the stores, the street door;
// and in the apartments a table with the pot on it, the house rule by the door, and a bed made up for whoever comes.
const WORKED = new Set(['lectern', 'desk', 'bench', 'rack', 'stores', 'street', 'table', 'rule', 'bed']);
const TOOL = [(k) => { k.cut('wood', [[-.05, 0], [.05, 0], [.02, .3], [-.02, .3]], .05, { at: [-.1, 0, 0], color: '#b08a55' }); k.strut('wood', [.1, -.1, .02], [.1, .3, .02], .018, { color: '#a5825a' }); k.block('wood', [.2, .12, .12], { at: [.1, .28, .02], color: '#7d5636' }); }, (k) => { k.block('metal', [.05, .42, .02], { color: '#9ba0a6' }); k.turned('wood', [[.02, 0], [.03, .05], [.02, .14]], { at: [0, -.14, .01], color: '#8a5f3a' }); }, (k) => { k.hoop('metal', .1, .008, { at: [0, .1, .02], arc: Math.PI * 1.3, color: '#c9ccd0' }); k.turned('cloth', [[.05, 0], [.07, .02], [.07, .1], [.05, .12]], { at: [.16, 0, .04], color: '#e5d8b8' }); }, (k) => { k.turned('metal', [[.1, 0], [.1, .14], [.03, .22], [.02, .26]], { at: [0, 0, .08], color: '#a8743e' }); k.strut('metal', [0, .2, .08], [.22, .36, .08], .01, { color: '#a8743e' }); }, (k) => { k.block('metal', [.03, .46, .03], { color: IRON }); for (const y of [0, .38]) k.block('metal', [.18, .05, .03], { at: [.08, y, 0], color: IRON }); k.strut('metal', [.15, .02, .01], [.15, .26, .01], .012, { color: BRASS }); }, (k) => { k.turned('metal', [[.02, 0], [.025, .3], [.04, .34]], { at: [-.06, 0, .03], color: '#8d9297' }); for (const i of [0, 1, 2]) k.turned('ore', [[.03, 0], [.02, .025], [0, .03]], { at: [.06, .05 + i * .1, .03], rot: [Math.PI / 2, 0, 0], color: '#b8693e' }); }];
Object.assign(FIX, {
  lectern(k) { k.block('trim', [.9, .12, .7], { color: '#b0a590' }); k.turned('wood', [[.16, .12], [.1, .2], [.08, .7], [.14, .95]], { color: WOOD }); k.cut('wood', [[-.34, 0], [.34, 0], [.34, .06], [-.34, .34]], .78, { at: [0, .95, 0], rot: [0, -Math.PI / 2, 0], color: '#8a6540' }); for (const s of [-1, 1]) k.block('cloth', [.34, .012, .46], { at: [s * .18, 1.17, .02], rot: [.37, 0, s * -.05], color: '#efe6cf' }); k.strut('metal', [.42, .95, -.2], [.42, 1.62, -.1], .012, { color: BRASS }); k.turned('glow', [[.02, 0], [.07, .05], [.06, .14], [0, .18]], { at: [.42, 1.6, -.08], color: '#ffe2b0' }); },
  desk(k) { table(k, 2.3, .8, .95, '#7d5636'); papers(k, 7, 1.7, .97, .5); k.block('wood', [2.5, 2.3, .3], { at: [0, 0, -.28], color: '#6b4a2e' }); for (let y = 0; y < 4; y++) { k.block('wood', [2.3, .04, .26], { at: [0, .35 + y * .5, -.1], color: '#9a7748' }); many(low9(k), (i, f) => k.block('cloth', [.1 + k.rnd() * .07, .3 + k.rnd() * .1, .2], { at: [-1.02 + f * 2.04, .39 + y * .5, -.1], rot: [0, 0, (k.rnd() - .5) * .14], color: ['#7a3b30', '#3f5a52', '#8a6a35', '#4a4a63', '#a9987a'][Math.floor(k.rnd() * 5)] })); } k.turned('glow', [[.02, 0], [.07, .05], [.06, .15], [0, .2]], { at: [.9, .97, .5], color: '#ffe2b0' }); },
  bench(k) { table(k, 2.6, 1, .92, '#8a6540'); k.block('metal', [.34, .22, .3], { at: [-.95, .92, .55], color: IRON }); k.block('metal', [.34, .22, .09], { at: [-.95, .92, .8], color: '#5d6068' }); k.strut('metal', [-1.2, 1, .9], [-.7, 1, .9], .018, { color: '#9ba0a6' }); k.hoop('wood', .42, .06, { at: [.35, 1, .55], rot: [Math.PI / 2, 0, 0], color: '#9a7748' }); many(7, (i) => k.strut('timber', [.35, 1, .55], [.35 + Math.cos(i * TAU / 7) * .4, 1, .55 + Math.sin(i * TAU / 7) * .4], .022)); many(9, () => k.block('wood', [.1, .01, .03], { at: [-.5 + k.rnd() * 1.6, .925, .2 + k.rnd() * .8], rot: [0, k.rnd() * 3, 0], color: '#d8bd8c' })); },
  rack(k) { k.block('wood', [3.1, 1.5, .07], { at: [0, .95, -.5], color: '#7d5c3c' }); k.block('wood', [3.3, .1, .26], { at: [0, 2.45, -.42], color: '#5f4a35' }); TOOL.forEach((f, i) => shifted(k, -1.28 + i * .51, 1.5, -.45, f)); },
  stores(k) { for (const y of [.1, .85, 1.6]) { k.block('wood', [2.6, .06, .6], { at: [0, y, -.1], color: '#9a7748' }); many(4, (i, f) => (i + y * 10 | 0) % 2 ? shifted(k, 0, y + .06, 0, () => crate(k, -.95 + f * 1.9, -.1, .46, k.rnd() * .2)) : k.turned('cloth', [[.2, 0], [.26, .12], [.24, .3], [.08, .42], [.1, .48]], { at: [-.95 + f * 1.9, y + .06, -.1], color: ['#cdbb94', '#b8a37c'][i % 2] })); } for (const s of [-1, 1]) k.block('timber', [.09, 2.3, .6], { at: [s * 1.32, 0, -.1], color: '#6b5138' }); k.cut('cloth', [[-.14, 0], [.14, 0], [.14, .28], [-.14, .28]], .01, { at: [0, 2.02, .22], color: '#efe6cf' }); },
  table(k) {
    table(k, 2.4, 1.1, .78, '#9a7748'); for (const s of [-1, 1]) { k.block('wood', [2.2, .07, .36], { at: [0, .43, .55 + s * .95], color: '#8a6540' }); for (const x of [-.9, .9]) k.block('timber', [.08, .43, .3], { at: [x, 0, .55 + s * .95], color: '#6b5138' }); }
    k.turned('metal', [[.1, 0], [.27, .04], [.3, .2], [.26, .32], [.3, .35]], { at: [0, .8, .55], color: '#5b5f66' }); k.turned('soil', [[0, .3], [.26, .3]], { at: [0, .8, .55], color: '#a8632e' }); k.strut('wood', [.1, 1.05, .55], [.34, 1.45, .48], .018, { color: '#c9a66b' });
    many(6, (i) => { const x = -.85 + (i % 3) * .85 + (i % 3 === 1 ? .1 : 0), z = i < 3 ? .22 : .9; k.turned('glaze', [[.05, 0], [.14, .05], [.15, .07]], { at: [x, .79, z], color: ['#d9cba8', '#8fa7a0', '#b5694a'][i % 3] }); k.turned('glaze', [[.04, 0], [.05, .1]], { at: [x + .22, .79, z], color: '#cdbb94' }); });
    k.turned('cloth', [[0, .12], [.13, .09], [.16, 0]], { at: [-.48, .79, .6], scale: [1.3, 1, .9], color: '#b98447' }); k.turned('glow', [[.02, 0], [.06, .05], [.05, .14], [0, .19]], { at: [.5, .8, .62], color: '#ffd59a' });
  },
  rule(k) {
    k.block('wood', [1.5, 1.05, .07], { at: [0, 1.05, -.5], color: '#7d5c3c' }); k.block('wood', [1.66, .1, .2], { at: [0, 2.1, -.44], color: '#5f4a35' }); k.block('cloth', [.62, .78, .01], { at: [-.34, 1.2, -.45], color: '#efe6cf' });
    many(6, (i) => k.block('soil', [.46 - (i % 3) * .07, .018, .004], { at: [-.34, 1.84 - i * .1, -.442], color: '#4a3f30' })); many(6, (i) => { const x = .22 + (i % 2) * .36, y = 1.14 + Math.floor(i / 2) * .3; k.block('soil', [.3, .24, .02], { at: [x, y, -.455], color: '#3a2c20' }); if (i % 3) k.block('cloth', [.2, .13, .05], { at: [x, y, -.44], rot: [0, 0, .12 - i * .05], color: i % 2 ? '#e0d3b4' : '#c9d2cf' }); });
    for (const x of [-.6, -.2, .25, .6]) { k.strut('metal', [x, .98, -.46], [x, .94, -.36], .012, { color: BRASS }); } k.sheet((u, v) => [-.72 + u * .28 + Math.sin(v * 3) * .02, .95 - v * .8, -.36 + Math.sin(u * 7) * .05], .3, .8, { key: 'cloth', color: '#6f7f8f' });
  },
  bed(k) {
    k.block('wood', [1.15, .3, 2.1], { at: [0, .08, .25], color: '#7d5636' }); k.block('wood', [1.25, 1.05, .09], { at: [0, 0, -.84], color: '#6b4a2e' }); k.block('wood', [1.25, .6, .08], { at: [0, 0, 1.32], color: '#6b4a2e' }); k.block('cloth', [1.06, .18, 2], { at: [0, .38, .25], color: '#e9e0cb' });
    k.sheet((u, v) => [-.62 + u * 1.24, .6 + .025 * Math.sin(u * 11 + v * 4) - Math.max(0, Math.abs(u - .5) - .44) * 3.4, -.1 + v * 1.36], 1.24, 1.4, { key: 'cloth', color: '#8a4b3a' }); k.sheet((u, v) => [-.62 + u * 1.24, .625 + .015 * Math.sin(u * 9) - Math.max(0, Math.abs(u - .5) - .44) * 3.4, -.14 + v * .26], 1.24, .28, { key: 'cloth', color: '#efe6cf' });
    k.turned('cloth', [[0, .16], [.26, .12], [.3, .05], [.24, 0]], { at: [0, .56, -.52], scale: [1.35, 1, .75], color: '#f1e8d2' });
    crate(k, 1.05, -.45, .5, .05); k.turned('glow', [[.03, 0], [.09, .07], [.08, .19], [.02, .25]], { at: [1.05, .52, -.45], color: '#ffd59a' }); k.turned('metal', [[.1, .25], [.05, .3], [0, .32]], { at: [1.05, .52, -.45], color: BRASS }); k.block('cloth', [.9, .012, 1.5], { at: [1.05, .004, .75], color: '#7a6248' });
  },
  street(k) { for (const s of [-1, 1]) k.block('trim', [.28, 2.5, .3], { at: [s * .82, 0, -.28], color: '#a59a88' }); k.block('trim', [2.1, .34, .36], { at: [0, 2.5, -.28], color: '#a59a88' }); k.block('wood', [1.36, 2.46, .08], { at: [0, .02, -.34], color: '#6b4a2e' }); for (const x of [-.45, 0, .45]) k.block('wood', [.03, 2.4, .03], { at: [x, .04, -.29], color: '#4a3422' }); for (const y of [.45, 1.9]) k.block('metal', [1.2, .1, .03], { at: [0, y, -.28], color: IRON }); k.hoop('metal', .09, .016, { at: [.45, 1.1, -.26], color: BRASS }); k.block('glow', [1.2, .24, .02], { at: [0, 2.2, -.27], color: '#dcecff' }); },
});
/** Draw f(k) a little way off in the frame that is set already. */
export function shifted(k, x, y, z, f) { const was = k.frame.clone(); k.frame.multiply(new THREE.Matrix4().makeTranslation(x, y, z)); f(k); k.frame.copy(was); }
const low9 = (k) => (k.detail > .7 ? 15 : 9);

const SKY = ['#5f6b4a', '#7d8a62', '#e9e4cf', '#c3d6e2', '#86aecb'].map((c) => new THREE.Color(c));
/** What is seen through the way out: near ground, far hills, a pale horizon and the sky above it. */
function outside(k) {
  k.face('glow', (u, v) => [.9 - u * 1.8, v * 2.9, -.2], 1.8, 2.9, { cell: .09, color: '#ffffff' });
  const list = k.parts.get('glow'), g = list[list.length - 1], pos = g.attributes.position, col = g.attributes.color, c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), a = pos.getX(i) + pos.getZ(i), far = 1.75 + Math.sin(a * 2.1) * .13 + Math.sin(a * 5.3) * .05, near = 1.35 + Math.sin(a * 1.3 + 2) * .1;
    if (y < near) c.copy(SKY[0]).multiplyScalar(.8 + y * .15); else if (y < far) c.copy(SKY[1]).lerp(SKY[2], .25); else { const t = Math.min(1, (y - far) / 1.1); c.copy(SKY[2]).lerp(SKY[3], Math.min(1, t * 2.4)).lerp(SKY[4], Math.max(0, t - .3)); }
    col.setXYZ(i, c.r, c.g, c.b);
  }
}
/** Where the big thing of the hall stands: on a wall of the guardian's room with no door in it. */
function heroWall(hall, r, walls, fixed) {
  let best = null, far = -1;
  for (const w of walls) {
    if (w.gaps.length) continue;
    const [x, z] = along(w, w.len / 2), d = Math.min(...fixed.filter((f) => f.room === r.i).map((f) => Math.hypot(f.x - x, f.z - z)), 99);
    if (d > far) { far = d; best = w; }
  }
  return best;
}

/**
 * Build hall n. rest() is awaited between rooms, so a phone keeps drawing meanwhile.
 * -> { group, rooms, show(at), set(view), gates, solids: [[cx, cz, hw, hd, y0, y1, rot?]], drums: [[x, z, r, h]], dispose }
 */
export async function buildHall(n, { low = false, rest = async () => {} } = {}) {
  const realm = (n - 1) % 15, hall = hallOf(n), D = { ...DRESS[realm], ...LOOK[realm] }, M = hallMaterials(D, low), group = new THREE.Group(), fixed = fixtures(n), rule = puzzleOf(n);
  group.name = `Hall ${n}`; const rooms = [], gates = [], parts = new Map(), posted = new Map(), plates = [], solids = [], drums = [], detail = low ? .5 : 1, lampC = new THREE.Color(D.lamp).lerp(new THREE.Color('#ffe3bd'), .55), warm = new THREE.Color(D.lamp).r > new THREE.Color(D.lamp).b, amb = new THREE.Color(warm ? '#717b88' : '#857d73').multiplyScalar(.95), sky = new THREE.Color(warm ? '#cfe2f5' : '#ffe6c4'), up = (x, z) => floorAt(n, x, z);
  const own = (i, mesh) => { rooms[i].add(mesh); return mesh; };
  for (const r of hall.rooms) {
    const h = high(r), L = lie(n, r.i), walls = wallsOf(hall, r), here = fixed.filter((f) => f.room === r.i), lamps = [], piers = [], bays = [], boss = does(r, 'boss'), fight = boss || does(r, 'fight');
    const big = boss ? heroWall(hall, r, walls, fixed) : null, room = new THREE.Group(); room.name = r.name; rooms.push(room); group.add(room);
    const clear = (x, z, gap) => here.every((f) => Math.hypot(f.x - x, f.z - z) > gap);
    for (const w of walls) {
      const count = Math.max(1, Math.round(w.len / 5)), step = w.len / count;
      for (let i = 0; i <= count; i++) {
        const s = i * step, [x, z] = along(w, s, .2), corner = !i || i === count;
        if (w.gaps.some((g) => Math.abs(g - s) < DOOR_W / 2 + 1) || (w === big && Math.abs(s - w.len / 2) < 8.4)) continue;
        if (!corner && here.some((f) => f.kind === 'secret' && Math.hypot(f.x - x, f.z - z) < 1.7)) continue;
        if (!corner) piers.push({ w, s, x, z });
        if (!corner && (i % 2 || w.len < 20)) { const [lx, lz] = along(w, s, .95); lamps.push({ x: lx, y: Math.min(3.1, h * .55) + up(lx, lz), z: lz, r: h > 6 ? 3.6 : 3.2, c: lampC, k: 2.5, w, s }); }
      }
      for (let i = 0; i < count; i++) {
        const s = (i + .5) * step, [x, z] = along(w, s, .6);
        if (w.gaps.some((g) => Math.abs(g - s) < DOOR_W / 2 + 2.1) || (w === big && Math.abs(s - w.len / 2) < 9.6) || !clear(x, z, 2.9) || s < 1.8 || s > w.len - 1.8) continue;
        bays.push({ w, x, z, ry: w.ry, s });
      }
    }
    // The room's own fire, where it has one, and the light of the way in.
    for (const f of here) if (f.kind === 'rest' || f.kind === 'case' || f.kind === 'exit') lamps.push({ x: f.x, y: 1.6, z: f.z, r: 3, c: new THREE.Color(f.kind === 'exit' ? '#dcecff' : '#ffc88a'), k: f.kind === 'exit' ? 2.2 : 1.3 });
    // Where hands and feet are wanted there is light: over each part of the puzzle, and over the way on.
    for (const f of here) if (f.kind === 'part' || f.kind === 'board') lamps.push({ x: f.x, y: 3, z: f.z, r: 3.1, c: lampC, k: 1.9, hang: f.kind === 'part' && h > 6 && !PARTS[realm].high });
    if (n > 15) for (const f of here) if (WORKED.has(f.kind)) lamps.push({ x: f.x, y: 2.7, z: f.z, r: 2.6, c: lampC, k: 1.7, hang: f.kind === 'bench' || f.kind === 'lectern' || f.kind === 'table' });
    for (const d of hall.doors.slice(Math.max(0, r.i - 1), r.i + 1)) { const t = d === hall.doors[r.i] ? -1 : 1, x = d.x + d.sx * t * 2.1, z = d.z + d.sz * t * 2.1; lamps.push({ x, y: 3.6, z, r: 2.6, c: lampC, k: t < 0 ? 2.4 : 1.1 }); }
    for (const p of L.pillars) lamps.push({ x: p.x - L.s.x * p.g * .9, y: 3.3, z: p.z - L.s.z * p.g * .9, r: 2.8, c: lampC, k: 1.7, post: p });
    if (big) { const [x, z] = along(big, big.len / 2, 5); lamps.push({ x, y: 5.6, z, r: 6.5, c: sky, k: 1.7 }); }
    lamps.push({ x: r.cx, y: h - .6, z: r.cz, r: Math.max(5, Math.min(r.w, r.d) * .24), c: sky, k: h > 6 ? 1.15 : .7 });
    for (const l of lamps) l.k *= n > 15 ? 1.25 : 1.75; // pools of light, and dusk between them
    const k = new Stage(n * 97 + r.i * 13, detail, lampLight(lamps, amb)), cell = low ? 2.4 : 1.25, C = D.c;

    // ---- the shell
    const across = r.w <= r.d, span = across ? r.w : r.d, rise = D.arch * span * .24, top = (x, z) => { const u = across ? (x - r.cx) / r.w : (z - r.cz) / r.d; return h + rise * Math.max(0, 1 - 4 * u * u); };
    const grime = (x, y, z) => 1 - .3 * Math.max(0, 1 - y / .9), worn = (x, y, z) => { const e = Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z); return .78 + .22 * Math.min(1, e / 2.2); };
    k.face('floor', (u, v) => [r.x0 + u * r.w, 0, r.z0 + v * r.d], r.w, r.d, { cell, color: C.floor, shade: worn });
    k.face('ceil', (u, v) => { const x = r.x0 + u * r.w, z = r.z1 - v * r.d; return [x, top(x, z), z]; }, r.w, r.d, { cell, color: C.ceil });
    for (const w of walls) {
      const cuts = [...w.gaps].sort((a, b) => a - b), put = (a, b, y0, y1, key = 'wall') => { if (b - a < .02) return; if (!y0 && key === 'wall') { put(a, b, 0, FOOT, 'dado'); y0 = FOOT; } k.face(key, (u, v) => { const [x, z] = along(w, a + u * (b - a)); return [x, y0 + v * ((y1 ?? top(x, z)) - y0), z]; }, b - a, (y1 ?? h) - y0, { cell, color: C[key], shade: D.tide ? (x, y, z) => grime(x, y, z) * (y < D.tide ? .62 : 1) : grime }); };
      let s = 0; for (const g of cuts) { put(s, g - DOOR_W / 2, 0); put(g - DOOR_W / 2, g + DOOR_W / 2, DOOR_H); s = g + DOOR_W / 2; } put(s, w.len, 0);
      // A foot course and a string course tie the wall together; they break at a doorway.
      s = 0; for (const g of [...cuts, null]) { const e = g === null ? w.len : g - DOOR_W / 2 - .3, mid = (s + e) / 2, [x, z] = along(w, mid, .07); if (e - s > .4) { k.at(x, 0, z, w.ry); k.block('trim', [e - s, .22, .14], { color: C.trim }); k.block('trim', [e - s, .13, .12], { at: [0, FOOT - .06, 0], color: C.trim }); if (h > 6) k.block('trim', [e - s, .2, .16], { at: [0, h - .9, 0], color: C.trim }); k.at(); const c0 = s ? s - .3 : 0, c1 = g === null ? w.len : e + .3, [cx, cz] = along(w, (c0 + c1) / 2, -.45), half = (c1 - c0) / 2; solids.push([cx, cz, w.ux ? half : .5, w.ux ? .5 : half, -1, 14]); } s = (g ?? 0) + DOOR_W / 2 + .3; }
      for (const g of cuts) for (const q of [-1, 1]) { const [x, z] = along(w, g + q * (DOOR_W / 2 + .12), .06); k.at(x, 0, z, w.ry); k.block('trim', [.5, DOOR_H + .1, .34], { color: C.trim }); k.at(); }
      for (const g of cuts) { const [x, z] = along(w, g, .08); k.at(x, 0, z, w.ry); k.block('trim', [DOOR_W + 1.3, .46, .4], { at: [0, DOOR_H, 0], color: C.trim }); k.cut('trim', [[-.35, 0], [.35, 0], [.26, .7], [-.26, .7]], .3, { at: [0, DOOR_H - .06, .2], color: C.trim }); k.at(); }
    }
    for (const p of piers) { k.at(p.x, up(p.x, p.z), p.z, p.w.ry); PIER[D.pier](k, h, C.trim); k.at(); }
    for (const l of lamps) if (l.w) { const [x, z] = along(l.w, l.s, .42); k.at(x, l.y, z, l.w.ry); LAMP[D.lampKind](k, D.lamp); k.at(); }
    { // Ribs carry the ceiling from pier to pier across the short way.
      const length = across ? r.d : r.w, count = Math.max(1, Math.round(length / 5));
      for (let i = 1; i < count; i++) { const s = (across ? r.z0 : r.x0) + i * length / count, pts = many2(7, (f) => { const c = (across ? r.x0 : r.z0) + .15 + f * (span - .3); return across ? [c, top(c, s) - .1, s] : [s, top(s, c) - .1, c]; }); RIB[D.rib](k, pts, C.trim); }
    }
    await rest();
    // ---- what stands along the walls
    for (const b of bays) {
      if (r.i === 4 && k.rnd() < .4) continue;
      const draw = D.run[Math.floor(k.rnd() * D.run.length)]; const y = up(b.x, b.z); k.at(b.x - b.w.nx * .55, y, b.z - b.w.nz * .55, b.ry); draw(k); k.at();
      if (k.rnd() < .3) { const [x, z] = along(b.w, b.s + 1.9, .6); if (clear(x, z, 2) && !b.w.gaps.some((g) => Math.abs(g - b.s - 1.9) < 3.4)) { k.at(x, up(x, z), z, k.rnd() * 3); crate(k, 0, 0, .55); k.at(); } }
      solids.push([b.x - b.w.nx * .1, b.z - b.w.nz * .1, b.w.ux ? 1.2 : .45, b.w.ux ? .45 : 1.2, -1, 2.6 + y]);
    }
    if (big) { const [x, z] = along(big, big.len / 2, .3); k.at(x, 0, z, big.ry, 1.42); D.hero(k); k.at(); const [cx, cz] = along(big, big.len / 2, 1.2); solids.push([cx, cz, big.ux ? 6.4 : 1.9, big.ux ? 1.9 : 6.4, -1, 8]); }
    furnish(k, { n, r, L, h, C, D, lamps, drums, low, fight, hall });
    if (n > 15) for (const [x, z, w, d] of here.some((f) => f.kind === 'lectern') ? [[r.cx, r.cz, r.w * .62, r.d * .42]] : here.filter((f) => f.kind === 'bench' || f.kind === 'stores' || f.kind === 'table').map((f) => [f.x, f.z, 4.4, 3.4])) { // something underfoot
      k.at(x, 0, z); k.face('cloth', (u, v) => [(u - .5) * w, .03, (.5 - v) * d], w, d, { cell: .9, color: C.cloth }); k.face('cloth', (u, v) => [(u - .5) * (w - .7), .036, (.5 - v) * (d - .7)], w - .7, d - .7, { cell: .9, color: '#b9a888' }); k.at();
    }
    // ---- fixtures
    for (const f of here) {
      const face = f.kind === 'part' ? [-inward(n, r.i).x, -inward(n, r.i).z] : toward(walls, f);
      const ry = Math.atan2(face[0], face[1]), y = up(f.x, f.z);
      k.at(f.x, y, f.z, ry);
      if (f.kind !== 'part') { FIX[f.kind](k); k.at(); if (f.kind !== 'secret') drums.push([f.x, f.z, f.kind === 'board' ? .5 : .6, (f.kind === 'rest' || f.kind === 'case' ? 1 : 3) + y]); continue; }
      const P = PARTS[n - 1], i = rule.at.findIndex((a) => a[0] === f.k), node = new THREE.Group(); P.still(k, f.k, i);
      if (P.wheel) k.gear('metal', .34, 8, .06, { at: [0, P.wheel, .12], color: '#5d7a74' });
      k.at(); drums.push([f.x, f.z, n === 11 || n === 13 ? .8 : .45, 2 + y]);
      node.position.set(f.x, y, f.z); node.rotation.y = ry;
      const light = k.light, m = new Stage(i + 5, detail, null), lit = light(new THREE.Vector3(f.x, 1.2, f.z), new THREE.Vector3(face[0], .3, face[1]).normalize(), [0, 0, 0]); m.light = (p, q, out) => lit;
      let move;
      if (P.shapes) { move = new THREE.Group(); rule.shapes.forEach((s, j) => { m.turned('glaze', SHAPE[s], { color: ['#8fc47a', '#d8b45a', '#7fb3c9', '#c98a6a', '#b59ad0'][j], seg: s === 'square' ? 4 : s === 'triangle' ? 3 : 18 }); const g = m.meshes(M, { name: s }); g.visible = false; move.add(g); }); } else { P.move(m, f.k, i); move = m.meshes(M, { name: `part ${f.k}` }); }
      const inner = new THREE.Group(); inner.add(move); inner.position.set(0, 0, 0); move.position.set(0, P.y, P.z ?? 0); node.add(inner);
      let sign = null; if (P.says(rule, rule.start(1), f.k, i)) { sign = plate(1.05, .46, low); sign.position.set(0, n === 10 || n === 6 || n === 7 ? .5 : .32, n === 7 ? .36 : n === 9 ? .42 : n === 2 || n === 8 ? .34 : .55); sign.rotation.x = -.35; node.add(sign); plates.push(sign); }
      own(r.i, node); parts.set(f.k, { P, i, move, sign });
      if (P.far) { const [q, s] = rule.far[f.k], at = spot(n, r.i, q, s); k.at(at.x, up(at.x, at.z), at.z); k.turned('metal', [[.3, 0], [.28, .08], [.06, .16], [.05, 2.9], [.14, 3], [0, 3.3]], { color: '#e0d6f2' }); k.hoop('glow', .16, .025, { at: [0, 2.7, 0], color: '#cdb6ff' }); k.at(); }
    }
    // ---- the four things a fight is fought around
    if (fight) {
      const list = []; posts(n, r.i).forEach((p, i) => {
        const ry = D.screen ? Math.atan2(r.cx - p.x, r.cz - p.z) : Math.atan2(r.cx - p.x, r.cz - p.z), node = new THREE.Group(); node.position.set(p.x, 0, p.z); node.rotation.y = ry;
        const m = new Stage(i * 7 + 3, detail, null), lit = k.light(new THREE.Vector3(p.x, 1, p.z), new THREE.Vector3(0, 1, 0), [0, 0, 0]).map((v) => Math.min(1.25, v * 1.15)); m.light = () => lit; D.post(m);
        const body = m.meshes(M, { name: 'post' }); node.add(body); let live = null; if (D.live) { D.live(m); live = m.meshes(M, { name: 'alight' }); node.add(live); }
        own(r.i, node); list.push({ node, live, x: p.x, z: p.z }); if (D.postR) drums.push([p.x, p.z, D.postR, D.step ?? D.postH ?? 1.5, D.step ? { room: r.i, i, walk: true } : null]);
      });
      posted.set(r.i, list);
    }
    room.add(k.meshes(M, { name: r.name })); await rest();
  }
  // ---- the doors: two leaves that go up into the wall
  hall.doors.forEach((d, i) => {
    const k = new Stage(i + 40, detail, null), lit = [1.05, 1, .95], C = D.c; k.light = () => lit; const through = d.along === 'z' ? 0 : Math.PI / 2, g = new THREE.Group(); g.position.set(d.x, 0, d.z); g.rotation.y = through;
    // The thickness of the wall one walks through.
    k.face('floor', (u, v) => [(u - .5) * DOOR_W, 0, (v - .5) * WALL], DOOR_W, WALL, { color: C.floor, shade: () => .7 });
    k.face('ceil', (u, v) => [(u - .5) * DOOR_W, DOOR_H, (.5 - v) * WALL], DOOR_W, WALL, { color: C.ceil, shade: () => .6 });
    for (const s of [-1, 1]) k.face('wall', (u, v) => [s * DOOR_W / 2, v * DOOR_H, s * (.5 - u) * WALL], WALL, DOOR_H, { color: C.wall, shade: () => .75 });
    g.add(k.meshes(M, { name: 'passage' })); const gate = new THREE.Group();
    const key = D.pier === 'wood' || D.pier === 'root' ? 'wood' : 'metal', tone = key === 'wood' ? '#7d5c3c' : '#5f6168';
    k.block(key, [DOOR_W - .04, DOOR_H - .04, .16], { color: tone }); for (const y of [.5, DOOR_H / 2, DOOR_H - .55]) k.block('metal', [DOOR_W - .02, .18, .26], { at: [0, y - .09, 0], color: IRON }); for (const s of [-1, 1]) { k.block('metal', [.16, DOOR_H - .1, .24], { at: [s * (DOOR_W / 2 - .2), 0, 0], color: IRON }); for (const f of [-1, 1]) k.hoop('metal', .42, .05, { at: [0, 1.5, f * .16], color: BRASS, turns: 24 }); } k.block('metal', [.1, DOOR_H - .1, .22], { color: '#2c2b2c' });
    gate.add(k.meshes(M, { name: 'gate' })); g.add(gate); group.add(g); gates.push({ node: gate, holder: g, y: 0, want: 0, x: d.x, z: d.z, hw: d.along === 'z' ? DOOR_W / 2 : .2, hd: d.along === 'z' ? .2 : DOOR_W / 2 });
  });
  let shown = -2;
  return {
    n, group, rooms, gates, solids, drums, posted, parts, rule, dress: D, materials: M,
    /** Draw the room one is in, and what can be seen from it. */
    show(at) { if (at === shown) return; shown = at; rooms.forEach((g, i) => { g.visible = at < 0 || Math.abs(i - at) <= 1; }); gates.forEach((g, i) => { g.holder.visible = at < 0 || i === at || i === at - 1 || i === at + 1 || i === at - 2; }); },
    /** The puzzle as it stands. */
    puzzle(state) { if (!state) return; for (const [key, p] of parts) { const v = rule.lit(state, key); if (p.P.shapes) p.move.children.forEach((g, j) => { g.visible = j === v; }); else p.P.set(p.move, v, state, key, p.i); p.sign?.write(p.P.says(rule, state, key, p.i).filter(Boolean)); } },
    /** Which of the four is out (or, in the palace, which one holds). */
    out(room, i, on) { const list = posted.get(room); list?.forEach((p, j) => { if (p.live) p.live.visible = n === 11 ? on && j === i : !(on && j === i); if (D.step) p.node.position.y = on && j === i ? -.38 : 0; }); },
    dispose() { group.removeFromParent(); group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); plates.forEach((p) => p.drop()); M.dispose(); },
  };
}
const many2 = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
/** What a great room holds besides its walls: the raised walks and their pillars, the middle, the large things, the way through. */
function furnish(k, { n, r, L, h, C, D, lamps, drums, low, hall }) {
  const { v, s, hd, hs } = L, from = (t, q) => [r.cx + v.x * t + s.x * q, r.cz + v.z * t + s.z * q], ry = v.x ? 0 : Math.PI / 2, cell = low ? 2 : 1.25;
  // The way through, laid in the realm's own tile or cloth from door to door.
  const ends = hall.doors.slice(Math.max(0, r.i - 1), r.i + 1).map((d) => [(d.x - r.cx) * v.x + (d.z - r.cz) * v.z, (d.x - r.cx) * s.x + (d.z - r.cz) * s.z]), strip = (a, b) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1.5) return; const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (const [key, w, y, color] of [['trim', 2.5, .018, C.trim], ['dado', 2, .03, C.dado]]) k.face(key, (p, q) => { const t = a[0] + u[0] * p * l + u[1] * (q - .5) * w, e = a[1] + u[1] * p * l - u[0] * (q - .5) * w, [x, z] = from(t, e); return [x, floorAt(n, x, z) + y, z]; }, l, w, { cell: Math.min(cell, 1.25), color });
  };
  const stop = L.mid && !L.mid.h ? L.mid.r : L.mid ? L.mid.r - 1.2 : 0; for (const e of ends) { const l = Math.hypot(...e), c = [e[0] * stop / l, e[1] * stop / l]; if (v.x * s.z - v.z * s.x > 0) strip(c, e); else strip(e, c); }
  for (const a of L.side) {
    const cuts = [...a.doors].sort((x, y) => x - y), runs = []; let t0 = -hd; for (const d of cuts) { runs.push([t0, d - 3.8]); t0 = d + 3.8; } runs.push([t0, hd]);
    for (const [p, q] of runs) {
      if (q - p < 1) continue; const mid = (p + q) / 2, len = q - p;
      for (const [e, y] of [[0, WALK / 2], [.4, WALK]]) { const deep = a.D - e, [x, z] = from(mid, a.g * (hs - deep / 2)); k.at(x, 0, z, ry); k.block('trim', [len, y - .01, deep], { color: C.trim }); k.at(); }
      k.face('floor', (u, w) => { const o = a.g * s.x * v.z - a.g * s.z * v.x > 0 ? u : 1 - u, [x, z] = from(p + o * len, a.g * (hs - a.D + .44 + w * (a.D - .44))); return [x, WALK + .004, z]; }, len, a.D - .44, { cell, color: C.floor, shade: () => 1.06 });
    }
    // A beam along the heads of the pillars, and the realm's cloth between them.
    const row = L.pillars.filter((p) => p.g === a.g), [bx, bz] = from(0, a.g * (hs - a.D + .45)); if (row.length > 1) { k.at(bx, h - .55, bz, ry); k.block(D.pier === 'iron' ? 'metal' : D.pier === 'wood' || D.pier === 'root' ? 'bark' : 'trim', [hd * 2, .55, .6], { color: C.trim }); k.at(); }
  }
  const look = Math.atan2(-s.x, -s.z);
  L.pillars.forEach((p, i) => {
    const y = floorAt(n, p.x, p.z), face = p.g > 0 ? look : look + Math.PI; k.at(p.x, 0, p.z, face); PILLAR[D.pier](k, h, C.trim); drums.push([p.x, p.z, .62, h]);
    if (i % 2 && h > 7) { const w = 1.15, tall = h - 5.2; k.sheet((u, t) => [(u - .5) * w, h - .75 - t * tall, .74 + Math.sin(u * 5 + i) * .05 + Math.sin(t * 3 + i) * .05], w, tall, { key: 'cloth', nu: 8, nv: 8, color: C.cloth }); k.pipe('metal', [[-w / 2 - .1, h - .72, .74], [w / 2 + .1, h - .72, .74]], .035, { color: BRASS }); k.cut('cloth', [[0, -.42], [.3, 0], [0, .42], [-.3, 0]], .02, { at: [0, h - 2 - tall * .25, .84], color: '#e9dcbc' }); }
    k.at(p.x, 3.3 + y * 0, p.z, face); LAMP[D.lampKind](k, D.lamp); k.at();
  });
  for (const l of lamps) if (l.hang) { k.at(l.x, 0, l.z); k.pipe('metal', [[0, 3.55, 0], [0, h - .2, 0]], .018, { color: IRON, seg: 5 }); k.turned('metal', [[.34, 3.2], [.3, 3.32], [.07, 3.5], [0, 3.56]], { color: IRON, seg: 14 }); k.turned('glow', [[0, 3.1], [.1, 3.14], [.13, 3.24], [.07, 3.34]], { color: D.lamp, seg: 10 }); k.at(); }
  if (L.mid) { k.at(r.cx, 0, r.cz, Math.atan2(v.x, v.z)); MID[D.mid](k, L.mid.r, L.mid.h, C, D.lamp); k.at(); }
  if (h > 7) { // an opening in the roof, with the day a long way up
    const y = h + D.arch * Math.min(r.w, r.d) * .24 - .12, q = h > 9 ? 3.2 : 2.1; k.at(r.cx, y, r.cz); k.turned('glow', [[0, 0], [q, 0]], { color: '#c9dcec', seg: 28, shade: () => .8 }); k.hoop('trim', q, .24, { rot: [Math.PI / 2, 0, 0], color: C.trim, turns: 32 }); for (let i = 0; i < 4; i++) k.block('metal', [q * 2, .1, .1], { at: [0, -.12, 0], rot: [0, i * Math.PI / 4, 0], color: IRON }); k.at();
  }
  for (const o of L.things) { k.at(o.x, 0, o.z, o.ry + (k.rnd() - .5) * .7, 1); if (o.k === 2) { rubble(k, low ? 9 : 16, 1.5, C.wall, 'rock'); crate(k, .9, .9, .6, .4); } else THING[D.thing](k); k.at(); drums.push([o.x, o.z, 1.25, 3]); }
}
/** A thing by a wall has its back to it. */
function toward(walls, f) { let best = walls[0], d = 1e9; for (const w of walls) { const q = (f.x - w.x) * w.nx + (f.z - w.z) * w.nz; if (q < d) { d = q; best = w; } } return [best.nx, best.nz]; }

/** The way in, as it stands in the open: a house of the realm's own stone over a stair going down. Built at the origin, facing +z. */
/** The passage past the last step: dark overhead, with the hall's lamps shining up from round the turn. */
function below(k, w, h, z, lamp) {
  k.face('glow', (u, v) => [w * (.5 - u), -.6 + v * h, z], w, h, { cell: .2, color: '#ffffff' });
  const list = k.parts.get('glow'), g = list[list.length - 1], pos = g.attributes.position, col = g.attributes.color;
  for (let i = 0; i < pos.count; i++) { const v = (pos.getY(i) + .6) / h, x = Math.abs(pos.getX(i)) / w * 2, f = .03 + .5 * Math.exp(-3.4 * v) * (1 - .6 * x * x) * Math.max(0, 1 - Math.max(0, v - .75) * 4); col.setXYZ(i, lamp.r * f, lamp.g * f, lamp.b * f); }
}
export function buildPorch(n, name, { low = false } = {}) {
  const D = DRESS[n - 1], M = hallMaterials(D, low), k = new Stage(n * 31, low ? .5 : 1, null), C = D.c, W = 2.5, H = 3.5, L = 4.2;
  for (const s of [-1, 1]) { k.at(s * W, -1.2, -.1); PIER[D.pier](k, H + 1.5, C.trim); k.at(); k.block('wall', [.6, H + 1.2, L], { at: [s * W, -1.2, -L / 2], color: C.wall }); }
  k.block('wall', [W * 2 + .6, H + 1.2, .6], { at: [0, -1.2, -L], color: C.wall });
  k.block('trim', [W * 2 + 1.5, .5, 1.1], { at: [0, H, .1], color: C.trim }); k.cut('wall', [[-W - .5, 0], [W + .5, 0], [0, 1.5]], .7, { at: [0, H + .5, .1], color: C.wall });
  for (const s of [-1, 1]) k.face('ceil', (u, v) => [s * (W + .7) * (s > 0 ? v : 1 - v), H + .5 + 1.55 * (1 - (s > 0 ? v : 1 - v)), .5 - u * (L + 1.1)], L + 1.1, 3.4, { cell: 1, color: C.ceil });
  // The stair: lit from below by the hall's own lamps, so that what is down there shows from the road.
  many(5, (i) => k.block('trim', [W * 2 - .6, .9, .62], { at: [0, -.9 - i * .24, -.3 - i * .6], color: C.trim, shade: () => .9 - i * .12 }));
  k.block('ceil', [W * 2 + .6, .25, L], { at: [0, H, -L / 2], color: C.ceil }); below(k, W * 1.5, H - .7, -L + .355, new THREE.Color(D.lamp)); k.block('soil', [W * 1.5 + .3, H - .5, .03], { at: [0, -.6, -L + .32], color: '#14100d' });
  for (const s of [-1, 1]) { k.at(s * (W + .05), 2.1, .25); LAMP[D.lampKind](k, D.lamp); k.at(); }
  const group = k.meshes(M, { name: `Way into ${name}` }), sign = plate(2.9, .5, low); sign.write([name]); sign.position.set(0, H + .26, .67); group.add(sign);
  return { group, dispose() { group.removeFromParent(); group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); sign.drop(); M.dispose(); } };
}
