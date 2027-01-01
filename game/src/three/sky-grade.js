// Realm grade for the Preetham sky dome (three/addons/objects/Sky.js).
//
// The dome is graded by text-patching the upstream fragment shader. three.js r18x rewrote that
// shader (no `retColor`, `sundisk` renamed `sundisc`), and the old patch silently matched nothing:
// the raw Preetham radiance reached the HDR chain unclamped and bloomed into a white veil over
// every daylight frame. This module matches both shader generations and reports a miss loudly.
import { AIR_UNIFORMS } from './aerial.js';

/** Uniforms the grade adds to the sky material. */
export function skyGradeUniforms(Color) {
  return { skyGain: { value: .5 }, uSkyTint: { value: new Color(1, 1, 1) }, uHorizon: { value: new Color('#b5c7c4') }, uGlow: { value: new Color(0, 0, 0) }, uHaze: { value: .6 }, airSun: AIR_UNIFORMS.airSun, airWarm: AIR_UNIFORMS.airWarm,
    uNight: { value: 0 }, uFlow: { value: 1 }, uNightHigh: { value: new Color(0, 0, 0) }, uNightLow: { value: new Color(0, 0, 0) }, uRiver: { value: new Color(0, 0, 0) }, uPole: { value: { x: .5, y: .5, z: .7 } } };
}

// Older Sky.js: a gamma-compressed `retColor` and a `sundisk` mask.
const LEGACY = { write: 'gl_FragColor = vec4( retColor, 1.0 );', base: 'retColor', disk: 'sundisk' };
// r18x Sky.js: linear `texColor` and a `sundisc` mask. The same 1/2.4 compression the old shader
// applied at full daylight (vSunfade = 1) is restored, so `skyGain` keeps its calibration.
const CURRENT = { write: 'gl_FragColor = vec4( texColor, 1.0 );', base: 'pow( max( texColor, vec3( 0.0 ) ), vec3( 1.0 / 2.4 ) )', disk: 'sundisc' };

function gradeBody({ base, disk }) {
  return `vec3 skyC = ${base} * skyGain * uSkyTint;
			if ( uNight > .004 ) {
				// The realm's own dark: its colour overhead, what glows at the skyline, and the river of far suns with its dust.
				float high = max( direction.y, 0.0 );
				vec3 dark = mix( uNightLow, uNightHigh, 1.0 - pow( 1.0 - high, 3.2 ) );
				float off = dot( direction, normalize( uPole ) );
				float cloud = farSuns( direction * 4.0 + 3.0 ) * .6 + farSuns( direction * 11.0 ) * .4;
				float river = exp( - pow( off * 3.4 + ( cloud - .5 ) * .8, 2.0 ) ) * smoothstep( .03, .4, direction.y );
				float dust = farSuns( direction * 6.5 + 9.0 ) * .5 + farSuns( direction * 15.0 ) * .3 + farSuns( direction * 34.0 ) * .2;
				float lane = smoothstep( .3, .72, dust );
				float grain = pow( farSuns( direction * 330.0 ), 6.0 );
				dark += uRiver * uFlow * river * ( .045 + .17 * lane * ( .4 + cloud ) + .65 * grain * ( .25 + lane ) );
				skyC = mix( skyC, dark, uNight );
			}
			float sunward = max( cosTheta, 0.0 );
			float band = 1.0 - smoothstep( -0.03, 0.26, direction.y );
			// At the very horizon the dome is exactly the fog colour, sunward too, or the sea ends in a ruled line.
			float clear = smoothstep( 0.0, 0.075, direction.y );
			// The fog's own sunward warmth (aerial.js), or the land would end in a seam there.
			float airSide = max( 0.0, dot( direction, airSun.xyz ) );
			vec3 horizonC = mix( uHorizon, airWarm.rgb, airSun.w * airSide * airSide * airSide ) * ( 1.0 + uHaze * pow( sunward, 5.0 ) * clear );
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
    .replace('uniform vec3 up;', `uniform vec3 up;
uniform float skyGain, uHaze;
uniform float uNight, uFlow;
uniform vec4 airSun, airWarm;
uniform vec3 uSkyTint, uHorizon, uGlow, uNightHigh, uNightLow, uRiver, uPole;
float farSun( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float farSuns( vec3 p ) {
	vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( mix( farSun( i ), farSun( i + vec3( 1, 0, 0 ) ), f.x ), mix( farSun( i + vec3( 0, 1, 0 ) ), farSun( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
		mix( mix( farSun( i + vec3( 0, 0, 1 ) ), farSun( i + vec3( 1, 0, 1 ) ), f.x ), mix( farSun( i + vec3( 0, 1, 1 ) ), farSun( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}`)
    .replace(form.write, gradeBody(form));
  return { shader, applied: true };
}
