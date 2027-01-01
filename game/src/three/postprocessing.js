// Uses Three.js r180 HDR passes and the original Ability Matrix refraction shader.
// Scene depth is packed exactly as the source soft-particle shaders expect.
import { valleyMist } from './valleyMist.js';
import { LightShafts } from './lightShafts.js';
import { MotionBlur } from './motionBlur.js';
import { DepthOfField } from './depthOfField.js';
import { Color, DepthTexture, HalfFloatType, UnsignedIntType, MeshDepthMaterial, RGBADepthPacking, Vector2, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { cinematicProfile, CinematicGrade } from './cinematic-profile.js';
import { Upscale } from './upscale.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DistortionShader } from '../../../runtime/ability-matrix/packs/sandbox/src/postprocessing/DistortionShader.js';

// Bloom-input cap. The Ability Matrix source shaders were authored for a near-zero bloom
// (source settings: strength 0.03) and carry their brightness in HDR glow values far above 1.
// The game's world bloom is much stronger, so uncapped VFX cores (beams, domes, pillars) flooded
// the whole frame white. Capping only what feeds the bloom keeps the displayed HDR image (and
// hot white cores) untouched while bounding the halo each pixel can spread.
export const BLOOM_INPUT_CEILING = 2.4;
// Luminance hides heat: molten rock at (2.5, 1.0, .15) measures 1.3 and never reached the threshold, nor did any orange
// fire or violet neon. In the dark a strongly coloured light counts by its strongest channel, and a little more. Stone, snow and sky are
// pale (the channels lie close together) and keep measuring as they did, and by day so does everything else.
const HEAT_GLSL = `float v = luminance( texel.xyz );
			float peak = max( texel.r, max( texel.g, texel.b ) ), pure = 1. - min( texel.r, min( texel.g, texel.b ) ) / max( peak, 1e-4 );
			v = mix( v, max( v, peak * 1.25 ), heat * smoothstep( .45, .85, pure ) );`;
/** 0 in daylight .. 1 in the dark, from the colour of the air (linear). Night, a cavernous realm and a storm all darken it. */
export const gloom = (fog) => { if (!fog) return 0; const l = fog.r * .2126 + fog.g * .7152 + fog.b * .0722, t = Math.min(1, Math.max(0, (l - .035) / .3)); return 1 - t * t * (3 - 2 * t); };
/** The bleed of a hot thing into the dark around it: wider and stronger the darker it is, and by day what it always was. */
export const glowFor = (dark, profile) => ({ strength: profile.bloomStrength * (1 + dark), radius: profile.bloomRadius + .34 * dark, heat: dark,
  // Flames and lamps burn at 1.1 to 1.9 and nothing merely lit comes near that at night: the threshold meets them, softly.
  threshold: profile.bloomThreshold - .6 * dark, width: .01 + .35 * dark,
  // A whole field of lava adds up in the wide levels of the blur where a torch does not: in the dark the bleed is held to this.
  limit: dark > .01 ? .32 / (dark * dark) : 1e4 });

function capBloomInput(bloom, ceiling) {
  const m = bloom.materialHighPassFilter;
  m.uniforms.bloomCeiling = { value: ceiling }; m.uniforms.heat = { value: 0 };
  m.fragmentShader = m.fragmentShader
    .replace('uniform float smoothWidth;', 'uniform float smoothWidth;\nuniform float bloomCeiling, heat;')
    .replace('float v = luminance( texel.xyz );', HEAT_GLSL)
    .replace('gl_FragColor = mix( outputColor, texel, alpha );', 'texel.rgb = max( texel.rgb, vec3( 0.0 ) ) * min( 1.0, bloomCeiling / max( v, 1e-4 ) );\n\t\t\ttexel.rgb *= mix( vec3( 1. ), pow( texel.rgb / max( peak, 1e-4 ), vec3( .8 ) ), heat * smoothstep( .45, .85, pure ) );   // the glow of a hot thing is redder than its heart\n\t\t\tgl_FragColor = mix( outputColor, texel, alpha );');
  m.needsUpdate = true;
  const c = bloom.compositeMaterial; c.uniforms.bloomLimit = { value: 1e4 };
  c.fragmentShader = c.fragmentShader.replace('uniform float bloomRadius;', 'uniform float bloomRadius, bloomLimit;')
    .replace('float bloomAlpha', 'bloom /= 1. + max( bloom.r, max( bloom.g, bloom.b ) ) / bloomLimit;\n\t\t\t\t\tfloat bloomAlpha');
  c.needsUpdate = true;
}

// The filmic curve bleaches any colour far over white: a stack of additive fire or lightning became one white blob.
// Highlights are first rolled off by their strongest channel, all three together, so the core stays the spell's colour.
export const HIGHLIGHT_KNEE = 0.95, HIGHLIGHT_LIMIT = 1.8;
export function keepHighlightHue(output) {
  output.material.fragmentShader = output.material.fragmentShader.replace('gl_FragColor = texture2D( tDiffuse, vUv );',
    `gl_FragColor = texture2D( tDiffuse, vUv );
			float peak = max( gl_FragColor.r, max( gl_FragColor.g, gl_FragColor.b ) );
			if ( peak > ${HIGHLIGHT_KNEE} ) {
				const float room = ${(HIGHLIGHT_LIMIT - HIGHLIGHT_KNEE).toFixed(3)};
				float top = ${HIGHLIGHT_KNEE} + room * ( 1.0 - exp( ( ${HIGHLIGHT_KNEE} - peak ) / room ) );
				// The curve mixes the channels a little; the hotter the core, the more of its own colour it is given back.
				vec3 hue = gl_FragColor.rgb / peak;
				gl_FragColor.rgb = top * pow( hue, vec3( 1.0 + 0.9 * smoothstep( ${HIGHLIGHT_KNEE}, 3.0, peak ) ) );
			}`);
  output.material.needsUpdate = true;
}

export function createPostprocessing(renderer, scene, camera, quality) {
  const depthTarget = new WebGLRenderTarget(2, 2);
  depthTarget.texture.generateMipmaps = false;
  const depthMaterial = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  const profile = cinematicProfile(quality);
  let enabled = Boolean((quality.bloom || quality.fxaa || profile.ao) && renderer.extensions.has('EXT_color_buffer_float'));
  const clearColor = new Color(), distortionClear = new Color(.5, .5, 0);
  let mist, shafts, focus, blur, composer, sceneTarget, scenePass, bloom, output, distortionPass, distortionTarget, ao, grade, fxaa, upscale;
  const field = new Vector2(1, 1), surface = new Vector2();
  let checkTarget = true, previousRatio, eased = false, dark = -1;
  if (enabled) {
    // High and Ultra resolve MSAA exactly once, for the scene. The two
    // composer buffers contain only colour and never sample their own depth.
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: !profile.ao });
    composer = new EffectComposer(renderer, target);
    // Pass physical dimensions once instead of reallocating the entire chain
    // for both the previous CSS size and the new size on every rotation.
    composer.setPixelRatio(1);
    scenePass = new RenderPass(scene, camera);
    distortionTarget = new WebGLRenderTarget(2, 2, { type: HalfFloatType });
    distortionTarget.texture.generateMipmaps = false;
    distortionPass = new ShaderPass(DistortionShader);
    distortionPass.uniforms.tDistortion.value = distortionTarget.texture;
    // HDR highlights bloom; pale architecture and skin retain their contrast.
    // Only emissive and VFX highlights bloom. At the old 1.05 threshold sunlit stone and the sky
    // crossed it, and a wide radius spread them into a white veil over every daylight frame.
    if (profile.bloom) bloom = new UnrealBloomPass(new Vector2(1, 1), profile.bloomStrength, profile.bloomRadius, profile.bloomThreshold ?? 1.9);

    grade = new ShaderPass(CinematicGrade);
    // Leaf edges leave partial alpha behind (alpha to coverage); the finished picture is opaque, or the canvas would
    // blend those pixels with the page and speckle every tree. CinematicGrade writes alpha 1.
    fxaa = new ShaderPass(FXAAShader); fxaa.enabled = Boolean(quality.fxaa);
    if (profile.ao) {
      sceneTarget = new WebGLRenderTarget(1, 1, {
        type: HalfFloatType,
        samples: quality.msaa > 1 ? Math.min(quality.msaa, renderer.capabilities.maxSamples) : 0,
        depthTexture: new DepthTexture(1, 1, UnsignedIntType),
      });
      mist = valleyMist(camera, sceneTarget.depthTexture);
      if (profile.shafts) shafts = new LightShafts(camera, sceneTarget.depthTexture, scene, { steps: profile.shafts });
      if (profile.focus) { focus = new DepthOfField(camera, sceneTarget.depthTexture, { taps: profile.focus }); focus.enabled = false; }
      if (profile.motionBlur) blur = new MotionBlur(camera, sceneTarget.depthTexture);
      ao = new GTAOPass(scene, camera, 2, 2);
      ao.blendIntensity = profile.aoIntensity;
      ao.setGBuffer(sceneTarget.depthTexture);
      ao.depthRenderMaterial.uniforms.tDepth.value = sceneTarget.depthTexture;
      // RenderPass normally writes the read buffer. Feed it via GTAO's
      // existing composite so no additional colour copy is needed.
      const draw = scenePass.render;
      scenePass.render = function (gl, write, read) {
        draw.call(this, gl, write, sceneTarget);
        (ao.enabled ? ao : composer.copyPass).render(gl, read, sceneTarget);
      };
      ao.updateGtaoMaterial({ radius: 2.2, thickness: 1, distanceExponent: 1.2, distanceFallOff: 1, samples: profile.aoSamples });
      ao.updatePdMaterial({ radius: 4, depthPhi: 2, normalPhi: 3 });
    }
    output = new OutputPass();
    if (bloom) {
      capBloomInput(bloom, BLOOM_INPUT_CEILING);
      // The bloom pyramid and both AO stages are full-screen colour draws.
      for (const t of [bloom.renderTargetBright, ...bloom.renderTargetsHorizontal, ...bloom.renderTargetsVertical]) t.depthBuffer = false;
      const fit = bloom.setSize.bind(bloom);
      bloom.setSize = (w, h) => {
        const k = Math.min(1, Math.sqrt((1920 * 1080) / (w * h)));
        fit(Math.max(32, Math.round(w * k)), Math.max(32, Math.round(h * k)));
      };
    }
    if (ao) ao.gtaoRenderTarget.depthBuffer = ao.pdRenderTarget.depthBuffer = false;
    if (output) keepHighlightHue(output);
    upscale = new ShaderPass(Upscale); upscale.enabled = false;
    // The grade is display-referred: it shapes the tone-mapped image (S-curve, split tone, vignette) like a LUT.
    for (const pass of [scenePass, mist, shafts, focus, blur, distortionPass, bloom, output, grade, fxaa, upscale].filter(Boolean)) composer.addPass(pass);
  }
  function auxiliary(target, layer, override, color, alpha) {
    const background = scene.background, material = scene.overrideMaterial;
    const mask = camera.layers.mask, previousTarget = renderer.getRenderTarget();
    renderer.getClearColor(clearColor);
    const previousAlpha = renderer.getClearAlpha(), shadowUpdate = renderer.shadowMap.autoUpdate;
    try {
      scene.background = null; scene.overrideMaterial = override;
      camera.layers.set(layer); renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target); renderer.setClearColor(color, alpha);
      renderer.clear(); renderer.render(scene, camera);
    } finally {
      scene.background = background; scene.overrideMaterial = material;
      camera.layers.mask = mask; renderer.shadowMap.autoUpdate = shadowUpdate;
      renderer.setClearColor(clearColor, previousAlpha); renderer.setRenderTarget(previousTarget);
    }
  }
  const targets = [sceneTarget, composer?.renderTarget1, composer?.renderTarget2].filter(Boolean);
  const features = { hdr: enabled, ambientOcclusion: Boolean(ao), lightShafts: Boolean(shafts), motionBlur: Boolean(blur), depthOfField: Boolean(focus), bloom: enabled && profile.bloom, fxaa: enabled && Boolean(quality.fxaa) };
  function releaseAttachments() {
    const all = new Set([...targets, distortionTarget]);
    for (const pass of [bloom, ao, shafts, focus]) if (pass) {
      for (const item of Object.values(pass).flat()) if (item?.isRenderTarget) all.add(item);
    }
    for (const target of all) target?.dispose();
  }
  function disable() {
    if (!enabled) return;
    enabled = false;
    field.copy(surface);
    for (const key of Object.keys(features)) features[key] = false;
    releaseAttachments();
  }
  return {
    /** What the scene is drawn into, or null for the canvas. */
    get sceneTarget() { return enabled ? sceneTarget ?? composer.renderTarget2 : null; },
    get enabled() { return enabled; }, depthTexture: depthTarget.texture,
    /** Live uniforms of the finishing grade (null without the HDR chain); the atmosphere drives them per realm. */
    mist,
    grade: grade?.uniforms ?? null,
    features, disable,
    /** Set while the graphics card cannot keep up even at the lowest resolution: no light shafts, no soft distance, no motion blur. */
    lean: false,
    /** Set when that was not enough: no contact shadows and no bloom either, and the mirror of the water is drawn less often. */
    strained: false,
    /** The live passes, for QA and settings (null without the HDR chain). */
    passes: composer ? { sceneTarget, ao, shafts, focus, blur, distortion: distortionPass, bloom, output, grade, fxaa, upscale } : null,
    /** Pixels the scene is drawn at, whatever the canvas measures. */
    field,
    render(dt, passes = {}) {
      if (passes.depth) {
        auxiliary(depthTarget, 0, depthMaterial, 0xffffff, 1);
      }
      if (enabled && checkTarget && renderer.getContext) {
        // Test the actual HDR attachment after allocation or restore. Unsupported
        // float + depth + MSAA combinations can fail even with the extension.
        const gl = renderer.getContext();
        if (gl.isContextLost()) return;
        const before = renderer.getRenderTarget();
        let complete = false;
        try {
          complete = targets.every(target => {
            renderer.setRenderTarget(target);
            return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
          });
        } catch (error) {
          console.warn('[render] HDR allocation failed', error);
        } finally { renderer.setRenderTarget(before); }
        if (gl.isContextLost()) return;
        checkTarget = false;
        if (!complete) {
          console.warn('[render] Incomplete HDR target, switching to direct rendering');
          disable();
        }
      }
      if (!enabled) { renderer.render(scene, camera); return; }
      distortionPass.enabled = Boolean(passes.distortion);
      grade.uniforms.time.value = (grade.uniforms.time.value + 1.618) % 97;
      // The orbit camera says how open the shutter is: the player's setting, and nothing with reduced motion.
      if (blur) blur.enabled = blur.advance(dt, this.lean ? 0 : camera.userData?.shutter ?? 0, camera.userData?.pace ?? 0);
      if (eased !== this.strained) { eased = this.strained; if (ao) ao.enabled = !eased; if (bloom) bloom.enabled = !eased; }
      if (focus) focus.enabled = !this.lean && focus.ready();
      if (bloom) { dark += (gloom(scene.fog?.color) - dark) * (dark < 0 ? 1 : 1 - Math.exp(-2 * dt)); const g = glowFor(dark = Math.max(0, dark), profile); bloom.strength = g.strength; bloom.radius = g.radius; bloom.threshold = g.threshold; const h = bloom.materialHighPassFilter.uniforms; h.heat.value = g.heat; h.smoothWidth.value = g.width; bloom.compositeMaterial.uniforms.bloomLimit.value = g.limit; }
      if (shafts) shafts.enabled = !this.lean && shafts.ready();
      // RenderPass turns off automatic clears until it finishes. Restore
      // the flag on failures too, or a direct redraw inherits stale depth.
      const autoClear = renderer.autoClear;
      try {
        // Every pass below sees the same moment: the scene's matrices are composed once, not once a pass.
        if (!passes.depth) scene.updateMatrixWorld?.();
        scene.matrixWorldAutoUpdate = false;
        if (passes.distortion) auxiliary(distortionTarget, 2, null, distortionClear, 0);
        composer.render(dt);
      }
      finally { renderer.autoClear = autoClear; scene.matrixWorldAutoUpdate = true; }
    },
    /** Only the offscreen targets change with the frame budget. Assigning canvas.width
     * clears the presented image even when the new dimensions are identical. */
    resize(width, height, pixelRatio, canvasRatio = pixelRatio) {
      if (!(width > 0 && height > 0 && pixelRatio > 0 && canvasRatio > 0)) return;
      const ratio = enabled ? Math.max(canvasRatio, pixelRatio) : pixelRatio;
      const w = Math.max(1, Math.floor(width * ratio)), h = Math.max(1, Math.floor(height * ratio));
      if (surface.x !== w || surface.y !== h || previousRatio !== ratio) {
        renderer.setDrawingBufferSize?.(width, height, ratio);
        surface.set(w, h); previousRatio = ratio;
      }
      field.set(Math.max(1, Math.floor(width * pixelRatio)), Math.max(1, Math.floor(height * pixelRatio)));
      if (upscale) upscale.enabled = !surface.equals(field);
      checkTarget = true;
      blur?.reset();
      if (enabled) {
        sceneTarget?.setSize(field.x, field.y);
        composer.setSize(field.x, field.y);
        ao?.setSize(Math.max(2, Math.round(field.x * profile.aoScale)), Math.max(2, Math.round(field.y * profile.aoScale)));
        fxaa.uniforms.resolution.value.set(1 / field.x, 1 / field.y);
      }
      const dw = Math.max(2, Math.floor(field.x / 2)), dh = Math.max(2, Math.floor(field.y / 2));
      depthTarget.setSize(dw, dh);
      if (enabled) distortionTarget.setSize(dw, dh);
    },
    contextLost() {
      // The passes can keep their CPU data and uniforms. Release attachments
      // now so a later resize cannot delete stale WebGL framebuffers.
      depthTarget.dispose();
      if (enabled) releaseAttachments();
      blur?.reset(); checkTarget = true;
    },
    dispose() {
      depthTarget.dispose(); depthMaterial.dispose(); sceneTarget?.dispose(); distortionTarget?.dispose();
      // GTAOPass r180 omits its sampling and composite programs.
      ao?.gtaoMaterial.dispose(); ao?.blendMaterial.dispose();
      mist?.dispose(); shafts?.dispose(); focus?.dispose(); blur?.dispose(); ao?.dispose(); grade?.dispose(); fxaa?.dispose(); upscale?.dispose(); scenePass?.dispose(); distortionPass?.dispose(); bloom?.dispose(); output?.dispose(); composer?.dispose();
    },
  };
}
