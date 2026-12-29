import { buildWitnessWing } from './witnessCourt.js';
import { fractureLight } from './fractureLight.js';
import { stuffOf } from './districtFinish.js';
import {
  Color, CylinderGeometry, Float32BufferAttribute, Group, LatheGeometry, Mesh, Object3D, PlaneGeometry, TorusGeometry, Vector2,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const VIEW_DISTANCE = 180;
const COURT_DISTANCE = 95;

// Only the hero's home rift can be resolved. A saved campaign can rejoin
// during the second chapter or after returning to the side-quest chain.
function homeSealed(quests, you) {
  if (you?.actOneComplete) return !quests?.has(`chain-${you.oath}-7`);
  if (!quests?.size) return false;
  for (const q of quests.values()) {
    if (q.chapter && !q.done) return q.storyTotal === 2 || q.storyStep >= 4;
  }
  return true;
}
const HALF_PI = Math.PI / 2;

const STUFFS = ['wood', 'metal', 'iron', 'cloth', 'stone', 'paper'];

// UVs in metres with V along the piece, so that grain and weave follow it.
function lay(g, size) {
  const kind = g.type, { position: p, normal: n, uv } = g.attributes;
  if (size) {
    const l = size.indexOf(Math.max(...size)), [a, b] = [0, 1, 2].filter((i) => i !== l), at = (o, i, k) => o.array[i * 3 + k], shift = (size[0] * 7.3 + size[1] * 3.1 + size[2] * 5.7) % 9;
    for (let i = 0; i < p.count; i++) { const end = Math.abs(at(n, i, l)) > .7, side = Math.abs(at(n, i, a)) > .7; uv.setXY(i, (end || !side ? at(p, i, a) : at(p, i, b)) + shift, (end ? at(p, i, b) * .2 : at(p, i, l)) + shift); }
  } else {
    const o = g.parameters ?? {}, [w, h] = kind === 'TorusGeometry' ? [o.tube * 6.28, o.radius * 6.28] : kind === 'CylinderGeometry' ? [(o.radiusTop + o.radiusBottom) * 3.14, o.height] : kind === 'PlaneGeometry' ? [o.width, o.height] : [1, 1];
    for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = uv.getY(i); if (kind === 'TorusGeometry') uv.setXY(i, v * w, u * h); else uv.setXY(i, u * w, v * h); }
  }
}

// Bake each roadside prop into one mesh: colour and wear in the vertices, one material for each stuff. All realms share them.
function workshop() {
  const pieces = [];
  const transform = new Object3D();
  function add(source, tint, position, rotation = [0, 0, 0], stuff = 'wood', size) {
    lay(source, size);
    transform.position.set(...position);
    transform.rotation.set(...rotation);
    transform.updateMatrix();
    source.applyMatrix4(transform.matrix);
    const xyz = source.attributes.position, count = xyz.count;
    if (!source.index) source.setIndex([...Array(count).keys()]);
    const rgb = new Color(tint);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const x = xyz.getX(i), y = xyz.getY(i), z = xyz.getZ(i);
      // Weather, and the damp that climbs from the ground.
      const wear = (.90 + .08 * Math.sin(x * 7.7 + y * 11.2 + z * 5)) * (.72 + .28 * Math.min(1, Math.max(0, y + .1) / .7));
      colors.set([rgb.r * wear, rgb.g * wear, rgb.b * wear], i * 3);
    }
    source.setAttribute('color', new Float32BufferAttribute(colors, 3));
    source.userData = { stuff };
    pieces.push(source);
    return source;
  }
  function plank(size, position, rotation, tint = 0x785343, stuff = 'wood') {
    return add(new RoundedBoxGeometry(...size, 2, Math.min(.03, Math.min(...size) * .28)), tint, position, rotation, stuff, size);
  }
  function finish() {
    const used = STUFFS.filter((s) => pieces.some((g) => g.userData.stuff === s));
    const bodies = used.map((s) => mergeGeometries(pieces.filter((g) => g.userData.stuff === s)));
    pieces.forEach(g => g.dispose());
    pieces.length = 0;
    const merged = mergeGeometries(bodies, true); bodies.forEach((g) => g.dispose());
    merged.userData = { stuffs: used };
    merged.computeBoundingSphere();
    return merged;
  }

  // A cart abandoned mid-evacuation, with exposed spokes, a torn cover and loose cargo.
  for (const x of [-1, 1]) {
    add(new TorusGeometry(.82, .082, 10, 56), 0x6a4c39, [x, .87, .25], [0, HALF_PI, 0]);
    add(new CylinderGeometry(.915, .915, .1, 56, 1, true), 0x4c4845, [x, .87, .25], [0, 0, HALF_PI], 'iron');
    for (let i = 0; i < 5; i++) plank([.09, 1.64, .07], [x, .87, .25], [Math.PI * i / 5, 0, 0]);
    add(new CylinderGeometry(.15, .19, .34, 20), 0x6b4d3a, [x, .87, .25], [0, 0, HALF_PI]);
    for (const dx of [-.12, .12]) add(new CylinderGeometry(.195, .195, .05, 20), 0x4c4845, [x + dx, .87, .25], [0, 0, HALF_PI], 'iron');
    plank([.10, .12, 3.2], [x * .63, .59, 2.14], [.21, 0, 0]);
    for (let i = 0; i < 2; i++) plank([.1, .19, 2.96], [x * .88, 1.24 + i * .24, 0], [0, 0, 0]);
  }
  add(new CylinderGeometry(.06, .06, 2.1, 12), 0x4c4845, [0, .87, .25], [0, 0, HALF_PI], 'iron');
  for (let i = 0; i < 7; i++) plank([1.78, .13, .39], [0, .97, -1.24 + .41 * i], [0, 0, 0]);
  for (const z of [-1.1, .40]) {
    for (const x of [-.72, .72]) plank([.08, 1.29, .08], [x, 1.65, z], [0, 0, 0]);
  }
  const cover = new PlaneGeometry(1.85, 1.85, 48, 40);
  cover.rotateX(-HALF_PI);
  const cp = cover.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), z = cp.getZ(i);
    // Slack between the hoops, drawn tight over them, and torn away at one corner.
    cp.setY(i, .53 * (1 - x * x) + .05 * Math.cos(z * 8.2) * (1 - .5 * x * x) + .012 * Math.sin(x * 19 + z * 23) + .01 * Math.sin(x * 41 - z * 13) - .33 * Math.max(0, x + z - .65) * (1 + .5 * Math.sin(z * 31)));
  }
  cover.computeVertexNormals();
  add(cover, 0xb7a084, [0, 2.12, -.42], undefined, 'cloth');
  for (const z of [-1.18, -.42, .36]) add(new TorusGeometry(.93, .022, 8, 24, Math.PI), 0x5f4636, [0, 1.72, z]);
  plank([1.35, .52, .70], [0, 1.27, .92], [0, .10, 0], 0x54423b);
  for (const x of [-.39, .39]) {
    plank([.062, .54, .72], [x, 1.27, .92], [0, .10, 0], 0x77706a, 'iron');
  }
  for (const x of [-1, 1]) {
    for (const z of [-1.13, .85]) plank([.06, .73, .08], [x * .948, 1.31, z], [0, 0, 0], 0x55504c, 'iron');
  }
  const cart = finish();

  // A split waypost still carries the field standard. The hems are cut into unequal tails.
  add(new CylinderGeometry(.075, .11, 4.15, 18), 0x6b4a37, [0, 2.0, 0], [0, 0, -.05]);
  for (const y of [1.2, 2.6, 3.86]) add(new CylinderGeometry(.112 - y * .007, .114 - y * .007, .09, 18), 0xa98148, [(y - 2) * .05, y, 0], [0, 0, -.05], 'metal');
  add(new LatheGeometry([[0, .42], [.03, .3], [.075, .12], [.05, .03], [.085, 0], [0, 0]].map(([x, y]) => new Vector2(x, y)), 18), 0xa98148, [.104, 4.07, 0], [0, 0, -.05], 'metal');
  add(new CylinderGeometry(.045, .055, 2.32, 14), 0x6b4a37, [.87, 3.88, 0], [0, 0, HALF_PI - .07]);
  const cloth = new PlaneGeometry(1.43, 2.07, 64, 88);
  const pos = cloth.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), fall = (1.035 - y) / 2.07;
    pos.setXYZ(i, x + .23 * fall, y + fall ** 4 * (.42 * Math.abs(Math.sin(x * 7.1))), .18 * fall * Math.sin(5.2 * x + fall) + .035 * (.25 + fall) * Math.sin(17 * x + 3 * fall));
  }
  cloth.computeVertexNormals();
  // Paint the border and a split-diamond insignia into the same folded fabric.
  const clothStart = pieces.length;
  add(cloth, 0x7e3229, [1.04, 2.78, .09], undefined, 'cloth');
  const flag = pieces[clothStart], points = flag.attributes.position, ink = flag.attributes.color;
  const ochre = new Color(0xc79a5e);
  for (let i = 0; i < points.count; i++) {
    const fall = (3.815 - points.getY(i)) / 2.07;
    const x = points.getX(i) - 1.04 - .23 * fall;
    const y = points.getY(i) - 2.90;
    const lozenge = Math.abs(x) + Math.abs(y) * .62;
    if (Math.abs(x) > .57 || (lozenge > .23 && lozenge < .37) || (Math.abs(x) < .12 && y > -.46 && y < .46)) {
      ink.setXYZ(i, ochre.r, ochre.g, ochre.b);
    }
  }
  const standard = finish();

  // Two incomplete vault ribs frame the rupture. Blocks taper and shear toward the missing keystone.
  for (let i = 0; i < 8; i++) {
    const t = i / 8;
    const angle = t * 1.14;
    const x = 5.1 * (1 - Math.cos(angle));
    const y = .52 + 7.1 * Math.sin(angle);
    const width = 1.53 - .55 * t, depth = 1.50 - .4 * t;
    const tilt = [0, .025 * i, -angle * .81];
    const block = new RoundedBoxGeometry(width, 1.02, depth, 7, .10), bp = block.attributes.position, bn = block.attributes.normal;
    // Dressed once, weathered since: faces out of true, corners knocked off.
    for (let k = 0; k < bp.count; k++) { const a = bp.getX(k), b = bp.getY(k), c = bp.getZ(k), corner = Math.max(0, Math.abs(a / width) + Math.abs(b / 1.02) + Math.abs(c / depth) - 1.2), d = .022 * Math.sin(a * 5.1 + i * 2.3) * Math.sin(b * 6.3 + i) * Math.cos(c * 4.7 + i * 1.7) - corner * (.12 + .3 * Math.max(0, Math.sin(a * 3 + b * 4 + c * 5 + i * 1.9)));
      bp.setXYZ(k, a + bn.getX(k) * d, b + bn.getY(k) * d, c + bn.getZ(k) * d); }
    add(block, i % 2 ? 0x6a6872 : 0x7d7981, [x, y, 0], tilt, 'stone', [width, 1.02, depth]);
    // Fluted bronze insets run up both faces of the stone archivolt.
    for (const face of [-1, 1]) {
      for (const offset of [-.37, .37]) {
        const dx = offset * width;
        const dz = face * depth * .50;
        plank([.085, .70, .07], [x + dx * Math.cos(tilt[2]) + dz * Math.sin(tilt[1]), y + dx * Math.sin(tilt[2]), dz - dx * Math.sin(tilt[1])],
          tilt, 0xa07a48, 'metal');
      }
    }
    if (i === 2 || i === 5) plank([1.62 - .53 * t, .18, 1.55], [x, y, 0], [0, 0, -angle * .81], 0x94703f, 'metal');
  }
  add(new RoundedBoxGeometry(2.22, .45, 1.96, 3, .07), 0x5c5964, [0, .18, 0], [0, .06, 0], 'stone', [2.22, .45, 1.96]);
  const rib = finish();

  const seam = new PlaneGeometry(4.2, 7.5, 2, 8);
  seam.translate(0, 3.75, 0);
  return { shapes: { cart, standard, rib, seam },
    wing: (id, side) => buildWitnessWing(id, side, { add, plank, finish }) };
}

function nearestCourt(sanctuaries, point) {
  let nearest, min = Infinity;
  for (const sanctuary of sanctuaries) {
    if (!sanctuary.center) continue;
    const distance = Math.hypot(point.x - sanctuary.center[0], point.z - sanctuary.center[1]);
    if (distance < min) { nearest = sanctuary; min = distance; }
  }
  return nearest;
}

export function initStoryScenery(ctx) {
  const { shapes, wing } = workshop();
  const surface = Object.fromEntries(STUFFS.map((name) => [name, stuffOf(name)]));
  const light = fractureLight();
  let home;
  let sites = [], time = 0;
  function place(group, geo, dx, dz, turn, scale = 1, mat = surface) {
    const mesh = new Mesh(geo, mat === surface ? geo.userData.stuffs.map((name) => surface[name]) : mat);
    mesh.position.set(dx, ctx.world.heightAt(group.position.x + dx, group.position.z + dz), dz);
    mesh.rotation.y = turn;
    mesh.scale.setScalar(scale);
    mesh.receiveShadow = mat === surface;
    mesh.castShadow = mesh.receiveShadow && ctx.quality?.name !== 'low';
    group.add(mesh);
    return mesh;
  }
  function build(site) {
    const group = new Group();
    group.position.set(site.x, 0, site.z);
    const yaw = site.yaw;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    function local(shape, x, z, turn = 0, scale = 1, material = surface) {
      return place(group, shape, c*x + s*z, c*z - s*x, yaw + turn, scale, material);
    }
    if (site.kind === 'witness') {
      group.name = 'Portable archive · ' + site.oath;
      for (const side of [-1, 1]) {
        const panel = local(wing(site.oath, side), side * 2.75, 1.2, side * .21);
        if (ctx.world.groundAt) panel.position.y = ctx.world.groundAt(
          group.position.x + panel.position.x, group.position.z + panel.position.z, site.y);
      }
    } else if (site.kind === 'ambush') {
      group.name = 'Broken Ward evacuation column';
      local(shapes.cart, -5.6, 2.6, -.55);
      local(shapes.standard, 5.4, -3.1, -.32);
    } else {
      group.name = 'Fracture Breach vault';
      local(shapes.rib, -4.8, 4, .12);
      local(shapes.rib, 4.8, 4, 2.96, .78);
      site.seam = local(shapes.seam, 0, 4.05, 0, 1, light);
    }
    ctx.scene.add(group);
    return group;
  }
  function release(site) {
    if (!site.group) return;
    site.group.removeFromParent();
    if (site.kind === 'witness') for (const panel of site.group.children) panel.geometry.dispose();
    site.group = site.seam = null;
  }
  function clear() {
    for (const site of sites) release(site);
    sites = [];
  }
  const offWelcome = ctx.bus.on('net:welcome', ({ world, you }) => {
    clear();
    home = you?.oath ?? ctx.character?.oath;
    const courts = world?.sanctuaries ?? [];
    sites = (world?.storySites ?? []).filter(({ kind, x, z }) =>
      (kind === 'ambush' || kind === 'breach') && Number.isFinite(x) && Number.isFinite(z)
    ).map(({ kind, x, z }) => {
      const court = nearestCourt(courts, { x, z });
      const yaw = court ? Math.atan2(x - court.center[0], z - court.center[1]) : 0;
      return { kind, x, z, yaw, oath: court?.oathId };
    });
    if (!sites.length) return;
    for (const court of courts) {
      const npc = court.npcs?.find(n => n.role === 'chronicler');
      if (!npc || !court.spawn || !Number.isFinite(npc.x) || !Number.isFinite(npc.z)) continue;
      const yaw = Math.atan2(npc.x - court.spawn.x, npc.z - court.spawn.z);
      const site = { kind: 'witness', x: npc.x, z: npc.z, y: npc.y, yaw, oath: court.oathId };
      sites.push(site);
      // Arrival plays while the offline simulation is paused.
      if (you && Math.hypot(you.x - site.x, you.z - site.z) < COURT_DISTANCE) site.group = build(site);
    }
  });
  const offUpdate = ctx.addUpdate((dt) => {
    const player = ctx.actors?.player?.position;
    const still = ctx.actors?.orbit?.reducedMotion;
    if (!still) time += Math.min(dt, .1);
    light.uniforms.clock.value = time;
    for (const site of sites) {
      const d2 = player ? (player.x - site.x) ** 2 + (player.z - site.z) ** 2 : Infinity;
      const range = site.kind === 'witness' ? COURT_DISTANCE : VIEW_DISTANCE;
      const visible = d2 < range * range;
      if (!site.group && visible) site.group = build(site);
      if (site.group) site.group.visible = visible;
      if (site.kind === 'witness' && d2 > 130 * 130) release(site);
      if (visible && site.seam) {
        const seam = site.seam;
        const closed = home && site.oath === home && homeSealed(ctx.ui?.state?.quests, ctx.ui?.state?.you);
        const amount = closed ? 0 : 1;
        if (site.open == null || still || !closed) site.open = amount;
        else site.open = Math.max(0, site.open - dt * .82);
        seam.visible = site.open > 0;
        seam.scale.set(site.open ** 2, Math.sqrt(site.open), 1);
        seam.rotation.y = Math.atan2(player.x - site.x - seam.position.x, player.z - site.z - seam.position.z);
      }
    }
  }, 57);
  return { dispose() {
    offWelcome(); offUpdate(); clear();
    for (const resource of [...Object.values(shapes), ...Object.values(surface), light]) resource.dispose();
  } };
}
