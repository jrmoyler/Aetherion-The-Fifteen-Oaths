import { Color, Matrix4 } from 'three';
import { CREATURE_BY_ID } from '@shared/creatures.js';
import { OATH_BY_ID } from '@shared/oaths.js';

export function residentClass(role) {
  return ['artisan', 'chronicler', 'oathkeeper'].includes(role) ? 'sorcerer' : 'ninja';
}

// Work in linear light. The source creature atlases carry relief in grey,
// with a default skin baked into the material factor, not the texture.
export function dressDenizen(body, desc, library) {
  const creature = desc.kind === 'mob' && CREATURE_BY_ID[desc.model];
  const palette = OATH_BY_ID[creature?.oath ?? desc.oath]?.palette;
  if (!palette) return;
  const key = creature ? (creature.role === 'boss' ? creature.id : creature.archetype) : desc.role;
  const tint = creature?.tint ?? {};
  const light = new Color(tint.glow ?? palette.glow);
  if (creature) for (const mesh of body.meshes) {
    const m = mesh.material;
    if (m.name === 'glow') {
      m.color.copy(light);
      m.emissive.copy(light);
      m.emissiveIntensity = 1.3;
    } else if (['body', 'secondary', 'accent'].includes(m.name)) {
      m.color.set(tint[m.name] ?? palette[m.name]);
      // Retain relief on charcoal coats in night lighting.
      m.color.addScalar(.032);
    }
  }
  if (!library || !key) return;
  const dye = new Color(creature ? tint.accent : palette.secondary);
  const metal = new Color('#deb57b').lerp(light, .21);
  const colors = { weave: dye, ormolu: metal, inlay: light };
  body.root.updateWorldMatrix(true, true);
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
    piece.material.color.copy(colors[finish]);
    if (finish === 'inlay') {
      piece.material.emissive.copy(light);
      piece.material.emissiveIntensity = .8;
    }
    piece.castShadow = piece.receiveShadow = true;
    socket.add(piece);
    body.meshes.push(piece);
  }
}
