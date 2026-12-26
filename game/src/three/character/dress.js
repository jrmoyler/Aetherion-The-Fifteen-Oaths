// Fit the live rig once. Gameplay, character selection and inspection share
// this path so changing views never substitutes a separate showcase model.
import { fitHeroSurfaces } from './heroSurfaces.js';
import { garmentDynamics } from './garmentDynamics.js';

export function dressCharacter(body, url, { compact = false, local = true, wet } = {}) {
  fitHeroSurfaces(body, url, wet, local, compact);
  body.garments = garmentDynamics(body, { compact });
}
