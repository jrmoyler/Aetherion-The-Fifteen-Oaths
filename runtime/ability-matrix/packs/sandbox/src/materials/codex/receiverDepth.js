// The arena's packed WORLD pass contains characters and the stage. Reconstruct
// height along this pixel's perspective ray to distinguish bodies from ground.
// Keep the effect at full strength on empty floor, even in front of the camera.
export const receiverDepthUniforms = /* glsl */ `
  uniform vec2 uResolution;
  uniform sampler2D uSceneDepth;
  uniform float uCameraNear;
  uniform float uCameraFar;
`;

export const receiverDepth = /* glsl */ `
  float bodyBehind(vec3 eyeToFragment) {
    if (isOrthographic) return 0.0;
    float depth = unpackRGBAToDepth(texture2D(uSceneDepth, gl_FragCoord.xy / uResolution));
    if (depth >= 0.999999 || depth <= gl_FragCoord.z) return 0.0;
    float distanceZ = -perspectiveDepthToViewZ(depth, uCameraNear, uCameraFar);
    float height = cameraPosition.y + eyeToFragment.y * distanceZ * gl_FragCoord.w;
    return smoothstep(0.045, 0.24, height) * (1.0 - smoothstep(2.3, 3.2, height));
  }
`;

export const receiverShader = /* glsl */ `
  #include <packing>
  ${receiverDepthUniforms}
  ${receiverDepth}
`;
