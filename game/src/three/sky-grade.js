// Realm grade for the Preetham sky dome (three/addons/objects/Sky.js).
//
// The dome is graded by text-patching the upstream fragment shader. three.js r18x rewrote that
// shader (no `retColor`, `sundisk` renamed `sundisc`), and the old patch silently matched nothing:
// the raw Preetham radiance reached the HDR chain unclamped and bloomed into a white veil over
// every daylight frame. This module matches both shader generations and reports a miss loudly.

/** Uniforms the grade adds to the sky material. */
export function skyGradeUniforms(Color) {
  return { skyGain: { value: .5 }, uSkyTint: { value: new Color(1, 1, 1) }, uHorizon: { value: new Color('#b5c7c4') }, uGlow: { value: new Color(0, 0, 0) }, uHaze: { value: .6 } };
}

// Older Sky.js: a gamma-compressed `retColor` and a `sundisk` mask.
const LEGACY = { write: 'gl_FragColor = vec4( retColor, 1.0 );', base: 'retColor', disk: 'sundisk' };
// r18x Sky.js: linear `texColor` and a `sundisc` mask. The same 1/2.4 compression the old shader
// applied at full daylight (vSunfade = 1) is restored, so `skyGain` keeps its calibration.
const CURRENT = { write: 'gl_FragColor = vec4( texColor, 1.0 );', base: 'pow( max( texColor, vec3( 0.0 ) ), vec3( 1.0 / 2.4 ) )', disk: 'sundisc' };

function gradeBody({ base, disk }) {
  return `vec3 skyC = ${base} * skyGain * uSkyTint;
			float sunward = max( cosTheta, 0.0 );
			float band = 1.0 - smoothstep( -0.03, 0.26, direction.y );
			// At the very horizon the dome is exactly the fog colour, sunward too, or the sea ends in a ruled line.
			float clear = smoothstep( 0.0, 0.075, direction.y );
			vec3 horizonC = uHorizon * ( 1.0 + uHaze * pow( sunward, 5.0 ) * clear );
			skyC = mix( skyC, horizonC, band * band * ( 3.0 - 2.0 * band ) );
			skyC += uGlow * ( pow( sunward, 60.0 ) * 1.4 + pow( sunward, 8.0 ) * 0.22 ) * clear * ( 1.0 - ${disk} );
			// The dome stays under the bloom threshold. The sun disk may be brighter, but is capped
			// below the threshold too: an unbounded disk fed the bloom a core that veiled the sky.
			skyC = mix( min( skyC, vec3( .97 ) ), min( skyC, vec3( 1.7 ) ), ${disk} );
			gl_FragColor = vec4( skyC, 1.0 );`;
}

/**
 * Patch a Sky fragment shader with the realm grade. Returns `{ shader, applied }`; `applied` is
 * false (and the shader unchanged) when neither known shader generation matches.
 */
export function gradeSkyShader(fragmentShader) {
  const form = [CURRENT, LEGACY].find((f) => fragmentShader.includes(f.write) && fragmentShader.includes('uniform vec3 up;'));
  if (!form) return { shader: fragmentShader, applied: false };
  const shader = fragmentShader
    .replace('uniform vec3 up;', 'uniform vec3 up;\nuniform float skyGain, uHaze;\nuniform vec3 uSkyTint, uHorizon, uGlow;')
    .replace(form.write, gradeBody(form));
  return { shader, applied: true };
}
