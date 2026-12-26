// The standing forest: every tree on the resident tiles, drawn from one pool per species and distance.
//   near   the full tree, some 8 000 triangles, within a few dozen metres
//   mid    limbs and a quarter of the sprays at twice the size
//   far    one quad per tree, turned to the eye, showing one of eight photographs taken on this device at load.
//          The photographs store colour and surface direction, so far trees are lit by the same sun as near ones.
// Neighbouring ranges overlap by a few metres and trade pixels through a dither, so no tree ever pops.
import * as THREE from 'three';
import { growTree } from './tree-forms.js';
import { paintingLeaves, FOLIAGE } from './leaf-atlas.js';
import { paintingBark } from './bark.js';

const RANGE = { low: [0, 48], medium: [24, 82], high: [38, 125], ultra: [55, 170] }, BLEND = 7, VIEWS = 8;
// Boughs that carry snow: the taiga's conifers stand in nothing else.
const SNOWY = /^taiga(Spruce|Krumm)/;
const SNOW = /* glsl */`
  float snowDot(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float snowPatch(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1., 0.);
    return mix(mix(mix(snowDot(i), snowDot(i + e.xyy), f.x), mix(snowDot(i + e.yxy), snowDot(i + e.xxy), f.x), f.y), mix(mix(snowDot(i + e.yyx), snowDot(i + e.xyx), f.x), mix(snowDot(i + e.yxx), snowDot(i + e.xxx), f.x), f.y), f.z); }
  vec3 snowed(vec3 leaf, vec3 at, float shade) { return mix(leaf, vec3(.8, .86, .95) * (.55 + .45 * shade), .92 * smoothstep(.72, 1.02, shade * .75 + snowPatch(at * vec3(1.5, 2.6, 1.5)) * .5)); }`;
const canPaint = typeof document !== 'undefined';

/** Leaves let light through: brightest looking up at the sun, still glowing on the shaded side of a lit crown. */
const TRANSMIT = /* glsl */`
  #if NUM_DIR_LIGHTS > 0
  { vec3 toSun = directionalLights[0].direction; float facing = dot(normal, toSun);
    float glow = pow(saturate(dot(normalize(vViewPosition), -toSun) * .5 + .5), 5.) * .75 + saturate(.35 - facing * .65) * .5;
    vec3 thin = diffuseColor.rgb * mix(vec3(1.), vec3(1.25, 1.15, .32), uTransmit.y);
    reflectedLight.directDiffuse += directionalLights[0].color * keyShadow * glow * thin * RECIPROCAL_PI * uTransmit.x; }
  #endif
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
const DITHER = /* glsl */`
  { float mark = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    if (vFade.x < mark || 1. - vFade.y < mark) discard; }`;

export function createForest(ctx, motion) {
  const tier = ctx.quality?.name ?? 'high', low = tier === 'low', [nearEnd, midEnd] = RANGE[tier] ?? RANGE.high, shadows = Boolean(ctx.quality?.shadows);
  const eye = { value: new THREE.Vector3() }, kinds = new Map(), stands = new Set(), dummy = new THREE.Object3D();
  const root = new THREE.Group(); root.name = 'Forest'; ctx.scene?.add(root);

  /** Fade range [in from, in to, out from, out to] in metres from the eye, read by both the vertex and the pools. */
  function fading(material, from, to) {
    const sway = material.onBeforeCompile, key = material.customProgramCacheKey?.() ?? '', range = { value: new THREE.Vector4(from ? from - BLEND : -2, from ? from - BLEND * .5 : -1, to - BLEND * .5, to) };
    material.onBeforeCompile = (shader, renderer) => {
      sway?.call(material, shader, renderer); shader.uniforms.uEye = eye; shader.uniforms.uRange = range;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        uniform vec3 uEye; uniform vec4 uRange; varying vec2 vFade;`).replace('#include <begin_vertex>', `#include <begin_vertex>
        { float away = distance(instanceMatrix[3].xz, uEye.xz); vFade = vec2(smoothstep(uRange.x, uRange.y, away), smoothstep(uRange.z, uRange.w, away)); }`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFade;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${DITHER}`);
    };
    material.customProgramCacheKey = () => `forest-${key}`; return material;
  }
  function leafMaterial(name, sp, height) {
    const maps = sp.atlas, m = new THREE.MeshStandardMaterial({ name, map: maps?.map ?? null, normalMap: maps?.normalMap ?? null, color: maps ? 0xffffff : 0x4c6240, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: sp.needle ? .78 : .56, metalness: 0 });
    m.normalScale.setScalar(.8); m.envMapIntensity = .6; m.alphaToCoverage = (ctx.quality?.msaa ?? 1) > 1; motion.sway(m, sp.key, height, 'leaf');
    const before = m.onBeforeCompile, transmit = { value: new THREE.Vector2(sp.needle ? .75 : 1.25, sp.key === 'blossom' ? .15 : 1) };
    m.onBeforeCompile = (shader, renderer) => {
      before(shader, renderer); shader.uniforms.uTransmit = transmit;
      if (SNOWY.test(sp.key)) {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vBough;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBough = vec4(position, color.g);');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vBough;\n${SNOW}`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = snowed(diffuseColor.rgb, vBough.xyz, vBough.w);');
      }
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uTransmit;')
        // Mipmaps melt a spray into one paddle. Read a sharper level than the hardware would, and cut closer as the detail
        // goes, so gaps between leaves survive for as long as there are pixels to show them.
        .replace('#include <map_fragment>', `
          { vec4 leaf = texture2D(map, vMapUv, -1.1); diffuseColor *= leaf; vec2 texel = vMapUv * 1024.; float lod = max(0., .5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))) - 1.1);
            diffuseColor.a = (diffuseColor.a - .5) * (1. + lod * .3) + .5 - lod * ${sp.needle ? '.12' : '.035'};
            // A card seen edge-on is a blade, not a leaf: let it dissolve.
            vec3 plane = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); diffuseColor.a *= smoothstep(.02, .3, abs(dot(plane, normalize(vViewPosition)))); }`)
        // The crown decides which way a leaf faces, not which side of the card is seen.
        .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
        .replace('#include <alphatest_fragment>', EDGE).replace('#include <lights_physical_fragment>', MATTE).replace('#include <lights_fragment_end>', TRANSMIT);
    };
    m.customProgramCacheKey = () => `forest-leaf${sp.needle ? '-needle' : ''}${SNOWY.test(sp.key) ? '-snow' : ''}`; return m;
  }
  function depthMaterial(source, sp, height, kind) {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: source.map, alphaTest: kind === 'leaf' ? .4 : 0, side: kind === 'leaf' ? THREE.DoubleSide : THREE.FrontSide });
    return motion.sway(m, sp.key, height, kind);
  }

  /** Photograph the tree from eight sides: colour in one texture, surface direction in the other. */
  function* photograph(sp, tree, again) {
    const renderer = ctx.renderer, size = low ? 128 : 256, targets = again ?? [0, 1].map((i) => { const t = new THREE.WebGLRenderTarget(size * 4, size * 2, { depthBuffer: true, samples: 4 }); t.texture.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.texture.generateMipmaps = true; t.texture.minFilter = THREE.LinearMipmapLinearFilter; t.texture.anisotropy = 4; return t; });
    const half = tree.S / 2, H = tree.H, camera = new THREE.OrthographicCamera(-half, half, H, 0, .1, tree.S * 4), stage = new THREE.Scene();
    const pass = (map, color, cut, normals) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, uniforms: { map: { value: map }, tint: { value: new THREE.Color(color) }, cut: { value: cut } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vC, vAt; void main(){ vUv = uv; vN = normal; vC = color; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; uniform vec3 tint; uniform float cut; varying vec2 vUv; varying vec3 vN, vC, vAt; ${SNOW} void main(){ vec4 t = texture2D(map, vUv); if (t.a * 1.25 < cut) discard; ${normals ? 'gl_FragColor = vec4(normalize(vN) * .5 + .5, 1.);' : `gl_FragColor = vec4(${cut && SNOWY.test(sp.key) ? 'snowed(t.rgb * tint * vC, vAt, vC.g)' : 't.rgb * tint * vC'}, 1.);`} }` });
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
  function farMaterial(sp, photos, depth) {
    const uniforms = { uEye: eye, uNormals: { value: photos?.[1].texture ?? null }, uRange: { value: new THREE.Vector4(midEnd - BLEND, midEnd - BLEND * .5, 1e6, 2e6) }, uTransmit: { value: new THREE.Vector2(.8, sp.key === 'blossom' ? .15 : 1) } };
    const m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: photos?.[0].texture ?? null, alphaTest: .4, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ name: `forest-far-${sp.key}`, map: photos?.[0].texture ?? null, color: photos ? 0xffffff : 0x4c6240, alphaTest: .34, side: THREE.DoubleSide, roughness: .9, metalness: 0 });
    if (!photos) return m;
    if (!depth) { m.alphaToCoverage = (ctx.quality?.msaa ?? 1) > 1; m.envMapIntensity = .6; }
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        uniform vec3 uEye; uniform vec4 uRange; varying vec2 vFade, vView; varying vec3 vCell; varying vec3 vTurn;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec2 to = ${depth ? 'vec2(viewMatrix[0][2], viewMatrix[2][2])' : 'uEye.xz - instanceMatrix[3].xz'}; float away = distance(instanceMatrix[3].xz, uEye.xz); to /= max(length(to), 1e-4);
          vFade = vec2(smoothstep(uRange.x, uRange.y, away), 0.);
          // Undo the tree's own turn, then stand the quad square to the eye.
          vec2 cs = normalize(instanceMatrix[0].xz); vec2 own = vec2(to.x * cs.x + to.y * cs.y, -to.x * cs.y + to.y * cs.x); vTurn = vec3(cs, 0.);
          transformed = vec3(own.y * position.x, position.y, -own.x * position.x);
          float turn = fract(atan(own.x, own.y) / 6.2831853 + 1.) * ${VIEWS}.; vCell = vec3(floor(turn), mod(floor(turn) + 1., ${VIEWS}.), smoothstep(.25, .75, fract(turn))); vView = uv; }`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vFade, vView; varying vec3 vCell; varying vec3 vTurn; uniform sampler2D uNormals; uniform vec2 uTransmit; float cover = 1.;
        vec2 cellUv(float c) { c = floor(c + .5); return (vec2(mod(c, 4.), floor(c / 4.)) + clamp(vView, .004, .996)) * vec2(.25, .5); }`)
        .replace('#include <map_fragment>', `vec4 photo = mix(texture2D(map, cellUv(vCell.x)), texture2D(map, cellUv(vCell.y)), vCell.z);
          // A cleared target is black whatever colour it was given (its alpha multiplies in), and that black is mixed into
          // every edge and mip of both photographs: divide it out, or far crowns are drawn with an outline.
          cover = max(photo.a, .06); photo.rgb /= cover; diffuseColor *= vec4(photo.rgb, min(1., photo.a * 1.25));`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${depth ? '' : DITHER}`).replace('#include <alphatest_fragment>', EDGE)
        .replace('#include <normal_fragment_begin>', `vec3 surface = mix(texture2D(uNormals, cellUv(vCell.x)).xyz, texture2D(uNormals, cellUv(vCell.y)).xyz, vCell.z) / cover * 2. - 1.;
          surface = vec3(surface.x * vTurn.x - surface.z * vTurn.y, surface.y, surface.x * vTurn.y + surface.z * vTurn.x);
          vec3 normal = normalize((viewMatrix * vec4(surface, 0.)).xyz), nonPerturbedNormal = normal;`)
        .replace('#include <normal_fragment_maps>', '').replace('#include <lights_physical_fragment>', MATTE).replace('#include <lights_fragment_end>', TRANSMIT);
    };
    m.customProgramCacheKey = () => `forest-far-2${depth ? '-depth' : ''}`; return m;
  }

  function pool(geometry, material, depth, cast) {
    const p = { geometry, material, depth, cast, mesh: null, count: 0, size: 0 };
    p.fit = (n) => {
      if (n <= p.size) return; const mesh = new THREE.InstancedMesh(geometry, material, p.size = Math.ceil(n * 1.4) + 8);
      mesh.name = material.name; mesh.frustumCulled = false; mesh.castShadow = cast; mesh.receiveShadow = !low; if (depth) mesh.customDepthMaterial = depth;
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(p.size * 3), 3); if (p.mesh) { root.remove(p.mesh); p.mesh.dispose(); } p.mesh = mesh; root.add(mesh);
    };
    p.put = (tree) => { tree.matrix.toArray(p.mesh.instanceMatrix.array, p.count * 16); tree.colour.toArray(p.mesh.instanceColor.array, p.count * 3); p.count++; };
    p.done = () => { if (!p.mesh) return; p.mesh.count = p.count; p.mesh.visible = p.count > 0; for (const a of [p.mesh.instanceMatrix, p.mesh.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, p.count * a.itemSize); a.needsUpdate = true; } };
    return p;
  }

  function* making(key) {
    let sp = null;
    try {
      const tree = growTree(key); if (!tree) throw new Error('no recipe');
      const form = tree.form; yield;
      const atlas = canPaint ? yield* paintingLeaves(form.leaf) : null, bark = canPaint ? yield* paintingBark(form.bark) : null;
      sp = { key, form, height: tree.H, spread: tree.S, trunk: tree.trunk, needle: Boolean(FOLIAGE[form.leaf].needles), atlas, bark, parts: [], resources: [] };
      const add = (tint, geometry, kind, from, to, cast) => {
        const m = kind === 'leaf' ? leafMaterial(`forest-leaf-${key}`, sp, tree.H) : motion.sway(new THREE.MeshStandardMaterial({ name: `forest-wood-${key}`, map: sp.bark?.map ?? null, normalMap: sp.bark?.normalMap ?? null, color: tint, vertexColors: true, roughness: .93, metalness: 0 }), key, tree.H, 'wood');
        fading(m, from, to); const p = pool(geometry, m, cast ? depthMaterial(m, sp, tree.H, kind) : null, cast); sp.parts.push({ pool: p, from: from ? from - BLEND : -1, to }); sp.resources.push(m, geometry, ...(p.depth ? [p.depth] : []));
      };
      if (nearEnd) { add(form.wood, tree.near.wood, 'wood', 0, nearEnd, shadows); add(0, tree.near.leaf, 'leaf', 0, nearEnd, shadows); }
      add(form.wood, tree.mid.wood, 'wood', nearEnd, midEnd, shadows); add(0, tree.mid.leaf, 'leaf', nearEnd, midEnd, shadows);
      const photos = canPaint && ctx.renderer ? yield* photograph(sp, tree) : null, m = farMaterial(sp, photos, false), d = shadows && photos ? farMaterial(sp, photos, true) : null;
      sp.photos = photos; sp.retake = photos && (() => { for (const _ of photograph(sp, tree, photos)); }); sp.far = pool(quad, m, d, Boolean(d)); sp.parts.push({ pool: sp.far, from: midEnd - BLEND, to: Infinity, card: true }); sp.resources.push(m, ...(d ? [d] : []), ...(photos ?? []));
    } catch (error) { console.warn('[forest] species unavailable', key, error); sp = null; }
    kinds.set(key, sp); underway.delete(key);
  }
  // A species is grown, painted and photographed once, in steps. Whoever asks first starts it; anyone may finish it.
  const underway = new Map();
  function step(key) { let work = underway.get(key); if (!work) underway.set(key, work = making(key)); work.next(); }
  function species(key) { while (!kinds.has(key)) step(key); return kinds.get(key); }

  const last = new THREE.Vector3(1e9, 0, 0); let stale = true;
  function sort() {
    const buckets = new Map();
    for (const stand of stands) for (const tree of stand) {
      const d = Math.hypot(tree.x - last.x, tree.z - last.z);
      for (const part of tree.sp.parts) if (d > part.from - 3 && d < part.to + 3) { let list = buckets.get(part); if (!list) buckets.set(part, list = []); list.push(tree); }
    }
    for (const sp of kinds.values()) if (sp) for (const part of sp.parts) {
      const list = buckets.get(part) ?? [], p = part.pool; p.fit(list.length); p.count = 0;
      if (part.card) for (const tree of list) { tree.card ??= new THREE.Matrix4().copy(tree.matrix).scale(dummy.scale.set(sp.spread, sp.height, sp.spread)); p.put({ matrix: tree.card, colour: tree.colour }); } else for (const tree of list) p.put(tree);
      p.done();
    }
    stale = false;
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
        stand.push({ sp, x: plant.x, z: plant.z, matrix: dummy.matrix.clone(), colour: plant.colour ?? new THREE.Color(1, 1, 1) });
        // Bushes and dwarf trees are walked through; anything with a real trunk is solid.
        if (radius >= .14) trunks.push([plant.x, plant.z, Math.min(.88, Math.max(.26, radius)), plant.y + plant.height]); // motion: 4th = crown height, so a glider passes over
      }
      stands.add(stand); stale = true;
      return { trunks, remove() { stands.delete(stand); stale = true; } };
    },
    /** Follow the eye: fades move every frame, the pools are only dealt again every couple of metres. */
    view(position) {
      if (position) { eye.value.copy(position); if (Math.hypot(position.x - last.x, position.z - last.z) > 2.5) { last.copy(position); stale = true; } }
      if (stale) sort();
    },
    stats() { let near = 0, mid = 0, far = 0; for (const sp of kinds.values()) if (sp) { far += sp.far.count; mid += sp.parts.at(-2).pool.count; if (nearEnd) near += sp.parts[0].pool.count; } return { near, mid, far }; },
    dispose() { for (const sp of kinds.values()) if (sp) { for (const part of sp.parts) part.pool.mesh?.dispose(); for (const r of sp.resources) r.dispose(); } kinds.clear(); stands.clear(); quad.dispose(); root.removeFromParent(); },
  };
}
