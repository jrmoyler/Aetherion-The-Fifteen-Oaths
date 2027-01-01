// The standing forest: every tree on the resident tiles, drawn from one pool per species and distance.
//   near   the full tree, some 7 000 triangles, within a few dozen metres
//   mid    limbs and a quarter of the sprays at twice the size
//   far    one quad per tree, turned to the eye, showing one of eight photographs taken on this device at load.
//          The photographs store colour and surface direction, so far trees are lit by the same sun as near ones.
// Neighbouring ranges overlap by a few metres and trade pixels through a dither, so no tree ever pops.
//
// What is drawn is only what is looked at. Trees are sorted by distance every couple of metres; from that list the eye
// is dealt the ones between the sides of its view, and each shadow map the ones that can throw a shadow into it.
// The sharp map is cast by the middle tree (its leaves are the same sprays, thinned), the wide map by the photograph.
import { GUST, LEAN } from '../realmVegetation.js';
import { scenery } from '../foreground.js';
import * as THREE from 'three';
import { growTree } from './tree-forms.js';
import { paintingLeaves, FOLIAGE } from './leaf-atlas.js';
import { paintingBark } from './bark.js';
import { CROWN_GLOW, CROWN_PARS, PAINTED_VEINS } from './leafLight.js';

const RANGE = { low: [0, 48], medium: [24, 82], high: [38, 125], ultra: [55, 170] }, BLEND = 7, VIEWS = 8;
// The reach (half width in metres) that tells the wide shadow map from the sharp one.
const SPLIT = 100;
// Boughs that carry snow: the taiga's conifers stand in nothing else.
const SNOWY = /^taiga(Spruce|Krumm)/;
const SNOW = /* glsl */`
  float snowDot(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float snowPatch(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1., 0.);
    return mix(mix(mix(snowDot(i), snowDot(i + e.xyy), f.x), mix(snowDot(i + e.yxy), snowDot(i + e.xxy), f.x), f.y), mix(mix(snowDot(i + e.yyx), snowDot(i + e.xyx), f.x), mix(snowDot(i + e.yxx), snowDot(i + e.xxx), f.x), f.y), f.z); }
  vec3 snowed(vec3 leaf, vec3 at, float shade) { return mix(leaf, vec3(.8, .86, .95) * (.55 + .45 * shade), .92 * smoothstep(.72, 1.02, shade * .75 + snowPatch(at * vec3(1.5, 2.6, 1.5)) * .5)); }`;
const canPaint = typeof document !== 'undefined';

/** Leaves let light through: brightest looking up at the sun, still glowing on the shaded side of a lit crown. */
const TRANSMIT = /* glsl */`${CROWN_GLOW}
  // Skylight filters through a crown from every side; without it the undersides go black.
  #if NUM_HEMI_LIGHTS > 0
    reflectedLight.indirectDiffuse += hemisphereLights[0].skyColor * diffuseColor.rgb * vec3(1., 1.08, .7) * RECIPROCAL_PI * .55 * saturate(.6 - .5 * dot(viewMatrix[1].xyz, normal));
  #endif
  #include <lights_fragment_end>`;
// A crown normal may point away from the eye, where Fresnel would turn the leaf to chrome: keep the sheen of a leaf.
const MATTE = /* glsl */`#include <lights_physical_fragment>
  material.specularF90 = .12; material.specularColor *= .6;`;
// Every overlapping card drops the same sub-samples for the same alpha, so wide soft edges line up through a whole crown
// and let the sky glitter through. Keep the soft band to a sliver of the cut-out: smooth outlines, closed crowns.
const EDGE = /* glsl */`
  #ifdef ALPHA_TO_COVERAGE
    { float soft = clamp(fwidth(diffuseColor.a), .002, .3); diffuseColor.a = smoothstep(alphaTest - soft, alphaTest + soft * .4, diffuseColor.a); if (diffuseColor.a < .01) discard; }
  #else
    if (diffuseColor.a < alphaTest) discard;
  #endif`;
// Cards lean toward whoever looks at them, so that fewer are seen edge-on: by nothing when square to the eye, by most at
// 45 degrees, by nothing again when edge-on. Never a jump, and never enough to be caught turning.
const TURN = /* glsl */`
  vec3 leanIn(vec3 at, vec3 mid, vec3 face, vec3 eye) { vec3 turn = cross(face, eye) * dot(face, eye) * .85; float a = length(turn); if (a < 1e-4) return at; turn /= a; vec3 v = at - mid;
    return mid + v * cos(a) + cross(turn, v) * sin(a) + turn * dot(turn, v) * (1. - cos(a)); }`;
const DITHER = /* glsl */`
  { float mark = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    if (vFade.x < mark || 1. - vFade.y < mark) discard; }`;

// A crown between the lens and the hero hides the whole fight, not only the hero: all of that tree thins, crown and wood
// alike, and reads as a tree seen through. It asks where the line of sight passes: under the branches nothing changes.
const ASIDE = /* glsl */`
  { vec3 stem = instanceMatrix[3].xyz, line = uHero - uEye; float size = length(instanceMatrix[1].xyz), wide = uGirth.x * size, len2 = max(dot(line.xz, line.xz), .01);
    float at = clamp(dot(stem.xz - uEye.xz, line.xz) / len2, 0., 1.), off = distance(stem.xz, uEye.xz + line.xz * at);
    float height = (uEye.y + line.y * max(0., at - wide * .5 / sqrt(len2)) - stem.y) / (uGirth.y * size);
    vAside = uHero.y < -9e4 ? 0. : (1. - smoothstep(wide * .6, wide * 1.05, off)) * smoothstep(.1, .26, height) * (1. - smoothstep(.92, 1.08, height)); }`;
const THIN = '\n  if (vAside > 0. && fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) >= 1. - .74 * vAside) discard;';

export function createForest(ctx, motion) {
  const tier = ctx.quality?.name ?? 'high', low = tier === 'low', [nearEnd, midEnd] = RANGE[tier] ?? RANGE.high, shadows = Boolean(ctx.quality?.shadows);
  const eye = { value: new THREE.Vector3() }, sunward = { value: new THREE.Vector3(0, 1, 0) }, kinds = new Map(), stands = new Set(), dummy = new THREE.Object3D();
  /** How far toward the sun a leaf asks for its light: [metres, the depth in metres of the widest shadow map]. */
  const clearing = (metres) => { const { sun, distant } = ctx.scene?.userData?.keyLights ?? {}, lens = (distant ?? sun)?.shadow.camera; return { value: new THREE.Vector2(metres, lens ? lens.far - lens.near : 400) }; };
  const root = new THREE.Group(); root.name = 'Forest'; ctx.scene?.add(root);

  /** Fade range [in from, in to, out from, out to] in metres from the eye, read by both the vertex and the pools. */
  function fading(material, from, to, girth) {
    const sway = material.onBeforeCompile, key = material.customProgramCacheKey?.() ?? '', range = { value: new THREE.Vector4(from ? from - BLEND : -2, from ? from - BLEND * .5 : -1, to - BLEND * .5, to) };
    material.onBeforeCompile = (shader, renderer) => {
      sway?.call(material, shader, renderer); shader.uniforms.uEye = eye; shader.uniforms.uRange = range; shader.uniforms.uHero = scenery.hero; shader.uniforms.uGirth = girth;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        uniform vec3 uEye, uHero; uniform vec2 uGirth; uniform vec4 uRange; varying vec2 vFade; varying float vAside;`).replace('#include <begin_vertex>', `#include <begin_vertex>
        { float away = distance(instanceMatrix[3].xz, uEye.xz); vFade = vec2(smoothstep(uRange.x, uRange.y, away), smoothstep(uRange.z, uRange.w, away)); }${ASIDE}`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFade; varying float vAside;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${DITHER}${THIN}`);
    };
    material.customProgramCacheKey = () => `forest-3-${key}`; scenery.bindScenery(material); return material;
  }
  function leafMaterial(name, sp, height) {
    const maps = sp.atlas, m = new THREE.MeshStandardMaterial({ name, map: maps?.map ?? null, normalMap: maps?.normalMap ?? null, color: maps ? 0xffffff : 0x4c6240, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: sp.needle ? .78 : .56, metalness: 0 });
    m.normalScale.setScalar(.8); m.envMapIntensity = .6; m.alphaToCoverage = (ctx.quality?.msaa ?? 1) > 1; motion.sway(m, sp.key, height, 'leaf');
    const before = m.onBeforeCompile, transmit = { value: new THREE.Vector2(sp.needle ? .7 : 1.15, sp.key === 'blossom' ? .15 : 1) }, clear = clearing(sp.spread * 1.1 + 2);
    m.onBeforeCompile = (shader, renderer) => {
      before(shader, renderer); shader.uniforms.uTransmit = transmit; shader.uniforms.uClear = clear;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 face; varying float vTip;\n${TURN}`).replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 mid = hub.xyz * .01; transformed = leanIn(transformed, mid, face.xyz, normalize((uEye - (instanceMatrix * vec4(mid, 1.)).xyz) * mat3(instanceMatrix))); vTip = hub.w * .01; }`);
      if (SNOWY.test(sp.key)) {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vBough;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBough = vec4(position, color.g);');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vBough;\n${SNOW}`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = snowed(diffuseColor.rgb, vBough.xyz, vBough.w);');
      }
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vTip;`).replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n${CROWN_PARS}`)
        // Mipmaps melt a spray into one paddle. Read a sharper level than the hardware would, and cut closer as the detail
        // goes, so gaps between leaves survive for as long as there are pixels to show them.
        .replace('#include <map_fragment>', `
          { vec4 leaf = texture2D(map, vMapUv, -1.1); diffuseColor *= leaf; vec2 texel = vMapUv * 1024.; float lod = max(0., .5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))) - 1.1);
            diffuseColor.a = (diffuseColor.a - .5) * (1. + lod * .3) + .5 - lod * ${sp.needle ? '.12' : '.035'};
            // A card seen edge-on is a blade, not a leaf: let it dissolve.
            vec3 plane = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); diffuseColor.a *= smoothstep(.02, .3, abs(dot(plane, normalize(vViewPosition)))); }`)
        // The crown decides which way a leaf faces, not which side of the card is seen.
        .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
        .replace('#include <alphatest_fragment>', EDGE).replace('#include <lights_physical_fragment>', MATTE).replace('#include <lights_fragment_end>', (low || !maps ? '' : PAINTED_VEINS) + '\n#define LEAF_TIP vTip\n' + TRANSMIT);
    };
    m.customProgramCacheKey = () => `forest-leaf-2${sp.needle ? '-needle' : ''}${SNOWY.test(sp.key) ? '-snow' : ''}`; return m;
  }
  function depthMaterial(source, sp, height, kind) {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: source.map, alphaTest: kind === 'leaf' ? .4 : 0, side: kind === 'leaf' ? THREE.DoubleSide : THREE.FrontSide });
    return motion.sway(m, sp.key, height, kind);
  }

  /** Photograph the tree from eight sides: colour in one texture, surface direction in the other. */
  function* photograph(sp, tree, again) {
    const renderer = ctx.renderer, size = low ? 128 : nearEnd < 30 ? 256 : 384, targets = again ?? [0, 1].map((i) => { const t = new THREE.WebGLRenderTarget(size * 4, size * 2, { depthBuffer: true, samples: 4 }); t.texture.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.texture.generateMipmaps = true; t.texture.minFilter = THREE.LinearMipmapLinearFilter; t.texture.anisotropy = 4; return t; });
    const half = tree.S / 2, H = tree.H, camera = new THREE.OrthographicCamera(-half, half, H, 0, .1, tree.S * 4), stage = new THREE.Scene();
    const pass = (map, color, cut, normals) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, uniforms: { map: { value: map }, tint: { value: new THREE.Color(color) }, cut: { value: cut } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vC, vAt; void main(){ vUv = uv; vN = normal; vC = color; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; uniform vec3 tint; uniform float cut; varying vec2 vUv; varying vec3 vN, vC, vAt; ${SNOW} void main(){ vec4 t = texture2D(map, vUv); if (t.a < cut) discard;
        // A leaf is smaller than a dot of this picture, and averaged away it leaves a smooth green balloon. Keep what the eye
        // reads as foliage at that range: sprays that catch the light beside others in shade, and gaps between them.
        float spray = 1.; if (cut > 0.) { float fine = snowPatch(vAt * 5.5), broad = snowPatch(vAt * 1.7 + 9.); if (fine * .6 + broad * .4 < .27) discard; spray = .5 + .75 * smoothstep(.25, .75, fine) + .3 * (broad - .3); }
        ${normals ? 'gl_FragColor = vec4(normalize(normalize(vN) + (cut > 0. ? .9 : 0.) * (vec3(snowPatch(vAt * 5.5 + 21.), snowPatch(vAt * 5.5 + 47.), snowPatch(vAt * 5.5 + 83.)) - .5)) * .5 + .5, 1.);' : `gl_FragColor = vec4(${cut && SNOWY.test(sp.key) ? 'snowed(t.rgb * tint * vC, vAt, vC.g)' : 't.rgb * tint * vC * spray'}, 1.);`} }` });
    for (const [n, target] of targets.entries()) {
    yield;
    const save = { target: renderer.getRenderTarget(), alpha: renderer.getClearAlpha(), colour: renderer.getClearColor(new THREE.Color()), auto: renderer.autoClear, shadow: renderer.shadowMap.autoUpdate };
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
      const wood = new THREE.Mesh(tree.near.wood, pass(sp.bark.map, sp.form.wood, 0, n)), leaf = new THREE.Mesh(tree.near.leaf, pass(sp.atlas.map, 0xffffff, .42, n)); stage.clear(); stage.add(wood, leaf);
      renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 0); target.viewport.set(0, 0, size * 4, size * 2); renderer.setRenderTarget(target); renderer.clear();
      for (let v = 0; v < VIEWS; v++) {
        const a = v / VIEWS * Math.PI * 2; camera.position.set(Math.sin(a) * tree.S * 2, 0, Math.cos(a) * tree.S * 2); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
        target.viewport.set(v % 4 * size, (v >> 2) * size, size, size); target.scissor.copy(target.viewport); target.scissorTest = true; renderer.setRenderTarget(target); renderer.render(stage, camera);
      }
      target.scissorTest = false; wood.material.dispose(); leaf.material.dispose();
    renderer.setRenderTarget(save.target); renderer.setClearColor(save.colour, save.alpha); renderer.autoClear = save.auto; renderer.shadowMap.autoUpdate = save.shadow;
    }
    return targets;
  }
  const quad = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
  // Three copies the cut-out and the sides of a caster's own material onto its depth material; this one shows nothing else.
  const unseen = (m) => new THREE.MeshBasicMaterial({ name: 'forest-caster', map: m.alphaTest ? m.map : null, alphaTest: m.alphaToCoverage ? .5 : m.alphaTest, side: m.side, colorWrite: false, depthWrite: false });
  function farMaterial(sp, photos, depth) {
    const uniforms = { uEye: eye, uSunward: sunward, uCrown: { value: sp.spread * .7 + 1 }, uNormals: { value: photos?.[1].texture ?? null }, uRange: { value: new THREE.Vector4(midEnd - BLEND, midEnd - BLEND * .5, 1e6, 2e6) }, uTransmit: { value: new THREE.Vector2(sp.needle ? .7 : 1.15, sp.key === 'blossom' ? .15 : 1) }, uClear: clearing(sp.spread * .5 + 2) };
    const swayed = !depth && Boolean(motion.blown), m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: photos?.[0].texture ?? null, alphaTest: .4, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ name: `forest-far-${sp.key}`, map: photos?.[0].texture ?? null, color: photos ? 0xffffff : 0x4c6240, alphaTest: .34, side: THREE.DoubleSide, roughness: .9, metalness: 0 });
    if (!photos) return m;
    if (!depth) { m.alphaToCoverage = (ctx.quality?.msaa ?? 1) > 1; m.envMapIntensity = .6; }
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms); if (!depth) motion.blown?.(shader, sp.key);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        uniform vec3 uEye; uniform vec4 uRange; varying vec2 vFade, vView; varying vec3 vCell; varying vec3 vTurn;
        ${swayed ? `uniform float windTime; uniform vec2 plantBend, plantBendLate, uTravel;${GUST}${LEAN}` : ''}`)
        // A quad turned to the eye cuts through the one its own shadow is cast by, and half the crown would go dark along a
        // straight line. It asks for its shade from in front of the crown instead: that of hills and other trees remains.
        .replace('#include <shadowmap_vertex>', `#ifdef USE_SHADOWMAP
          worldPosition.xyz += uSunward * uCrown * length(instanceMatrix[1].xyz);
          #endif
#include <shadowmap_vertex>`)
        .replace('uniform vec3 uEye;', 'uniform vec3 uEye, uSunward; uniform float uCrown;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec2 to = ${depth ? 'vec2(viewMatrix[0][2], viewMatrix[2][2])' : 'uEye.xz - instanceMatrix[3].xz'}; float away = distance(instanceMatrix[3].xz, uEye.xz); to /= max(length(to), 1e-4);
          vFade = vec2(smoothstep(uRange.x, uRange.y, away), 0.);
          // Undo the tree's own turn, then stand the quad square to the eye.
          vec2 cs = normalize(instanceMatrix[0].xz); vec2 own = vec2(to.x * cs.x + to.y * cs.y, -to.x * cs.y + to.y * cs.x); vTurn = vec3(cs, 0.);
          transformed = vec3(own.y * position.x, position.y, -own.x * position.x);
          float turn = fract(atan(own.x, own.y) / 6.2831853 + 1.) * ${VIEWS}.; vCell = vec3(floor(turn), mod(floor(turn) + 1., ${VIEWS}.), smoothstep(.25, .75, fract(turn))); vView = uv;
          ${swayed ? 'mat2 axes = mat2(instanceMatrix[0].xz, instanceMatrix[2].xz); transformed.xz += (treeLean(instanceMatrix[3].xz, position.y) * axes) * (instanceMatrix[1].y * position.y / dot(axes[0], axes[0]));' : ''} }`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vFade, vView; varying vec3 vCell; varying vec3 vTurn; uniform sampler2D uNormals; float cover = 1.;
        vec2 cellUv(float c) { c = floor(c + .5); return (vec2(mod(c, 4.), floor(c / 4.)) + clamp(vView, .004, .996)) * vec2(.25, .5); }`)
        .replace('#include <map_fragment>', `vec4 photo = mix(texture2D(map, cellUv(vCell.x)), texture2D(map, cellUv(vCell.y)), vCell.z);
          // A cleared target is black whatever colour it was given (its alpha multiplies in), and that black is mixed into
          // every edge and mip of both photographs: divide it out, or far crowns are drawn with an outline.
          cover = max(photo.a, .06); photo.rgb /= cover; diffuseColor *= vec4(photo.rgb, min(1., photo.a * 1.25));`)
        .replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n${CROWN_PARS}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${depth ? '' : DITHER}`).replace('#include <alphatest_fragment>', EDGE)
        .replace('#include <normal_fragment_begin>', `vec3 surface = mix(texture2D(uNormals, cellUv(vCell.x)).xyz, texture2D(uNormals, cellUv(vCell.y)).xyz, vCell.z) / cover * 2. - 1.;
          surface = vec3(surface.x * vTurn.x - surface.z * vTurn.y, surface.y, surface.x * vTurn.y + surface.z * vTurn.x);
          vec3 normal = normalize((viewMatrix * vec4(surface, 0.)).xyz), nonPerturbedNormal = normal;`)
        .replace('#include <normal_fragment_maps>', '').replace('#include <lights_physical_fragment>', MATTE).replace('#include <lights_fragment_end>', TRANSMIT);
    };
    m.customProgramCacheKey = () => `forest-far-4${depth ? '-depth' : ''}`; return m;
  }

  /** A pool is dealt instances for one viewer: the eye, or (caster) one of the two shadow maps and nothing else. */
  function pool(geometry, material, depth, caster = null) {
    const p = { geometry, material, depth, caster, mesh: null, count: 0, size: 0 };
    p.fit = (n) => {
      if (n <= p.size) return; const mesh = new THREE.InstancedMesh(geometry, material, p.size = Math.ceil(n * 1.4) + 8);
      mesh.name = material.name; mesh.frustumCulled = false; mesh.castShadow = Boolean(caster); mesh.receiveShadow = !low && !caster;
      if (caster) {
        // Present in the scene so the shadow pass finds it, empty to every eye: the count is lent to its own map alone.
        mesh.name = `${material.name}-${caster}-shadow`; mesh.customDepthMaterial = depth; mesh.count = 0;
        mesh.onBeforeShadow = (_r, _o, _c, light) => { mesh.count = (light.right > SPLIT ? 'wide' : 'sharp') === caster ? p.count : 0; }; mesh.onAfterShadow = () => { mesh.count = 0; };
      } else mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(p.size * 3), 3); if (p.mesh) { root.remove(p.mesh); p.mesh.dispose(); } p.mesh = mesh; root.add(mesh);
    };
    p.put = (tree) => { tree.matrix.toArray(p.mesh.instanceMatrix.array, p.count * 16); if (!caster) tree.colour.toArray(p.mesh.instanceColor.array, p.count * 3); p.count++; };
    p.done = () => { if (!p.mesh) return; p.mesh.count = caster ? 0 : p.count; p.mesh.visible = p.count > 0; if (!p.count) return; for (const a of caster ? [p.mesh.instanceMatrix] : [p.mesh.instanceMatrix, p.mesh.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, p.count * a.itemSize); a.needsUpdate = true; } };
    return p;
  }

  function* making(key) {
    let sp = null;
    try {
      const tree = growTree(key); if (!tree) throw new Error('no recipe');
      const form = tree.form; yield;
      const atlas = canPaint ? yield* paintingLeaves(form.leaf, ctx.quality?.handheld || ctx.quality?.name === 'low' ? 512 : 1024) : null, bark = canPaint ? yield* paintingBark(form.bark) : null;
      sp = { key, form, height: tree.H, spread: tree.S, trunk: tree.trunk, needle: Boolean(FOLIAGE[form.leaf].needles), atlas, bark, parts: [], casters: [], resources: [] };
      const add = (tint, geometry, kind, from, to, sharp) => {
        const m = kind === 'leaf' ? leafMaterial(`forest-leaf-${key}`, sp, tree.H) : motion.sway(new THREE.MeshStandardMaterial({ name: `forest-wood-${key}`, map: sp.bark?.map ?? null, normalMap: sp.bark?.normalMap ?? null, color: tint, vertexColors: true, roughness: .93, metalness: 0 }), key, tree.H, 'wood');
        fading(m, from, to, { value: new THREE.Vector2(tree.S * .5, tree.H) }); sp.parts.push({ pool: pool(geometry, m), from: from ? from - BLEND : -1, to, sp, list: [] }); sp.resources.push(m, geometry);
        if (sharp) { const d = depthMaterial(m, sp, tree.H, kind), none = unseen(m); sp.casters.push({ pool: pool(geometry, none, d, 'sharp'), sp, list: [] }); sp.resources.push(d, none); }
      };
      if (nearEnd) { add(form.wood, tree.near.wood, 'wood', 0, nearEnd, false); add(0, tree.near.leaf, 'leaf', 0, nearEnd, false); }
      add(form.wood, tree.mid.wood, 'wood', nearEnd, midEnd, shadows); add(0, tree.mid.leaf, 'leaf', nearEnd, midEnd, shadows);
      const photos = canPaint && ctx.renderer ? yield* photograph(sp, tree) : null, m = farMaterial(sp, photos, false), d = shadows && photos ? farMaterial(sp, photos, true) : null;
      sp.photos = photos; sp.retake = photos && (() => { for (const _ of photograph(sp, tree, photos)); }); sp.far = pool(quad, m); sp.parts.push({ pool: sp.far, from: midEnd - BLEND, to: Infinity, card: true, sp, list: [] });
      if (d) { const none = unseen(m); sp.casters.push({ pool: pool(quad, none, d, 'wide'), card: true, sp, list: [] }); sp.resources.push(none); } sp.resources.push(m, ...(d ? [d] : []), ...(photos ?? []));
    } catch (error) { console.warn('[forest] species unavailable', key, error); sp = null; }
    kinds.set(key, sp); underway.delete(key);
  }
  // A species is grown, painted and photographed once, in steps. Whoever asks first starts it; anyone may finish it.
  const underway = new Map();
  function step(key) { let work = underway.get(key); if (!work) underway.set(key, work = making(key)); work.next(); }
  function species(key) { while (!kinds.has(key)) step(key); return kinds.get(key); }

  const last = new THREE.Vector3(1e9, 0, 0); let stale = true;
  /** Which trees each part may draw from here, by distance alone. */
  function sort() {
    for (const sp of kinds.values()) if (sp) for (const part of sp.parts) part.list.length = 0;
    for (const stand of stands) for (const tree of stand) {
      const d = Math.hypot(tree.x - last.x, tree.z - last.z);
      for (const part of tree.sp.parts) if (d > part.from - 3 && d < part.to + 3) part.list.push(tree);
    }
    stale = false;
  }
  const card = {};
  function deal(part, keep) {
    const p = part.pool; p.fit(part.list.length); p.count = 0;
    for (const tree of part.list) if (!keep || keep(tree)) {
      if (!part.card) { p.put(tree); continue; }
      card.matrix = tree.card ??= new THREE.Matrix4().copy(tree.matrix).scale(dummy.scale.set(part.sp.spread, part.sp.height, part.sp.spread)); card.colour = tree.colour; p.put(card);
    }
    p.done();
  }
  // Only the two sides of the view cull: the ground under a tree may be below the picture while its crown is in it, and
  // the water mirrors the same column of the world.
  const sides = [new THREE.Vector4(), new THREE.Vector4()], turned = new THREE.Matrix4(), seen = new THREE.Matrix4();
  const between = (tree) => sides.every((s) => s.x * tree.x + s.y * tree.y + s.z * tree.z + s.w > -tree.reach);
  function look(camera) {
    camera.updateMatrixWorld(); turned.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const e = turned.elements, before = seen.elements; let same = !stale; for (let i = 0; same && i < 16; i++) same = Math.abs(e[i] - before[i]) < (i > 11 ? .02 : 2e-4); if (same) return false; seen.copy(turned);
    for (const [n, side] of sides.entries()) { const k = n ? -1 : 1; side.set(e[3] + k * e[0], e[7] + k * e[4], e[11] + k * e[8], e[15] + k * e[12]); side.multiplyScalar(1 / Math.hypot(side.x, side.y, side.z)); } return true;
  }
  // A shadow map sees along the sun: a tree matters to it when it stands inside the column the map looks down.
  const maps = { sharp: { x: 1e9, y: 0, z: 0, reach: 0 }, wide: { x: 1e9, y: 0, z: 0, reach: 0 } };
  function shine(name, light, fresh) {
    if (!light?.castShadow) return; const m = maps[name], at = light.target.position, from = light.position, reach = light.shadow.camera.right * Math.SQRT2 + 5;
    let x = from.x - at.x, y = from.y - at.y, z = from.z - at.z; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    if (!fresh && Math.hypot(m.x - at.x, m.y - at.y, m.z - at.z) < 2 && m.sx * x + m.sy * y + m.sz * z > .99995) return; Object.assign(m, { x: at.x, y: at.y, z: at.z, sx: x, sy: y, sz: z });
    const inside = (tree) => { const dx = tree.x - at.x, dy = tree.y - at.y, dz = tree.z - at.z, along = dx * x + dy * y + dz * z; return dx * dx + dy * dy + dz * dz - along * along < (reach + tree.reach) ** 2; };
    for (const sp of kinds.values()) if (sp) for (const part of sp.casters) if (part.pool.caster === name) {
      part.list.length = 0; for (const stand of stands) for (const tree of stand) if (tree.sp === sp && inside(tree)) part.list.push(tree); deal(part);
    }
  }
  return {
    species, root,
    /** Make every species a tile is about to plant, one short step per call. */
    *prepare(keys) { for (const key of keys) while (!kinds.has(key)) { step(key); yield; } },
    /** Photographs live only on the graphics card; a restored context hands them back empty. */
    restore() { for (const sp of kinds.values()) sp?.retake?.(); },
    /** Plant a tile. Returns { trunks: [x, z, radius][], remove() }. */
    plant(list) {
      const stand = [], trunks = [];
      for (const plant of list) {
        const sp = species(plant.key); if (!sp) continue;
        const scale = plant.height / sp.form.H, radius = sp.trunk * scale;
        dummy.position.set(plant.x, plant.y, plant.z); dummy.rotation.set(0, plant.turn, 0); dummy.scale.setScalar(scale); dummy.updateMatrix();
        stand.push({ sp, x: plant.x, y: plant.y + plant.height * .5, z: plant.z, reach: .5 * Math.hypot(plant.height, sp.spread * scale) + 1.5, matrix: dummy.matrix.clone(), colour: plant.colour ?? new THREE.Color(1, 1, 1) });
        // Bushes and dwarf trees are walked through; anything with a real trunk is solid.
        if (radius >= .14) trunks.push([plant.x, plant.z, Math.min(.88, Math.max(.26, radius)), plant.y + plant.height]); // motion: 4th = crown height, so a glider passes over
      }
      stands.add(stand); stale = true;
      return { trunks, remove() { stands.delete(stand); stale = true; } };
    },
    /** Follow the eye: fades move every frame, the sort by distance only every couple of metres. */
    view(position, camera, lights) {
      if (position) { eye.value.copy(position); if (Math.hypot(position.x - last.x, position.z - last.z) > 2.5) { last.copy(position); stale = true; } }
      const fresh = stale, seeing = camera?.isCamera, turned = seeing ? look(camera) : stale; if (stale) sort();
      if (turned) for (const sp of kinds.values()) if (sp) for (const part of sp.parts) deal(part, seeing ? between : null);
      if (lights?.sun) sunward.value.subVectors(lights.sun.position, lights.sun.target.position).normalize();
      if (shadows) { shine('sharp', lights?.sun, fresh); shine('wide', lights?.distant, fresh); }
    },
    stats() { let near = 0, mid = 0, far = 0; for (const sp of kinds.values()) if (sp) { far += sp.far.count; mid += sp.parts.at(-2).pool.count; if (nearEnd) near += sp.parts[0].pool.count; } return { near, mid, far }; },
    dispose() { for (const sp of kinds.values()) if (sp) { for (const part of [...sp.parts, ...sp.casters]) part.pool.mesh?.dispose(); for (const r of sp.resources) r.dispose(); } kinds.clear(); stands.clear(); quad.dispose(); root.removeFromParent(); },
  };
}
