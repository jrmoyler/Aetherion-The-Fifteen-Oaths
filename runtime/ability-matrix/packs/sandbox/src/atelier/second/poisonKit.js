import {
  CatmullRomCurve3, CircleGeometry, ConeGeometry, Float32BufferAttribute, Group, LatheGeometry, Mesh,
  SphereGeometry, Vector2, Vector3, BufferGeometry, Quaternion
} from 'three';

// Cast-local toxic vocabulary for the Atelier poison casts: tapered fangs, hanging
// beads of venom, boiling pools whose bubbles swell and burst, and thorn spines.
// Every helper takes the materials of workshop.palette('poison', ...) so the
// lit varnish, the dark deep tone and the pale venom highlight stay one ramp.

const TAU = Math.PI * 2;
const smooth = (u) => u * u * (3 - 2 * u);
const clamp = (u) => Math.max(0, Math.min(1, u));
const unit = new Vector3(0, 1, 0), dir = new Vector3(), quat = new Quaternion();

// A swept tube whose radius falls from r0 at the base to r1 at the tip.
export function taper(parent, m, path, r0, r1, { radial = 8, steps = 22, power = 1 } = {}) {
  const curve = new CatmullRomCurve3(path.map((p) => new Vector3(...p)));
  const frames = curve.computeFrenetFrames(steps, false);
  const positions = [], index = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, p = curve.getPointAt(u), n = frames.normals[i], b = frames.binormals[i];
    const r = r1 + (r0 - r1) * Math.pow(1 - u, power);
    for (let j = 0; j <= radial; j++) {
      const a = j / radial * TAU, c = Math.cos(a) * r, s = Math.sin(a) * r;
      positions.push(p.x + n.x * c + b.x * s, p.y + n.y * c + b.y * s, p.z + n.z * c + b.z * s);
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, m);
  parent.add(mesh);
  return mesh;
}

// A bead of venom: round belly at the bottom, a thin neck rising to the tip.
export function teardrop(parent, m, r) {
  const pts = [[0, -1], [.4, -.93], [.73, -.58], [.82, -.12], [.62, .38], [.33, .92], [.11, 1.65], [0, 2.1]]
    .map(([x, y]) => new Vector2(x * r, y * r));
  const mesh = new Mesh(new LatheGeometry(pts, 12), m);
  parent.add(mesh);
  return mesh;
}

// A cone spine standing on a surface point, pointing along `normal`.
export function spine(parent, m, x, y, z, nx, ny, nz, length = .38, radius = .085) {
  const mesh = new Mesh(new ConeGeometry(radius, length, 6), m);
  dir.set(nx, ny, nz).normalize();
  quat.setFromUnitVectors(unit, dir);
  mesh.quaternion.copy(quat);
  mesh.position.set(x + dir.x * length * .42, y + dir.y * length * .42, z + dir.z * length * .42);
  parent.add(mesh);
  return mesh;
}

const bubbleGeometry = new SphereGeometry(1, 12, 8);
let seedState = 1;
function rand() { seedState = (seedState * 16807) % 2147483647; return (seedState - 1) / 2147483646; }

// A wobbly-edged glossy puddle with a crop of bubbles. drawPool() swells each
// bubble to its size and bursts it, so the surface keeps boiling while it lingers.
export function bubblePool(parent, m, { count = 9, radius = .8, seed = 1, height = .012 } = {}) {
  seedState = 1 + seed * 977;
  const group = new Group();
  parent.add(group);
  const geometry = new CircleGeometry(1, 30);
  const p = geometry.attributes.position;
  for (let i = 1; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + .17 * Math.sin(a * 3 + seed) + .09 * Math.sin(a * 7 + seed * 2.3);
    p.setXY(i, p.getX(i) * k, p.getY(i) * k);
  }
  const disc = new Mesh(geometry, m[0]);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = height;
  group.add(disc);
  const rim = new Mesh(geometry, m[1]);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = height - .004;
  group.add(rim);
  const bubbles = [];
  for (let i = 0; i < count; i++) {
    const r = radius * Math.sqrt(rand()) * .82, a = rand() * TAU;
    const mesh = new Mesh(bubbleGeometry, m[i % 3 === 0 ? 2 : 1]);
    group.add(mesh);
    bubbles.push({ mesh, x: r * Math.cos(a), z: r * Math.sin(a), size: radius * (.13 + .17 * rand()), rate: .55 + .6 * rand(), off: rand() });
  }
  return { group, disc, rim, bubbles, radius };
}

export function drawPool(pool, open, time) {
  const { group, disc, rim, bubbles, radius } = pool;
  group.visible = open > .006;
  if (!group.visible) return;
  disc.scale.set(radius * open, radius * open, 1);
  rim.scale.set(radius * open * 1.12, radius * open * 1.12, 1);
  for (const b of bubbles) {
    const cycle = (time * b.rate + b.off) % 1;
    const swell = smooth(clamp(cycle / .78)) * (cycle > .86 ? 0 : 1) * open;
    const s = Math.max(.0008, b.size * swell);
    b.mesh.visible = swell > .01;
    b.mesh.position.set(b.x * open, disc.position.y + s * .62, b.z * open);
    b.mesh.scale.set(s, s * .86, s);
  }
}
