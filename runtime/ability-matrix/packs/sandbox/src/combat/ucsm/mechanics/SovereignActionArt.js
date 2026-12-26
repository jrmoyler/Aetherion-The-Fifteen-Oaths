import { maskFace, riftSlit } from './ElementIdentityParts.js';
import { MeshStandardMaterial } from 'three';
import { poolMaterial } from './ConvergenceCounterStanceVfx.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { ROYAL_REGALIA } from './SovereignRegalia.js';

export function addRoyalTools(view, group, element) {
  if (!ROYAL_REGALIA[element]) return;
  if (element === 'cosmic') {
    for (const [index, material] of ['gold', 'stanceBlackPearl', 'ice'].entries()) {
      const orb = view.mesh('sphere', material, group, 0, 1.34, 0, 0.13 + index * 0.044);
      orb.name = 'royal-orb-' + index;
      const ring = view.mesh('ring', 'bronze', orb, 0, 0, 0, 1.35, 1.35, 0.42);
      ring.rotation.x = 0.85 + index * 0.38;
    }
  }
  if (element === 'tech' || element === 'blood') {
    for (const side of [-1, 1]) {
      const mount = view.mesh(
        'sphere',
        element === 'tech' ? 'iron' : 'bronze',
        group,
        side * 0.57,
        1.43,
        0.08,
        0.145,
        0.15,
        0.15
      );
      const arm = view.mesh(
        element === 'tech' ? 'stanceBasaltPlate' : 'stanceNacrePlate',
        'stance:' + element,
        group,
        side * 0.59,
        1.1,
        0.23,
        0.75,
        0.59,
        0.83
      );
      arm.name = 'royal-arm-' + side;
      const blade = view.mesh(
        element === 'tech' ? 'shaft' : 'stanceCrystal',
        element === 'tech' ? 'steel' : 'stance:blood',
        arm,
        0,
        -0.47,
        0.25,
        0.56,
        1.5,
        0.64
      );
      blade.rotation.x = -0.28;
      mount.rotation.z = side * 0.42;
    }
  }
}

export function poseRoyalTools(group, active, age) {
  const order = active.orbits ?? [0, 1, 2];
  for (const [slot, index] of order.entries()) {
    const orb = group.getObjectByName('royal-orb-' + index);
    if (!orb) break;
    const angle = age * 1.2 + (slot * Math.PI * 2) / 3;
    orb.position.set(
      Math.cos(angle) * (1.03 + slot * 0.12),
      // Lift the planet over the head as its orbit crosses the body.
      1.25 + slot * 0.22 + 1.41 * Math.sin(angle) ** 4,
      Math.sin(angle) * 0.9
    );
  }
  if (active.armMode || active.bloodMode)
    for (const side of [-1, 1]) {
      const arm = group.getObjectByName('royal-arm-' + side);
      if (!arm) continue;
      const extended = active.armMode === 'rail' || active.bloodMode === 'lance';
      arm.rotation.x = extended ? -1.26 : -0.23;
      arm.rotation.z = side * (extended ? 0.14 : 0.47);
      arm.scale.y = extended ? 1.12 : 0.65;
    }
}

// A copy keeps the real fighter's posed rig. Mesh data and the material are
// shared, while the short-lived skeleton owns its bone texture.
export function addRoyalDouble(view, group, element) {
  const character = view.character;
  if (!character?.model) return;
  const materialKey = poolMaterial(view, 'royal-afterimage:' + element, () => {
    const shadow = element === 'shadow';
    const material = new MeshStandardMaterial({
      color: shadow ? '#0a0612' : '#c4aeae',
      emissive: shadow ? '#3c2a72' : '#c58db6',
      emissiveIntensity: shadow ? 0.34 : 0.55,
      roughness: 0.52,
      metalness: 0.36,
      transparent: true,
      opacity: shadow ? 0.88 : 0.79,
      depthWrite: false
    });
    // The built-in skinned material keeps the copied attack pose; its silver
    // edge survives the dark ground and the bright release lights.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\nfloat rim=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.3);\ntotalEmissiveRadiance+=rim*vec3(.54,.43,.67);'
      );
    };
    return material;
  });
  const body = clone(character.model);
  body.rotation.y += character.root.rotation.y;
  body.traverse((part) => {
    if (!part.isMesh) return;
    part.material = view.mat[materialKey];
    part.castShadow = false;
    part.receiveShadow = false;
    part.frustumCulled = false;
  });
  body.name = 'sovereign-double';
  group.add(body);
  // A thousand faces: porcelain masks float about the double, so the false body reads as a masquerade.
  if (element === 'illusion')
    for (const [x, y, z, s, yaw] of [[0, 2.12, 0.05, 0.62, 0], [-0.78, 1.55, 0.1, 0.42, 0.5], [0.78, 1.38, 0.1, 0.42, -0.5]])
      maskFace(view, group, x, y, z, s, yaw);
}

/** A clock face at the recorded contact site. It appears again only when a
 * replay hits. Two overlapping records retain separate hands and dial heights. */
export function addRoyalImpact(view, group, data, element) {
  if (element === 'time' && ['record-strike', 'bounded-replay'].includes(data.action)) {
    const replay = data.action === 'bounded-replay';
    const index = data.recordIndex ?? 0;
    const dial = view.mesh('ring', 'bronze', group, 0, 1.0 + index * 0.32, 0, 0.58, 0.58, 0.29);
    dial.rotation.set(-0.23, Math.atan2(data.direction[0], data.direction[2]), replay ? -0.27 : 0.12);
    for (let k = 0; k < 12; k++) {
      const angle = (k * Math.PI) / 6,
        major = k % 3 === 0;
      const mark = view.mesh(
        'box',
        major ? 'gold' : 'steel',
        dial,
        0.89 * Math.sin(angle),
        0.89 * Math.cos(angle),
        0,
        major ? 0.053 : 0.026,
        major ? 0.21 : 0.12,
        0.06
      );
      mark.rotation.z = -angle;
    }
    const hand = view.mesh('box', 'gold', dial, 0, 0.36, 0.1, 0.054, 0.77, 0.09);
    const sweep = replay ? 1.9 + index * 0.85 : -0.48;
    hand.position.set(0.36 * Math.sin(sweep), 0.36 * Math.cos(sweep), 0.15);
    hand.rotation.z = -sweep;
    view.mesh('sphere', 'gold', dial, 0, 0, 0.16, 0.085);
  }
  if (element === 'arcane' && data.runes?.length) {
    for (const [i, rune] of data.runes.entries()) {
      // Finisher transforms X/Z by the hit radius, so glyphs are expressed
      // in radius fractions horizontally and metres above the floor.
      const angle = (i - 1) * 1.45;
      const seal = view.mesh(
        rune === 'ward' ? 'shield' : 'stanceBolt',
        rune === 'ward' ? 'gold' : 'ice',
        group,
        Math.sin(angle) * 0.46,
        0.72,
        Math.cos(angle) * 0.42,
        0.075,
        0.58,
        0.075
      );
      seal.rotation.set(0, angle, rune === 'bolt' ? 0.28 : 0);
    }
  }
  if (element === 'void' && data.action === 'phase-cut' && data.from) {
    const dx = data.from[0] - data.position[0],
      dz = data.from[2] - data.position[2];
    const length = Math.hypot(dx, dz);
    if (length < 0.1) return;
    // A dark blade of negative space with a bright narrow bevel crosses the
    // shielded body rather than terminating at the target's near surface.
    const yaw = Math.atan2(dx, dz);
    const blade = view.mesh('shard', 'iron', group, dx * 0.38, 0.94, dz * 0.38, 0.115, 0.25, length * 0.65);
    blade.rotation.y = yaw;
    const bevel = view.mesh('shard', 'ice', group, dx * 0.38, 0.99, dz * 0.38, 0.044, 0.041, length * 0.65);
    bevel.rotation.y = yaw;
    // The cut leaves a tear where it crossed: a black slit with a pale lip.
    riftSlit(view, group, dx * 0.38, 0.98, dz * 0.38, 0.85, 0.11);
  }
}
