import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Group, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, TorusGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const VIEW_DISTANCE = 180;
const HALF_PI = Math.PI / 2;

// Bake each roadside prop into one vertex-coloured draw. All realms reuse the same four props.
function workshop() {
  const pieces = [];
  const transform = new Object3D();
  function add(source, tint, position, rotation = [0, 0, 0]) {
    transform.position.set(...position);
    transform.rotation.set(...rotation);
    transform.updateMatrix();
    source.applyMatrix4(transform.matrix);
    const geometry = source.index ? source.toNonIndexed() : source;
    if (geometry !== source) source.dispose();
    geometry.deleteAttribute('uv');
    const count = geometry.attributes.position.count;
    const rgb = new Color(tint);
    const xyz = geometry.attributes.position;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const x = xyz.getX(i), y = xyz.getY(i), z = xyz.getZ(i);
      const wear = .90 + .08 * Math.sin(x * 7.7 + y * 11.2 + z * 5);
      colors.set([rgb.r * wear, rgb.g * wear, rgb.b * wear], i * 3);
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    pieces.push(geometry);
  }
  function plank(size, position, rotation, tint = 0x785343) {
    add(new BoxGeometry(...size), tint, position, rotation);
  }
  function finish() {
    const merged = mergeGeometries(pieces);
    pieces.forEach(g => g.dispose());
    pieces.length = 0;
    merged.computeBoundingSphere();
    return merged;
  }

  // A cart abandoned mid-evacuation, with exposed spokes, a torn cover and loose cargo.
  for (const x of [-1, 1]) {
    add(new TorusGeometry(.86, .088, 5, 20), 0x454140, [x, .87, .25], [0, HALF_PI, 0]);
    for (let i = 0; i < 5; i++) plank([.09, 1.64, .07], [x, .87, .25], [Math.PI * i / 5, 0, 0]);
    add(new CylinderGeometry(.19, .19, .28, 8), 0x645448, [x, .87, .25], [0, 0, HALF_PI]);
    plank([.10, .12, 3.2], [x * .63, .59, 2.14], [.21, 0, 0]);
    for (let i = 0; i < 2; i++) plank([.1, .19, 2.96], [x * .88, 1.24 + i * .24, 0], [0, 0, 0]);
  }
  for (let i = 0; i < 7; i++) plank([1.78, .13, .39], [0, .97, -1.24 + .41 * i], [0, 0, 0]);
  for (const z of [-1.1, .40]) {
    for (const x of [-.72, .72]) plank([.08, 1.29, .08], [x, 1.65, z], [0, 0, 0]);
  }
  const cover = new PlaneGeometry(1.85, 1.85, 12, 7);
  cover.rotateX(-HALF_PI);
  const cp = cover.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), z = cp.getZ(i);
    cp.setY(i, .53 * (1 - x * x) + .045 * Math.cos(z * 12) - .33 * Math.max(0, x + z - .65));
  }
  cover.computeVertexNormals();
  add(cover, 0xc5a785, [0, 2.12, -.42]);
  plank([1.35, .52, .70], [0, 1.27, .92], [0, .10, 0], 0x54423b);
  for (const x of [-.39, .39]) {
    plank([.062, .54, .72], [x, 1.27, .92], [0, .10, 0], 0x927c60);
  }
  for (const x of [-1, 1]) {
    for (const z of [-1.13, .85]) plank([.06, .73, .08], [x * .948, 1.31, z], [0, 0, 0], 0x594f43);
  }
  const cart = finish();

  // A split waypost still carries the field standard. The hems are cut into unequal tails.
  plank([.18, 4.15, .2], [0, 2.0, 0], [0, 0, -.05]);
  plank([2.32, .12, .14], [.87, 3.88, 0], [0, 0, -.07]);
  const cloth = new PlaneGeometry(1.43, 2.07, 12, 9);
  const pos = cloth.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), fall = (1.035 - y) / 2.07;
    pos.setXYZ(i, x + .23 * fall, y + fall ** 4 * (.42 * Math.abs(Math.sin(x * 7.1))), .18 * fall * Math.sin(5.2 * x + fall));
  }
  cloth.computeVertexNormals();
  // Paint the border and a split-diamond insignia into the same folded fabric.
  const clothStart = pieces.length;
  add(cloth, 0x973f33, [1.04, 2.78, .09]);
  const flag = pieces[clothStart], points = flag.attributes.position, ink = flag.attributes.color;
  const ochre = new Color(0xe2b988);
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
    add(new RoundedBoxGeometry(width, 1.02, depth, 1, .10), i % 2 ? 0x494856 : 0x5f5c65, [x, y, 0], tilt);
    // Fluted bronze insets run up both faces of the stone archivolt.
    for (const face of [-1, 1]) {
      for (const offset of [-.37, .37]) {
        const dx = offset * width;
        const dz = face * depth * .50;
        plank([.085, .70, .07], [x + dx * Math.cos(tilt[2]) + dz * Math.sin(tilt[1]), y + dx * Math.sin(tilt[2]), dz - dx * Math.sin(tilt[1])],
          tilt, 0xb08c60);
      }
    }
    if (i === 2 || i === 5) plank([1.62 - .53 * t, .18, 1.55], [x, y, 0], [0, 0, -angle * .81], 0x997950);
  }
  plank([2.22, .45, 1.96], [0, .18, 0], [0, .06, 0], 0x383542);
  const rib = finish();

  // A narrow jagged ribbon and its lateral split read as torn space even without bloom.
  const vertices = [];
  const path = [[-.04, .3, .05], [-.35, 1.55, .14], [.18, 2.87, .24], [-.1, 3.75, .19], [.68, 5.23, .06], [.51, 6.28, 0]];
  function ribbon(nodes) {
    for (let i = 1; i < nodes.length; i++) {
      const [x0, y0, w0] = nodes[i - 1], [x1, y1, w1] = nodes[i];
      vertices.push(x0-w0,y0,0, x0+w0,y0,0, x1-w1,y1,0, x1-w1,y1,0, x0+w0,y0,0, x1+w1,y1,0);
    }
  }
  ribbon(path); ribbon([[.1, 2.83, .08], [1.02, 3.33, .05], [1.41, 4.32, 0]]);
  const seam = new BufferGeometry();
  seam.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  seam.computeVertexNormals();
  return { cart, standard, rib, seam };
}

export function initStoryScenery(ctx) {
  const shapes = workshop();
  const surface = new MeshStandardMaterial({ vertexColors: true, roughness: .88, side: DoubleSide });
  const light = new MeshStandardMaterial({ color: 0xffe8d1, emissive: 0xfc886c, emissiveIntensity: 1, side: DoubleSide });
  let sites = [], time = 0;
  function place(group, geo, dx, dz, turn, scale = 1, mat = surface) {
    const mesh = new Mesh(geo, mat);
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
    group.name = site.kind === 'ambush' ? 'Broken Ward evacuation column' : 'Fracture Breach vault';
    group.position.set(site.x, 0, site.z);
    if (site.kind === 'ambush') {
      place(group, shapes.cart, -5.6, 2.6, -.55);
      place(group, shapes.standard, 5.4, -3.1, -.32);
    } else {
      place(group, shapes.rib, -4.8, -4, .12);
      place(group, shapes.rib, 4.8, -4, 2.96, .78);
      site.seam = place(group, shapes.seam, -.30, -4.05, 0, 1, light);
    }
    ctx.scene.add(group);
    return group;
  }
  function clear() {
    for (const site of sites) site.group?.removeFromParent();
    sites = [];
  }
  const offWelcome = ctx.bus.on('net:welcome', ({ world }) => {
    clear();
    sites = (world?.storySites ?? []).filter(({ kind, x, z }) =>
      (kind === 'ambush' || kind === 'breach') && Number.isFinite(x) && Number.isFinite(z)
    ).map(({ kind, x, z }) => ({ kind, x, z }));
  });
  const offUpdate = ctx.addUpdate((dt) => {
    const player = ctx.actors?.player?.position;
    time += Math.min(dt, .1);
    light.emissiveIntensity = 1.2 + .17 * Math.sin(time * 1.8) + .08 * Math.sin(time * 4.7);
    for (const site of sites) {
      const visible = !!player && Math.hypot(player.x - site.x, player.z - site.z) < VIEW_DISTANCE;
      if (!site.group && visible) site.group = build(site);
      if (site.group) site.group.visible = visible;
      if (visible && site.seam) site.seam.rotation.y = Math.atan2(player.x - site.x + .30, player.z - site.z + 4.05);
    }
  }, 57);
  return { dispose() {
    offWelcome(); offUpdate(); clear();
    for (const resource of [...Object.values(shapes), surface, light]) resource.dispose();
  } };
}
