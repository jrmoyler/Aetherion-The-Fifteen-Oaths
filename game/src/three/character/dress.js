// Fit the live rig once. Gameplay, character selection and inspection share
// this path so changing views never substitutes a separate showcase model.
import { fitHeroSurfaces } from './heroSurfaces.js';
import { garmentDynamics } from './garmentDynamics.js';
import { animateRimeEyes } from './portraitMotion.js';

export function dressCharacter(body, url, { resident = false, compact = false, local = true, wet } = {}) {
  if (!resident) fitHeroSurfaces(body, url, wet, local, compact);
  else if (url.endsWith('/residents/oath-02-sorcerer.glb')) animateRimeEyes(body);
  body.garments = garmentDynamics(body, { compact, resident });
}
