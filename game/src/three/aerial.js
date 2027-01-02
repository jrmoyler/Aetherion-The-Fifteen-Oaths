// Aerial perspective: what stands between the eye and a far hill.
//
// three's fog is one colour for the whole picture. Real air is not: the first few hundred metres scatter the cool of the
// sky over dark slopes, more of it turns lighter until it is the skyline itself, the side toward the sun goes warm, and
// it lies thickest in the valleys, so peaks stand clear of it. All of that is a few lines in the fog every material
// already computes; no pass and no texture. Scenes that set nothing here (menus, portraits) keep three's plain fog.
import { Color, ShaderChunk, ShaderLib, UniformsLib, Vector3 } from 'three';

// Plain float arrays: three copies vectors and colours per material but hands these on by reference, so that one write
// reaches every material of every scene.
const sun = new Float32Array(4), warm = new Float32Array(4), near = new Float32Array(4);
/** airSun: direction to the sun, how strongly its side warms. airWarm: that colour, 1 / height over which the air thins
 * (0 = plain fog). airNear: the cool of the near air, height of the valley floor. */
export const AIR_UNIFORMS = { airSun: { value: sun }, airWarm: { value: warm }, airNear: { value: near } };
/** What the rest of the client may ask the sky about: 0 night .. 1 day, how golden the hour is, the sun side's pure colour. */
export const AIR = { daylight: 1, golden: 0, accent: [1, .8, .6] };

/** Metres over which the air thins to a third. */
export const AIR_HEIGHT = 190;

export const AIR_PARS = /* glsl */`
uniform vec4 airSun, airWarm, airNear;
/** Share of the ground's air along a ray from height a to height b. */
float airShare( float a, float b ) {
  float p = max( 0.0, a - airNear.w ) * airWarm.w, q = max( 0.0, b - airNear.w ) * airWarm.w, d = q - p;
  return abs( d ) < 0.01 ? exp( - 0.5 * ( p + q ) ) : ( exp( - p ) - exp( - q ) ) / d;
}
/** Colour of the air toward a direction, when so much of it lies in between. At thick = 1 it is the skyline's own. */
vec3 airTone( vec3 way, float thick, vec3 skyline ) {
  float side = max( 0.0, dot( way, airSun.xyz ) );
  return mix( mix( airNear.rgb, skyline, smoothstep( 0.0, 0.95, thick ) ), airWarm.rgb, airSun.w * side * side * side );
}
`;

let patched = false;
/** Teach three's fog the above. Before the first material is compiled. */
export function patchAir() {
  if (patched) return true;
  const from = 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', depth = 'float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );';
  if (!ShaderChunk.fog_fragment.includes(from) || !ShaderChunk.fog_fragment.includes(depth) || !ShaderChunk.fog_vertex.includes('vFogDepth = - mvPosition.z;')) { console.warn('[air] three.js fog chunk changed; distance stays one colour'); return false; }
  patched = true;
  ShaderChunk.fog_pars_vertex = ShaderChunk.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vAirRay;');
  ShaderChunk.fog_vertex = ShaderChunk.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\n\tvAirRay = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;');
  ShaderChunk.fog_pars_fragment = ShaderChunk.fog_pars_fragment.replace('varying float vFogDepth;', `varying float vFogDepth;\n\tvarying vec3 vAirRay;\n\t#ifdef FOG_EXP2\n${AIR_PARS}\n\t#endif`);
  ShaderChunk.fog_fragment = ShaderChunk.fog_fragment
    .replace(depth, `float airDepth = vFogDepth * ( airWarm.w > 0.0 ? airShare( cameraPosition.y, cameraPosition.y + vAirRay.y ) : 1.0 );
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * airDepth * airDepth );`)
    .replace(from, `vec3 airColor = fogColor;
	#ifdef FOG_EXP2
		if ( airWarm.w > 0.0 ) airColor = airTone( normalize( vAirRay ), fogFactor, fogColor );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, airColor, fogFactor );`);
  for (const uniforms of [UniformsLib.fog, ...Object.values(ShaderLib).map((s) => s.uniforms)]) if (uniforms.fogColor) Object.assign(uniforms, AIR_UNIFORMS);
  return true;
}

/**
 * The air of this moment. `horizon` is the skyline colour the fog ends in; `haze` the realm's cool, as bright as the day
 * allows; `glow` the colour round the sun; `floor` the height of the realm's low ground.
 */
const toSun = new Vector3(), tone = new Color();
export function setAir({ direction, haze, horizon, glow, daylight = 1, golden = 0, clear = 1, floor = 0 }) {
  toSun.copy(direction).normalize(); sun[0] = toSun.x; sun[1] = toSun.y; sun[2] = toSun.z;
  // A low sun shines through the whole valley; at noon its side is hardly warmer than the other.
  sun[3] = clear * daylight * (.26 + .42 * golden);
  warm[0] = glow.r; warm[1] = glow.g; warm[2] = glow.b; warm[3] = 1 / AIR_HEIGHT;
  // By night the near air is only the skyline's own colour, a little deeper; weather has no colour but its grey.
  tone.copy(horizon).multiplyScalar(.72).lerp(haze, daylight * clear);
  near[0] = tone.r; near[1] = tone.g; near[2] = tone.b; near[3] += (floor - near[3]) * (near[3] === 0 ? 1 : .02);
  AIR.daylight = daylight; AIR.golden = golden;
  const top = Math.max(glow.r, glow.g, glow.b, 1e-4), low = Math.min(glow.r, glow.g, glow.b) * .5; AIR.accent[0] = (glow.r - low) / (top - low); AIR.accent[1] = (glow.g - low) / (top - low); AIR.accent[2] = (glow.b - low) / (top - low);
}

/** The same sums as the shader, for tests and for what has to agree with the fog on the CPU. */
export function airShare(a, b, floor = 0, height = AIR_HEIGHT) {
  const p = Math.max(0, a - floor) / height, q = Math.max(0, b - floor) / height, d = q - p;
  return Math.abs(d) < .01 ? Math.exp(-.5 * (p + q)) : (Math.exp(-p) - Math.exp(-q)) / d;
}
