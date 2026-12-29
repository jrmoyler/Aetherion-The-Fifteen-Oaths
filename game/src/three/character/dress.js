// Fit the live rig once. Gameplay, character selection and inspection share
// this path so changing views never substitutes a separate showcase model.
import { fitHeroSurfaces } from './heroSurfaces.js';
import { garmentDynamics } from './garmentDynamics.js';
import { fitSilhouetteHair } from './silhouetteHair.js';

export function dressCharacter(body, url, { compact = false, local = true, wet } = {}) {
  fitHeroSurfaces(body, url, wet, local, compact);
  if (local) fitSilhouetteHair(body, compact);
  const garments = garmentDynamics(body, { compact });
  if (body.updateHair) {
    const step = garments.update;
    garments.update = (dt, wind, reducedMotion, distance = 0) => {
      step(dt, wind, reducedMotion, distance);
      body.updateHair(dt, wind, reducedMotion, distance);
    };
  }
  body.garments = garments;
}
