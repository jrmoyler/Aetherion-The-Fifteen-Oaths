# Daylight white veil (sky grade + bloom)

Left: as shipped. Right: after the fix. Same build, same camera, same frame; only the sky grade and bloom settings differ.

![Four realms before and after](realms-before-after.jpg)

**Cause.** `atmosphere.js` graded the Preetham sky by replacing `gl_FragColor = vec4( retColor, 1.0 );` in three's `Sky.js`. three.js 0.185 rewrote that shader (`texColor`, `sundisc`), so the replacement matched nothing and the raw sky radiance reached the HDR chain unclamped. A low bloom threshold (1.05) and wide radius (0.32) then spread it over every daylight frame.

**Fix.** `three/sky-grade.js` patches both shader generations and warns when neither matches. `sky-grade.test.mjs` fails if the installed `Sky.js` stops matching. Bloom now starts at 1.9 with a tight radius (0.12) and strength 0.26, so only emissive and VFX highlights glow. The sun disk is capped at 1.7.

Captured in headless Chromium/SwiftShader at `q=high`. Real-GPU output was not checked.
