// Kept apart from the loaders so it can be tested without a browser.
/** A material clone that keeps its shader patch and the uniforms it shares (three's own clone() drops both). */
export function cloneSurface(material) {
  const twin = material.clone();
  if (Object.hasOwn(material, 'onBeforeCompile')) twin.onBeforeCompile = material.onBeforeCompile;
  if (Object.hasOwn(material, 'customProgramCacheKey')) twin.customProgramCacheKey = material.customProgramCacheKey;
  twin.userData = { ...material.userData };
  return twin;
}
