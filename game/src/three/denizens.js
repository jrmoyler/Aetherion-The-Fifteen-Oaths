import { weatherCloth } from './character/heroSurfaces.js';
import { regalia } from './estateRegalia.js';
import { Color, Matrix4, Vector3 } from 'three';
import { CREATURE_BY_ID } from '@shared/creatures.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { applyFinish } from './denizenSurfaces.js';
import { isOwn } from './beasts/own.js';
import { probeRim, withRim } from './char-material-rim.js';
import { dressKin, isKin } from './creature/kinSkin.js';
import { shapeCreature } from './creatureForm.js';
import { fitCoat, fitEyes } from './wildlife.js';
import { bodyBox, grainFor, surfaceFor, withCreatureSkin } from './creatureSkin.js';

const dyes = {
  warden: '#642632', artisan: '#353563', trainer: '#762932',
  quartermaster: '#204c46', chronicler: '#273c5a', oathkeeper: '#482846',
};

export function residentClass(role) {
  return ['artisan', 'chronicler', 'oathkeeper'].includes(role) ? 'sorcerer' : 'ninja';
}

// Work in linear light. The source creature atlases carry relief in grey,
// with a default skin baked into the material factor, not the texture.
export function dressDenizen(body, desc, library, wet, compact) {
  const creature = desc.kind === 'mob' && (desc.creature ?? CREATURE_BY_ID[desc.model]); // creature-client: pets and staged tiers pass their own
  if (creature?.person) return; // dressed as the people are (actors.js)
  const palette = OATH_BY_ID[creature?.oath ?? desc.oath]?.palette;
  if (!palette) return;
  const key = creature ? (creature.role === 'boss' ? creature.id : creature.archetype) : desc.role;
  const tint = creature?.tint ?? {};
  const light = new Color(tint.glow ?? palette.glow);
  const colors = {
    weave: new Color(creature ? tint.accent : dyes[key] ?? palette.secondary),
    ormolu: new Color('#deaf6f').lerp(light, .12),
    inlay: light,
    iron: new Color('#596173').lerp(light, .045),
    rock: new Color(tint.body ?? palette.stone).addScalar(.046),
    wood: new Color('#674631'),
  };
  if (!creature && desc.kind === 'npc') {
    for (const mesh of body.meshes) {
      const m = mesh.material;
      if (mesh.isSkinnedMesh && m.map && m.name.startsWith('oath-')) weatherCloth(m, wet);
    }
  }
  // An Oath boss is sculpted, painted and rigged as one figure (tools/creatures/bosses): nothing here may recolour or dress it.
  if (creature && body.meshes.some((mesh) => mesh.material.name === 'sculpt')) {
    probeRim(body.meshes[0]);
    for (const { material } of body.meshes) withRim(material);
    return;
  }
  if (creature?.own && isOwn(body)) { probeRim(body.meshes[0]); for (const { material } of body.meshes) withRim(material); return; }
  // Every other creature is a sculpt too, shared by the Oaths that have the animal and dyed for each.
  if (creature && isKin(body)) return dressKin(body, creature, palette, wet);
  if (creature) {
    // Preserve the body's per-texel AO, roughness, metal and tangent-space bake.
    // Only the sculpted additions have metric UVs and an explicit finish tag.
    shapeCreature(body, creature);
    probeRim(body.meshes[0]);
    const arch = creature.archetype, grain = grainFor(arch), box = bodyBox(body.meshes);
    for (const mesh of body.meshes) {
      const m = mesh.material;
      const finish = m.userData.finish;
      if (finish) {
        applyFinish(m, finish, colors[finish]);
      } else if (m.name === 'glow') {
        m.color.copy(light).multiplyScalar(.52);
        m.emissive.copy(light);
        // Leave headroom for highlights on broad, luminous surfaces.
        m.emissiveIntensity = creature.archetype === 'wisp' ? .55 : 1.02;
        fitEyes(mesh, arch);
      } else if (['body', 'secondary', 'accent'].includes(m.name)) {
        m.color.set(tint[m.name] ?? palette[m.name]);
        // Lift dark coats in linear space, keeping the pigment and highlight range.
        const peak = Math.max(m.color.r, m.color.g, m.color.b);
        const dark = Math.max(0, 1 - peak);
        m.color.multiplyScalar(1 + .34 * dark / Math.sqrt(.012 + peak)).addScalar(.024 * dark);
        if (m.name === 'body') {
          const arch = creature.archetype;
          const frost = arch === 'golem' && creature.oath === 'oath-02';
          if (frost) m.roughness *= .52;
          else if (['drake', 'raptor', 'serpent', 'spider'].includes(arch)) m.roughness *= .84;
          if (m.normalMap) m.normalScale.multiplyScalar(frost ? .74 : 1.12);
        }
        withRim(m);
      }
      const surface = surfaceFor(arch, m.name, finish);
      if (surface) withCreatureSkin(m, surface, { grain, box, wet, creature, long: arch === 'stag' ? .6 : arch === 'boar' ? .7 : .85 });
    }
  }
  body.root.updateWorldMatrix(true, true);
  // Only animated runtime bodies receive the coat and cloth updates.
  if (body.animator) {
    if (creature) fitCoat(body, creature, wet, compact);
    regalia(body,desc,creature,palette,wet,compact);
  }
  if (!library || !key) return;
  for (const source of library.scene.children) {
    if (!source.name.startsWith(key + '__')) continue;
    const [, joint, finish] = source.name.split('__');
    const socket = body.sockets[joint];
    if (!socket) continue;
    const piece = source.clone();
    // Remove only bind orientation. World scale (including boss scale) and
    // facing must be inherited exactly once, even on a rotated spawn.
    const bind = new Matrix4().copy(body.root.matrixWorld).invert().multiply(socket.matrixWorld);
    bind.setPosition(0, 0, 0).invert().decompose(piece.position, piece.quaternion, piece.scale);
    piece.material = source.material.clone();
    if (creature && body.ornament) { const [k, at] = body.ornament; if (at) piece.position.add(new Vector3(...at).multiply(piece.scale).applyQuaternion(piece.quaternion)); piece.scale.multiplyScalar(k); }
    if (!creature && joint === 'head' && body.groom?.H) piece.scale.multiplyScalar(body.groom.H / .22);
    // This court uses a taller authored skull. The standard circlet crossed
    // its pupils. Raise the three pieces together along the bind-pose up axis.
    if (joint === 'head' && !body.groom && desc.kind === 'npc' && desc.oath === 'oath-02'
        && desc.cls === 'sorcerer') piece.translateY(.054 * piece.scale.y);
    // The first Blender slot is cloth on a resident but keratin, carved
    // crystal, or bark on a creature. Keep the accent dye across finishes.
    let surface = finish;
    if (creature && finish === 'weave') {
      switch (creature.archetype) {
        case 'wraith': break;
        case 'construct': surface = 'iron'; break;
        case 'treant': surface = 'wood'; break;
        case 'golem':
        case 'wisp': surface = 'crystal'; break;
        default: surface = 'horn';
      }
    }
    applyFinish(piece.material, surface, colors[finish]);
    // Ornaments wear the same family surface as the body they sit on, at a finer grain.
    const skin = creature && surfaceFor(creature.archetype, 'ornament', surface);
    if (skin) withCreatureSkin(piece.material, skin, { wet, creature, grain: grainFor(creature.archetype) * 2.2, box: [-10, 10] });
    piece.castShadow = piece.receiveShadow = true;
    socket.add(piece);
    body.meshes.push(piece);
  }
  // Charge the existing enamel and eye materials during anticipation. Each
  // instance has its own copies, so nearby creatures never telegraph in sync.
  if (creature?.role === 'boss') {
    body.strikeLights = body.meshes
      .filter(m => m.material.name === 'glow' || m.name.endsWith('__inlay'))
      .map(({ material }) => ({ material, idle: material.emissiveIntensity }));
  }
}
