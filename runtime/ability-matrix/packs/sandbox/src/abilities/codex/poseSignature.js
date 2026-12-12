/** Pose the authored form and keep the original rig for the impact debris. */
export function poseSignature(cast, twist, zone, st, c, g) {
  if (st.phrase === 1 && st.beat < 0.7) {
    cast.detail.update(twist, zone, st, c, cast.age);
    cast.detail.mesh.count = Math.min(4, cast.detail.mesh.count);
    cast.rig.update(st, c, cast.age);
    cast.rig.mesh.scale.multiplyScalar(0.16 * (1 - st.beat));
  } else {
    cast.detail.hide();
    cast.rig.hide();
  }
  cast.signature.update(cast, st, c, g);
  // Leave a faint energy envelope around the moving solid.
  cast.bodyMaterial.uniforms.uOpacity.value *= 0.055;
  cast.voiceMaterial.uniforms.uOpacity.value *= 0.045;
  cast.groundMaterial.uniforms.uOpacity.value *= 0.38;
  cast.lensMaterial.uniforms.uWarp.value *= 0.12;
}
