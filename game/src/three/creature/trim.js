// Trim lies flat on the coat: its shadow falls inside the body's own, and past `TRIM_FAR` metres it is thinner than a pixel.
export const TRIM_FAR = 44;

/** Take the flat trim out of the shadow maps and out of the far picture. Returns `update(dist)`. A boss keeps all of its trim in view. */
export function sparing(meshes, boss = false) {
  const trim = meshes.filter((mesh) => /__(inlay|ormolu|weave)$/.test(mesh.name)); let bare = false;
  for (const mesh of meshes) if (trim.includes(mesh) || mesh.material?.name === 'glow') mesh.userData.noShadow = true;
  return (dist = 0) => {
    const next = !boss && dist > (bare ? TRIM_FAR - 4 : TRIM_FAR); if (next === bare) return;
    bare = next; for (const mesh of trim) mesh.visible = !bare;
  };
}
