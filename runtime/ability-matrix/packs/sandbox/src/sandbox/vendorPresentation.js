import { FrontSide } from 'three';

/** Keep the source packs' impact and particle layers readable in the sandbox camera. */
export function hostBursts(pack, bursts) {
  // The mirrored Fresnel rim and additive billows on the back wall double
  // the energy over the center of the shell, hiding debris and fissures.
  // Show the outward surface once, including on pooled reuse.
  function shadeBurstSurface({ child }) {
    child.material.side = FrontSide;
  }
  bursts.group.addEventListener('childadded', shadeBurstSurface);
  // Cinder Fall and Nova Beam overlay a pressure shell on an already complete
  // impact (rock/fissures or a luminous helix). Keep its energy close to the
  // impact so the traveling column survives even at the minimum cast range.
  if (pack === 'linear') {
    const spawn = bursts.spawn.bind(bursts);
    bursts.spawn = (mode, position, options = {}) => {
      // Nova Beam emits AIR (2) at the muzzle and on its looping helix.
      // A thin, short-lived rim keeps the hand and central filament visible.
      if (mode === 2) return spawn(mode, position, {
        ...options,
        endRadius: (options.endRadius ?? 3) * 0.74,
        opacity: (options.opacity ?? 1) * 0.27,
        fresnel: (options.fresnel ?? 2) * 1.45
      });
      // Linear BurstMode uses FIRE = 0 and STORM = 5.
      const fire = mode === 0;
      const storm = mode === 5;
      if (!fire && !storm) return spawn(mode, position, options);
      const span = options.endRadius ?? 3;
      const weight = Math.min(1, Math.max(0, (span - 1.5) / 2));
      return spawn(mode, position, {
        ...options,
        endRadius: span * (1 - weight * (fire ? 0.36 : 0.2)),
        squash: (options.squash ?? 1) * (1 - weight * (fire ? 0.48 : 0.22)),
        opacity: (options.opacity ?? 1) * (1 - weight * (fire ? 0.72 : 0.48))
      });
    };
  }
  return () => bursts.group.removeEventListener('childadded', shadeBurstSurface);
}

/** Applied after the source ability writes its live particle settings. */
export function shapeTowerDust(particles, settings) {
  const dust = particles.systems.get('earth.dust');
  if (!dust) return;
  // Dust at emergence mixes a 120-puff burst with an ongoing grinding emitter.
  // The translucent foot should leave the glass ribs and bedrock visible.
  dust.uniforms.uOpacity.value = settings.earth.dustAmount * settings.global.opacity * 0.21;
  dust.uniforms.uSizeScale.value = settings.earth.dustSize * settings.global.particleSize * 0.74;
}

/** Resolve the solid facets before the overlapping helix and wake at short range. */
export function shapeSerpent(active, settings) {
  const c = settings.cyber;
  const opacity = settings.global.opacity;
  for (const ability of active) {
    if (ability.element !== 'cyber') continue;
    for (const mat of ability.bodyMaterials) {
      const u = mat.uniforms;
      if (mat.defines.PASS === 0) {
        u.uWireSolid.value = c.wireSolid * 1.35;
        u.uFacetFill.value = c.facetFill * 2.2;
        u.uWireHaloGain.value = c.wireHaloGain * 0.66;
      } else if (mat.defines.PASS === 3) {
        u.uOpacity.value = c.ghostOpacity * opacity * 0.65;
      }
    }
    ability.trailMaterial.uniforms.uOpacity.value = c.trailOpacity * opacity * 0.62;
  }
}
