// The shade at the foot of growth: cool, lit by the sky and through the leaves, never grey. Blades, stems and the soil
// between them take the same one, and lose it over the same distance, so that where the last blade ends the ground
// already has the tone of the field. It is a tint by height: no shadow map, no pass.
import { Vector3 } from 'three';

const ROOT = 'vec3(.28, .42, .48)';
/** x, y: metres over which shade and the brightness of tips ease off, where this tier's blades end. z: how well its blades
 * cover the ground (0..1); a thin sward throws less shade and shows brighter tips less. Set by grass.js. */
export const growthUniforms = { uGrassReach: { value: new Vector3(10, 40, 1) } };
export const SHADE_GLSL = /* glsl */`
uniform vec3 uGrassReach; const vec3 ROOT_SHADE = ${ROOT};
float shadeDepth(float growth, float away) { return uGrassReach.z * smoothstep(.2, .85, growth) * (1. - .88 * smoothstep(uGrassReach.x, uGrassReach.y, away)); }`;
/** Sun through standing growth, seen against the light. `share` (GLSL): how much of what is seen here is thin leaf. The
 * ground beyond the last blade takes it too, or a field against the sun would end in a dark line. */
export const fieldGlow = (share) => /* glsl */`
#if NUM_DIR_LIGHTS > 0
{ vec3 toSun = directionalLights[0].direction; float glow = pow(saturate(dot(normalize(vViewPosition), -toSun) * .5 + .5), 6.) * (${share}); reflectedLight.directDiffuse += directionalLights[0].color * keyShadow * glow * diffuseColor.rgb * vec3(1.2, 1.1, .4) * RECIPROCAL_PI * 1.1; }
#endif`;
/** For flowers and ferns, in a vertex shader with colours: y is metres above the root. */
export const STEM_SHADE = `vColor.rgb *= mix(${ROOT}, vec3(1.), smoothstep(-.06, .3, position.y));`;
