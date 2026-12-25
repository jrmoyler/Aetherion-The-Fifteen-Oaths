// Secondary cloth on the existing bind surface. The six cylinders below are
// simulation coordinates only. No substitute meshes, textures or animations.
// Warp and weft links run down and around each animated body segment. The rig
// supplies the large motion, so link strain is limited relative to its pose
// (a bending elbow is not a stretched cloth spring).
import { BufferAttribute, Matrix3, Matrix4, MeshDepthMaterial, RGBADepthPacking, Vector3 } from 'three';
import { clamp, smooth } from './sheets/kernel.js';
import { foldLight } from './foldLight.js';

const COLS = 4, ROWS = 5, HEM = 5, N = COLS * ROWS * (HEM + 1);
const STEP = 1 / 60;
const TAILOR = new WeakMap();
const JOINTS = [
  ['neck', 'spine1', 'hips'],
  ['upperarmL', 'forearmL', 'handL'], ['upperarmR', 'forearmR', 'handR'],
  ['thighL', 'shinL', 'footL'], ['thighR', 'shinR', 'footR'],
  ['hips', 'hips', 'hips'],
];
const boneName = name => name.replace(/[.]/g, '').replace('_twist', '');
const region = name => /^(robe|panel)_/.test(name) ? HEM
  : /^cuff[LR]_/.test(name) ? (name.startsWith('cuffL') ? 1 : 2)
  : /^(upperarm|forearm)[LR]$/.test(name) ? (name.endsWith('L') ? 1 : 2)
  : /^(thigh|shin)[LR]$/.test(name) ? (name.endsWith('L') ? 3 : 4)
  : /^(hips|spine[12]?|shoulder[LR])$/.test(name) ? 0 : -1;

function measure(mesh) {
  const { bones, boneInverses } = mesh.skeleton;
  const inv = mesh.bindMatrix.clone().invert(), joints = {}, ids = {};
  for (let i = 0; i < bones.length; i++) {
    const name = bones[i].name.replace(/[.]/g, '');
    ids[name] = i;
    joints[name] = new Vector3().setFromMatrixPosition(boneInverses[i].clone().invert().premultiply(inv));
  }
  if (JOINTS.flat().some(name => !joints[name])) return;
  const chains = JOINTS.map((names, panel) => {
    const p = names.map(name => joints[name]);
    if (panel === HEM) {
      p[2] = new Vector3(0, joints.footL.y, joints.hips.z);
      p[1] = p[0].clone().lerp(p[2], .5);
    }
    return [0, 1].map(k => {
      const start = p[k], dir = p[k+1].clone().sub(start), length = dir.length();
      dir.normalize();
      const front = new Vector3(0, 0, 1).addScaledVector(dir, -dir.z).normalize();
      const side = new Vector3().crossVectors(dir, front).negate();
      const bone = ids[panel === 0 && k === 0 ? 'spine2' : names[k]];
      return { start, dir, length, side, front, bone };
    });
  });
  if (chains.flat().some(s => !(s.length > .01))) return;
  return chains;
}

// Fit once per cached geometry. Existing vertex positions, colours, UV islands,
// indices, normals and skin weights are read only. Duplicate seam vertices use
// the same cylindrical coordinates, independent of UVs and split normals.
function fit(mesh, chains) {
  const g = mesh.geometry;
  if (TAILOR.has(g)) return TAILOR.get(g);
  const { position, skinIndex, skinWeight, hg, sm, fd } = g.attributes;
  const n = position.count, uv = new Float32Array(n * 2), out = new Int16Array(n * 3);
  const owners = mesh.skeleton.bones.map(b => region(boneName(b.name)));
  const cuffs = mesh.skeleton.bones.map(b => /^cuff[LR]_/.test(b.name));
  const counts = JOINTS.map(() => 0);
  const p = new Vector3(), v = new Vector3(), radial = new Vector3(), shares = new Float32Array(counts.length);
  for (let i = 0; i < n; i++) {
    const hanging = hg && Math.abs(hg.getX(i)) + Math.abs(hg.getZ(i)) > .001;
    // Sheet residents have an explicit material kind and fold coordinates.
    // Keep rigid fixtures fixed. Sewn piping on hanging panels travels with its lining.
    if (sm && !hanging && (sm.getZ(i) !== 0 || !fd?.getW(i))) continue;
    shares.fill(0);
    let panel = 0, soft = 0, cuff = 0;
    for (let j = 0; j < 4; j++) {
      const bone = skinIndex.getComponent(i, j), id = owners[bone];
      if (!(id >= 0)) continue;
      const w = skinWeight.getComponent(i, j);
      soft += w; shares[id] += w;
      if (cuffs[bone]) cuff += w;
      if (shares[id] > shares[panel]) panel = id;
    }
    if (soft <= .62) continue;
    if (hanging) panel = HEM;
    p.fromBufferAttribute(position, i);
    const chain = chains[panel];
    let t = 0, best = Infinity;
    for (let j = 0; j < 2; j++) {
      const { start, dir, length } = chain[j];
      v.subVectors(p, start);
      const u = clamp(v.dot(dir) / length, 0, 1);
      v.addScaledVector(dir, -length * u);
      if (v.lengthSq() < best) { best = v.lengthSq(); t = (j + u) * .5; radial.copy(v); }
    }
    const s = chain[t < .5 ? 0 : 1];
    radial.addScaledVector(s.dir, -radial.dot(s.dir));
    const radius = radial.length();
    const sleeve = panel === 1 || panel === 2;
    const looseness = panel === HEM ? 1 : panel === 0 ? .38 :
      smooth(sleeve ? .035 : .05, sleeve ? .106 : .125, radius);
    let strength = smooth(.62, .98, soft) * smooth(0, .16, t) * smooth(.004, .028, radius);
    if (panel !== HEM) {
      // Taper to cuffs and boots and suppress transitions between joint families.
      const bell = sleeve ? Math.max(cuff, smooth(.078, .12, radius)) : 0;
      strength *= Math.max(bell, smooth(1, .79, t)) * smooth(.5, .88, shares[panel]) * (.25 + .68 * looseness);
      if (!panel) strength *= smooth(.025, .095, Math.abs(p.y - chain[1].start.y + .65 * chain[1].length));
    } else strength *= (.46 + .54 * t) * (hanging ? 1 : smooth(.45, .85, shares[panel]));
    if (!(strength > .001)) continue;
    radial.normalize();
    const angle = Math.atan2(radial.dot(s.side), radial.dot(s.front));
    uv[2*i] = Math.min(COLS - 1e-5, ((angle / (2*Math.PI) + 1) % 1) * COLS);
    uv[2*i+1] = panel * ROWS + Math.min(ROWS - 1.001, t * (ROWS - 1));
    radial.multiplyScalar(32767 * strength).toArray(out, i*3);
    counts[panel]++;
  }
  if (!counts.some(Boolean)) return;
  g.setAttribute('gdUv', new BufferAttribute(uv, 2));
  g.setAttribute('gdOut', new BufferAttribute(out, 3, true));
  TAILOR.set(g, counts);
  return counts;
}

// Bilinear lookup wraps at the seam. Clamp inward displacement against the
// animated garment envelope. Tangential slip is kept small on fitted pieces.
// Run before stock skinning so the existing sleeve/leg clearance pass still
// has the last word. Colour and shadow passes share one physical state.
const SAMPLE = /* glsl */`
  float gdWeight = length(gdOut);
  vec3 gdOffset = vec3(0.);
  if (gdWeight > .001 && gdActive > .0) {
    ivec2 cell = ivec2(gdUv);
    int a = cell.y * 4 + cell.x, b = cell.x == 3 ? a - 3 : a + 1;
    vec2 f = fract(gdUv);
    vec3 slip = mix(mix(gdCage[a], gdCage[b], f.x), mix(gdCage[a+4], gdCage[b+4], f.x), f.y);
    vec3 outDir = gdOut / gdWeight;
    float normalShift = dot(slip, outDir);
    gdOffset = gdActive * gdWeight * (outDir * max(0., normalShift) + (slip - outDir * normalShift) * .38);
    transformed += gdOffset;
  }
  gdRest = position;
  vGd = vec2(gdWeight, length(gdOffset));
`;
function connect(material, state, active, compact) {
  const prior = material.onBeforeCompile, key = material.customProgramCacheKey;
  const hook = (shader, renderer) => {
    prior.call(material, shader, renderer);
    shader.uniforms.gdCage = state;
    shader.uniforms.gdActive = active;
    shader.vertexShader = `attribute vec3 gdOut; attribute vec2 gdUv;
uniform vec3 gdCage[${N}]; uniform float gdActive; varying vec2 vGd; varying vec3 gdRest;
` + shader.vertexShader.replace('#include <skinning_vertex>', SAMPLE + '\n#include <skinning_vertex>');
    shader.fragmentShader = 'varying vec2 vGd; varying vec3 gdRest;\n' + shader.fragmentShader;
    if (!material.isMeshDepthMaterial) foldLight(shader, compact);
  };
  material.onBeforeCompile = hook;
  material.customProgramCacheKey = () => key.call(material) + '|garment-1|' + (compact ? 'compact' : 'detail');
  material.needsUpdate = true;
  return () => {
    if (material.onBeforeCompile !== hook) return;
    material.onBeforeCompile = prior;
    material.customProgramCacheKey = key;
    material.needsUpdate = true;
  };
}

// Keep the loose cloth clear of *other* limbs. Closest points on eight posed
// capsules give local separating planes. Test only the hem and distal sleeves,
// never a sleeve against its own arm. Build the candidates once and reuse them
// through all substeps. No mesh traversal or per-frame contact allocations.
function bodyContacts(nodes, chains, frameOf) {
  const capsules = [], pairs = [], near = [];
  for (let panel = 0; panel < HEM; panel++) {
    const sleeve = panel === 1 || panel === 2;
    for (let i = sleeve ? 1 : 0; i < 2; i++) {
      const s = chains[panel][i];
      // Dressed trunk, forearms, thighs and calves. Existing outfit-specific
      // leg/lining clearance still runs afterwards in the vertex program.
      const radius = panel === 0 ? .118 : sleeve ? .051 : i ? .065 : .086;
      const cap = {
        frame: frameOf(s), start: s.start, end: s.start.clone().addScaledVector(s.dir, s.length),
        a: new Vector3(), axis: new Vector3(), radius,
      };
      capsules.push(cap);
      for (const p of nodes) {
        if (p.fixed || p.panel === panel) continue;
        const hem = p.panel === HEM && panel !== 0;
        const cuff = (p.panel === 1 || p.panel === 2) && p.row >= 2;
        if (!hem && !cuff) continue;
        // A passing wrist can lie between the belt (fixed) and first free
        // ring. Sample the middle of that strip and let only its free end yield.
        const mid = hem && sleeve && p.row === 1 ? p.bind.clone().lerp(p.belt, .5) : null;
        pairs.push({ cap, p, mid, n: new Vector3(), clearance: radius, gap: 0 });
      }
    }
  }

  let count = 0;
  function pose(reset) {
    count = 0;
    for (const cap of capsules) {
      const world = cap.frame.world;
      cap.a.copy(cap.start).applyMatrix4(world);
      cap.axis.copy(cap.end).applyMatrix4(world).sub(cap.a);
      cap.inv = 1 / Math.max(1e-10, cap.axis.lengthSq());
      cap.scale = world.getMaxScaleOnAxis();
    }
    for (const pair of pairs) {
      const { cap, p, n } = pair;
      if (!(cap.scale > 1e-6)) continue;
      if (pair.mid) n.copy(pair.mid).applyMatrix4(p.frame.world).sub(cap.a);
      else n.subVectors(p.target, cap.a);
      n.addScaledVector(cap.axis, -clamp(n.dot(cap.axis) * cap.inv, 0, 1));
      const d2 = n.lengthSq(), reach = cap.radius * cap.scale + p.travel;
      if (d2 >= reach * reach) { pair.clearance = cap.radius; continue; }
      const d = Math.sqrt(d2);
      // A costume can already overlap its coarse proxy on spawn or resume.
      // Respect that fit with 1 mm of ease. Open up as the limb withdraws.
      const rest = Math.max(0, d / cap.scale - .001);
      pair.clearance = Math.min(cap.radius, reset ? rest : Math.max(pair.clearance, rest));
      pair.gap = (pair.clearance * cap.scale - d) * (pair.mid ? 2 : 1);
      if (d > 1e-5) n.multiplyScalar(1/d);
      else n.copy(p.normal);
      near[count++] = pair;
    }
  }
  function project() {
    for (let i = 0; i < count; i++) {
      const { p, n, gap } = near[i];
      const penetration = gap - n.dot(p.d);
      // Compliant contact, capped per pass for discontinuous animation samples.
      if (penetration > 0) p.d.addScaledVector(n, Math.min(.008, .55 * penetration));
    }
  }
  return { pose, project };
}

// A fixed-step solver in world metres. Each node is stored as an offset from
// an animated anchor. Applying the change in anchor velocity retains inertia
// during a stop, arm swing or turn. Constant travel still produces air drag.
function solver(mesh, chains, counts, state) {
  const { bones, boneInverses } = mesh.skeleton;
  const nodes = [], links = [], frames = new Map();
  const vec = () => new Vector3();
  function frameOf(s) {
    if (!frames.has(s.bone)) {
      const bind = boneInverses[s.bone].clone().multiply(mesh.bindMatrix);
      frames.set(s.bone, { bone: bones[s.bone], bind, world: new Matrix4(), inverse: new Matrix3() });
    }
    return frames.get(s.bone);
  }
  for (let panel = 0; panel < counts.length; panel++) {
    if (!counts[panel]) continue;
    const hem = panel === HEM;
    for (let r = 0; r < ROWS; r++) {
      const row = panel * ROWS + r, t = r / (ROWS-1);
      const s = chains[panel][t < .5 ? 0 : 1];
      const frame = frameOf(s), radius = [.13, .059, .059, .069, .069, .20][panel];
      const freeEnd = hem || panel === 1 || panel === 2; // bell sleeves. Fitted cuffs taper to zero above.
      const start = nodes.length, fixed = r === 0 || (!freeEnd && r === ROWS-1);
      for (let c = 0; c < COLS; c++) {
        const a = c * 2 * Math.PI / COLS;
        const dir = s.front.clone().multiplyScalar(Math.cos(a)).addScaledVector(s.side, Math.sin(a));
        const bind = s.start.clone().addScaledVector(s.dir, (2*t - (t < .5 ? 0 : 1)) * s.length).addScaledVector(dir, radius);
        nodes.push({
          bind, dir, frame, fixed, panel, row: r, index: (row*COLS + c)*3,
          belt: hem && r === 1 ? nodes[start-COLS+c].bind : null,
          // A longer unsupported panel carries more momentum and can swing further.
          travel: hem ? .025 + t*.06 : panel === 0 ? .018 : .032,
          spring: hem ? 95 : 260, target: vec(), normal: vec(),
          last: vec(), speed: vec(), d: vec(), previous: vec(), v: vec(),
        });
      }
      for (let c = 0; c < COLS; c++) {
        const i = start+c, j = start+(c+1)%COLS;
        const join = (k, shear) => {
          const a = nodes[i], b = nodes[k];
          if (a.fixed && b.fixed) return;
          links.push({ a, b, limit: a.bind.distanceTo(b.bind) * (shear ? .22 : .15), stiffness: shear ? 26 : 68 });
        };
        join(j, false);
        if (r) { join(i-COLS, false); join(j-COLS, true); }
      }
    }
  }

  const contacts = bodyContacts(nodes, chains, frameOf);
  const anchor = vec(), air = vec(), delta = vec(), speed = vec();
  let ready = false;
  function sample() {
    for (const f of frames.values()) {
      f.bone.updateWorldMatrix(true, false);
      f.world.multiplyMatrices(f.bone.matrixWorld, f.bind);
      f.inverse.setFromMatrix4(f.world).invert();
    }
    let jump = false;
    for (const p of nodes) {
      p.target.copy(p.bind).applyMatrix4(p.frame.world);
      p.normal.copy(p.dir).transformDirection(p.frame.world);
      if (!Number.isFinite(p.target.lengthSq() + p.normal.lengthSq())) { ready = false; state.value.fill(0); return false; }
      if (p.target.distanceToSquared(p.last) > 2.25) jump = true;
    }
    contacts.pose(!ready || jump);
    if (!ready || jump) {
      for (const p of nodes) { p.last.copy(p.target); p.speed.setScalar(0); p.v.setScalar(0); p.d.setScalar(0); }
      state.value.fill(0);
      ready = true;
      return false;
    }
    return true;
  }
  function step(wind, dt, count) {
    if (!sample()) return 0;
    // Some previews supply only a gust. Live weather supplies a velocity,
    // which already includes its gust and must not be counted twice.
    const gust = Number.isFinite(wind?.gust) && !Number.isFinite(wind?.z) ? 3*clamp(wind.gust, -1, 1) : 0;
    const wx = Number.isFinite(wind?.x) ? clamp(wind.x, -15, 15) : gust;
    const wz = Number.isFinite(wind?.z) ? clamp(wind.z, -15, 15) : 0;
    for (const p of nodes) {
      speed.subVectors(p.target, p.last).multiplyScalar(1/dt).clampLength(0, 18);
      p.last.copy(p.target);
      if (p.fixed) continue;
      p.v.addScaledVector(delta.subVectors(p.speed, speed), .18);
      p.speed.copy(speed);
    }
    for (let k = 0; k < count; k++) {
      for (const p of nodes) {
        if (p.fixed) continue;
        p.previous.copy(p.d);
        air.set(wx, 0, wz).sub(p.speed);
        const pressure = air.dot(p.normal);
        p.v.addScaledVector(air, STEP * .32)
          .addScaledVector(p.normal, STEP * .14 * pressure * Math.abs(pressure))
          .addScaledVector(p.d, -STEP * p.spring).multiplyScalar(.82);
      }
      // Elastic links and diagonal shear springs transmit movement to the
      // neighbouring rows. Project excess extension before deriving velocities.
      for (const { a, b, stiffness } of links) {
        delta.subVectors(b.d, a.d).multiplyScalar(stiffness * STEP);
        if (!a.fixed) a.v.add(delta);
        if (!b.fixed) b.v.sub(delta);
      }
      for (const p of nodes) if (!p.fixed) p.d.addScaledVector(p.v, STEP);
      for (let pass = 0; pass < 2; pass++) {
        contacts.project();
        for (const { a, b, limit } of links) {
          const len = delta.subVectors(b.d, a.d).length();
          if (len <= limit) continue;
          delta.multiplyScalar((1 - limit / len) * (a.fixed || b.fixed ? 1 : .5));
          if (!a.fixed) a.d.add(delta);
          if (!b.fixed) b.d.sub(delta);
        }
        for (const p of nodes) if (!p.fixed) {
          p.d.addScaledVector(p.normal, -Math.min(0, p.d.dot(p.normal))).clampLength(0, p.travel);
        }
      }
      for (const p of nodes) if (!p.fixed) p.v.subVectors(p.d, p.previous).multiplyScalar(1/STEP);
    }
    for (const p of nodes) if (!p.fixed) {
      // Transform vectors, not points. Remove root translation and account
      // for preview and world scale before the GPU applies skinning.
      anchor.copy(p.d).applyMatrix3(p.frame.inverse).clampLength(0, p.travel).toArray(state.value, p.index);
    }
    return count;
  }
  return { step, reset() { ready = false; state.value.fill(0); } };
}

/** Call after posing the skeleton. Distance is in metres, dt in seconds. */
export function garmentDynamics(body, { compact = false, resident = false } = {}) {
  const mesh = body.sheetCostume?.mesh ?? body.meshes.find(m => m.isSkinnedMesh && /^(art|oath-\d\d-(ninja|sorcerer))$/.test(m.material?.name));
  const stats = { panels: [], steps: 0 };
  const chains = mesh?.skeleton && mesh.geometry.attributes.skinWeight && mesh.geometry.attributes.skinIndex && measure(mesh);
  const counts = chains && fit(mesh, chains);
  if (!counts) return { stats, update() {}, dispose() {} };
  stats.panels = counts;
  const state = { value: new Float32Array(N * 3) }, active = { value: 0 };
  const ownDepth = !mesh.customDepthMaterial;
  if (ownDepth) mesh.customDepthMaterial = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  const depth = mesh.customDepthMaterial;
  const disconnect = [mesh.material, depth].map(m => connect(m, state, active, compact));
  const cutoff = compact ? (resident ? 6 : 10) : (resident ? 12 : 20);
  let cage, elapsed = 0, sampleDt = 0, disposed = false;
  return {
    stats,
    update(dt, wind, reducedMotion, distance = 0) {
      if (disposed) return;
      if (reducedMotion || !(distance < cutoff) || !Number.isFinite(dt) || dt > .15) {
        if (active.value) cage?.reset();
        sampleDt = elapsed = active.value = 0;
        return;
      }
      if (!(dt > 0)) return;
      // The fixed-step remainder is not part of the displacement since the
      // last skeleton sample. Mixing those clocks creates jitter at 90/120 Hz.
      elapsed += dt;
      sampleDt += dt;
      const count = Math.floor((elapsed + 1e-9) / STEP);
      if (count < ((compact || distance > cutoff*.5) ? 2 : 1)) return;
      cage ??= solver(mesh, chains, counts, state);
      stats.steps += cage.step(wind, sampleDt, count);
      sampleDt = 0;
      active.value = smooth(cutoff, cutoff*.65, distance);
      elapsed -= count * STEP;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      active.value = 0;
      cage = null;
      for (const off of disconnect) off();
      if (ownDepth) {
        depth.dispose();
        if (mesh.customDepthMaterial === depth) mesh.customDepthMaterial = undefined;
      }
    },
  };
}
