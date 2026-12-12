import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MeshStandardMaterial } from 'three';

const TAU = 2 * Math.PI;
const palette = {
  continental: [0x735844, 0x846650, 0x967a60, 0xac9274],
  scorched: [0x241e25, 0x302832, 0x493431, 0xdc5820],
  glacier: [0x1a4f86, 0x4f9fd6, 0xa6dcf4, 0xf0faff],
  stormground: [0x242337, 0x41394f, 0x61536f, 0xb5a2d8],
  glass: [0x20283f, 0x3f456b, 0x647997, 0xc591ab],
  floodplain: [0x164454, 0x205c6b, 0x4f8a8b, 0xb0c9b8]
};

// Main bedrock cuts (x, z, height, breadth, depth, bearing, horizontal slip).
// Field order follows its actual collision layout: a broken escarpment, a
// split upright slab and a stack of offset terraces.
const BEDROCK = [
  [[-.32,-.22,1.37,.57,.39,.18,.29],[.05,.04,1.10,.68,.42,.23,.21],
    [.38,.21,.64,.46,.33,.10,.17],[-.40,.34,.42,.41,.30,.52,.04]],
  [[-.26,-.14,1.78,.42,.29,-.32,-.16],[.28,.13,1.40,.37,.37,-.26,.14],
    [-.36,.37,.49,.47,.30,.22,.04],[.32,-.36,.38,.32,.23,.64,.03]],
  [[-.42,-.08,.64,.45,.42,-.22,.10],[-.06,.10,.89,.60,.50,-.34,.04],
    [.28,.06,1.13,.55,.38,-.19,-.11],[.35,-.30,.49,.43,.29,.11,.06]]
];

function noise(n) {
  const value = Math.sin(n * 74.237 + 18.95) * 43914.37;
  return value - Math.floor(value);
}

// The same centerline shapes the raised water and its moving foam. Bars split
// neighboring lanes in opposite directions as the stream enters the shoal.
export function floodChannel(lane, progress) {
  const side = lane * 0.185;
  const meander = Math.sin(progress * 8.8 + 0.38 * lane) * 0.079
    + Math.sin(progress * 17.6 - 0.24 * lane) * 0.022;
  const split = Math.exp(-((progress - 0.41) ** 2) / 0.016) * Math.sin(lane * 2.2 + 1) * 0.078;
  return side + (meander + split) * Math.sin(progress * Math.PI);
}

/** Lofts irregular, closed cross-sections; vertex colour keeps the cut faces and bedding visible at distance. */
function sculpture(style, variation) {
  const positions = [], colors = [];
  const tint = new Color();
  const seed = variation * 131;
  const swatches = palette[style];
  function face(a, b, c, color, intensity = 1) {
    positions.push(...a, ...b, ...c);
    tint.setHex(color).multiplyScalar(intensity);
    for (let k = 0; k < 3; k++) colors.push(tint.r, tint.g, tint.b);
  }
  // Each section is [centerX, height, centerZ, width, depth, crestSlope].
  function loft(sections, sides, heading, rockSeed, colorAt) {
    let lower;
    sections.forEach(([x, y, z, width, depth, slope], level) => {
      const ring = [];
      for (let i = 0; i < sides; i++) {
        const a = TAU * (i + (noise(seed + rockSeed + i) - 0.5) * 0.37) / sides;
        const chip = 0.8 + 0.2 * noise(seed + rockSeed + i * 11 + level * 0.7);
        const u = width * Math.cos(a) * chip, v = depth * Math.sin(a) * chip;
        ring.push([x + u * Math.cos(heading) - v * Math.sin(heading),
          y + slope * (Math.cos(a) * 0.65 + noise(rockSeed + i * 3) * 0.35),
          z + u * Math.sin(heading) + v * Math.cos(heading)]);
      }
      if (lower) {
        for (let i = 0; i < sides; i++) {
          const j = (i + 1) % sides, col = colorAt(level, i);
          face(lower[i], ring[i], lower[j], col, 0.86 + 0.14 * noise(i + rockSeed));
          face(lower[j], ring[i], ring[j], col, 0.88 + 0.12 * noise(i + rockSeed + 4));
        }
      }
      if (level === sections.length - 1) {
        for (let i = 0; i < sides; i++)
          face(ring[i], [x, y + Math.abs(slope) * 0.35, z], ring[(i + 1) % sides], colorAt(level + 1, i));
      }
      lower = ring;
    });
  }

  if (style === 'continental' || style === 'scorched') {
    const molten = style === 'scorched';
    const bedrock = BEDROCK[variation % BEDROCK.length];
    const plates = molten ? 9 : bedrock.length;
    for (let i = 0; i < plates; i++) {
      const a = i * 2.399 + seed, off = i ? 0.36 + 0.27 * noise(i + seed) : 0;
      const faultDip = 0.07 + noise(i + seed + 21) * 0.19;
      const widthHint = i ? 0.42 : 0.65;
      const [x, z, height, width, depth, heading, slip] = molten ?
        [Math.cos(a)*off, Math.sin(a)*off, i ? 0.38 + 0.84*noise(seed+9*i) : 1.5 + 0.38*noise(seed),
          widthHint, widthHint*0.68, a+0.35, 0.18] : bedrock[i];
      const sections = [];
      for (const t of [0, 0.21, 0.32, 0.35, 0.66, 0.71, 0.94, 1]) {
        const notch = t === 0.32 || t === 0.66 ? 0.8 : 1;
        const taper = 1 - 0.42 * t;
        sections.push([x + t * slip, height * t - 0.06, z + t * faultDip,
          width * taper * notch, depth * taper * notch, (0.02 + faultDip * t) * height]);
      }
      loft(sections, molten ? 6 : 8, heading, i * 19, (l, side) => {
        if (molten && (l === 3 || l === 5) && (side + i) % 4) return swatches[3];
        return swatches[molten ? (side + i + l) % 3 : (l === 3 || l === 5 ? 3 : (i + Math.floor(l / 2)) % 3)];
      });
    }
  } else if (style === 'glacier' || style === 'glass') {
    // Glacier is a pressure ridge of broad, buckled ice plates. The labyrinth
    // is narrower fractured glass with bevels, split crests and tilted faces.
    const ice = style === 'glacier';
    const count = ice ? 6 : 5;
    for (let i = 0; i < count; i++) {
      const a = i * 2.399 + noise(seed + i) * 0.45, lean = 0.34 + 0.15 * noise(seed + 2 * i);
      const off = i ? 0.25 + 0.2 * noise(i + seed) : 0;
      const x = Math.cos(a) * off, z = Math.sin(a) * off;
      const h = ice ? (i ? 0.40 + 0.76 * noise(7 + seed + i) : 1.25) :
        (i ? 0.45 + 1.15 * noise(7 + seed + i) : 1.95);
      const w = ice ? 0.71 : 0.37, d = ice ? 0.36 : 0.16;
      const sections = [[x, -0.04, z, w, d, 0]];
      for (const [t, breadth, cut] of [[0.35, 1, 0.06], [0.77, 0.86, 0.13], [1, 0.6, 0.27]]) {
        sections.push([x + t * Math.cos(a) * lean, t * h, z + t * Math.sin(a) * lean,
          w * breadth, d * breadth, cut * h]);
      }
      loft(sections, ice ? 7 : 5, a + 0.8, i * 16, (l, side) =>
        swatches[l === 4 ? (ice ? 3 : 2) : (side + i + (l === 2 ? 1 : 0)) % (ice ? 3 : 4)]);
      if (ice) {
        // Frost spires: slim, sharp icicle-spears crowd each pressure plate and
        // lean outward; their pale tips carry rime so the ridge reads as ice
        // (not as green-teal crystal) at play distance.
        for (let s = 0; s < 4; s++) {
          const sa = a + (s - 1.5) * 0.55 + noise(seed + i * 9 + s) * 0.3;
          const sx = x + Math.cos(sa) * w * 0.55, sz = z + Math.sin(sa) * d * 1.1;
          const sh = h * (0.55 + 0.6 * noise(seed + i * 5 + s * 3)) + 0.18;
          const lean2 = 0.10 + 0.14 * noise(seed + s + i);
          loft([[sx, -0.03, sz, 0.11, 0.09, 0],
            [sx + Math.cos(sa) * lean2 * 0.4, sh * 0.5, sz + Math.sin(sa) * lean2 * 0.4, 0.075, 0.06, 0.02],
            [sx + Math.cos(sa) * lean2, sh, sz + Math.sin(sa) * lean2, 0.012, 0.01, 0.02]],
          5, sa, 31 * (i * 4 + s), (l, side) => swatches[l >= 2 ? 3 : (side + s) % 2 ? 2 : 1]);
        }
      }
    }
  } else if (style === 'stormground') {
    // Forked fulgurite, rooted in splashes of fused earth.
    for (let i = 0; i < 6; i++) {
      const a = i * 2.399 + seed * 0.11;
      const ca = Math.cos(a), sa = Math.sin(a);
      const h = 0.82 + noise(i * 7 + seed) * 1.1;
      loft([[ca * 0.52, -0.05, sa * 0.52, 0.38, 0.27, 0],
        [0.13 * ca, 0.32, 0.13 * sa, 0.29, 0.24, 0.07],
        [0.34 * ca, h * 0.57, 0.32 * sa, 0.17, 0.14, 0.03],
        [0.18 * ca - 0.19 * sa, h * 0.73, 0.18 * sa + 0.19 * ca, 0.11, 0.09, 0.04],
        [0.72 * ca, h, 0.72 * sa, 0.055, 0.05, 0.08]],
      7, a, 22 * i, (l, side) => swatches[l === 5 ? 3 : (side === 2 ? 2 : (side + i) % 2)]);
    }
  } else {
    // Anabranching flow: dark transparent-looking troughs, broken whitecaps on
    // fast bends and fine mineral gravel exposed between shallow channels.
    for (let channel = -3; channel <= 3; channel++) {
      const side = channel * 0.185, span = Math.sqrt(0.83 ** 2 - side ** 2);
      let previous;
      for (let i = 0; i <= 32; i++) {
        const t = i / 32, z = (t * 2 - 1) * span;
        const x = floodChannel(channel, t);
        const w = Math.sin(Math.PI * t) ** 0.67 * (0.035 + 0.023 * Math.sin(t * 14 + channel * 1.3));
        // Broad, intermittent crests leave stretches of dark water upstream.
        const breaking = Math.max(0, Math.sin(t * 17 + channel * 1.8));
        const row = [[x - w, 0.035, z], [x + 0.1 * w, 0.038 + Math.abs(w) * (0.8 + breaking * 1.8), z], [x + w, 0.032, z]];
        if (previous) {
          for (let j = 0; j < 2; j++) {
            const col = swatches[j && breaking > 0.83 ? 3 : j && breaking > 0.33 ? 2 : j ? 1 : 0];
            face(previous[j], row[j], previous[j + 1], col);
            face(previous[j + 1], row[j], row[j + 1], col);
          }
        }
        previous = row;
      }
    }
    // Gravel bars sit low enough to wade through; current divides around the shoals.
    for (let bar = 0; bar < 3; bar++) {
      const x = [-0.52, 0.19, 0.48][bar], z = [0.2, -0.35, 0.27][bar];
      const stones = [0x405054, 0x58686b, 0x798683];
      for (let i = 0; i < 16; i++) {
        const a = i * 2.399, q = Math.sqrt((i + 1) / 16);
        const cx = x + Math.cos(a) * 0.07 * q, cz = z + Math.sin(a) * 0.18 * q;
        const w = 0.018 + (1 - q) * 0.045, d = w * 1.52;
        loft([[cx, 0.005, cz, w, d, 0], [cx, 0.035, cz, w, d, 0.012],
          [cx, 0.064 + (1 - q) * 0.08, cz, w * 0.6, d * 0.5, 0.01]],
        6, a, 13 * i, (layer, side) => stones[(layer + side + i) % 3]);
      }
    }
  }
  if (style !== 'floodplain') {
    // Collision cover meets the floor through formations specific to its
    // material: overlapping rock ledges, lava toes, ice rafts, branched
    // discharge scars, or a skirt of fallen mirror splinters.
    const groundColors = {
      continental: [0x4f453b,0x8d7760,0xad9477],
      scorched: [0x302427,0x543132,0xf07836],
      glacier: [0x2a6aa4,0x7cc0e8,0xe4f6ff],
      stormground: [0x343039,0x4d4459,0x8e8ca5],
      glass: [0x353745,0x596076,0xa4a6b0]
    }[style];
    for (let i = 0; i < 13; i++) {
      const a = i * 2.399 + seed * 0.27, ca = Math.cos(a), sa = Math.sin(a);
      const reach = 0.75 + 0.42 * noise(i + seed + 1);
      const bend = (noise(seed + i * 5) - 0.5) * 0.54;
      if (style === 'glacier' || style === 'glass' || style === 'continental') {
        const ice = style === 'glacier', earth = style === 'continental';
        const width = earth ? 0.38 : ice ? 0.31 : 0.16;
        const height = (earth ? 0.32 : ice ? 0.21 : 0.12) * (0.65 + 0.5 * noise(seed + i));
        loft([[ca * reach * 0.70,0,sa * reach * 0.70,width,0.17,0.01],
          [ca * reach * 0.76,height * 0.5,sa * reach * 0.76,width * 1.1,0.15,0.05],
          [ca * reach * 0.69,height,sa * reach * 0.69,width * 0.72,0.10,0.10]],
          earth ? 7 : 5, a + bend, seed + i * 9, (l, side) => groundColors[l > 2 ? 2 : (side + i) % 2]);
      } else {
        const lava = style === 'scorched';
        let prev;
        for (let j = 0; j <= 7; j++) {
          const t = j / 7, l = (0.24 + t * 0.8) * reach;
          const jog = bend * Math.sin(t * Math.PI) + Math.sin(j * 3.7 + i) * (lava ? 0.025 : 0.065) * t;
          const x = ca * l - sa * jog, z = sa * l + ca * jog;
          const w = (lava ? 0.12 : 0.065) * (1 - 0.88 * t);
          const row = [[x - sa*w,0.018,z + ca*w],[x,0.026+w*0.6,z],[x + sa*w,0.018,z - ca*w]];
          if (prev) for (let k=0;k<2;k++) {
            const col = groundColors[k && (i+j)%5!==0 ? 2 : (j+i)%2];
            face(prev[k],row[k],prev[k+1],col);
            face(prev[k+1],row[k],row[k+1],col);
          }
          prev=row;
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function addFormation(view, group, style, index, x, z, radius) {
  const geometryKey = `terrain-formation-${style}-${index}`;
  const materialKey = `terrain-cut-${style}`;
  if (!view.geo[geometryKey]) {
    view.geo[geometryKey] = sculpture(style, index);
    view.resources.push(view.geo[geometryKey]);
  }
  if (!view.mat[materialKey]) {
    const polished = style === 'glass' || style === 'glacier' || style === 'floodplain';
    const material = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide,
      roughness: polished ? 0.28 : 0.83, metalness: style === 'glass' ? 0.5 : 0.06 });
    // Minute surface variations soften the broad planar faces. Bedding is
    // continuous across the uplift, whilst ice and glass catch oblique veins.
    const banded = style === 'continental' || style === 'scorched';
    const surfaceLight = {
      // Hot bedding emits inside the seam; broad cooled faces stay dark.
      scorched: `float heat = smoothstep(0.07,0.36,vColor.r-vColor.b);
        totalEmissiveRadiance += vec3(0.42,0.065,0.008)*heat*(0.7+0.3*sin(cutClock*2.8+vCut.x*5.));`,
      // Milky rime gathers along protected edges above deeper blue ice.
      glacier: `float rim = pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),2.8);
        float lamina = smoothstep(0.80,0.99,sin(dot(vCut,vec3(18.,7.,-12.))+sin(vCut.y*8.)));
        totalEmissiveRadiance += vec3(0.055,0.13,0.16)*(0.72*rim+0.18*lamina);`,
      // A grazing angle splits the colour reflected in the mirrored panes.
      glass: `float rim = pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),2.5);
        vec3 iridescence = mix(vec3(0.16,0.045,0.085),vec3(0.035,0.11,0.18),
          0.5+0.5*sin(dot(normal,vec3(11.,4.,9.))+vCut.y*4.));
        totalEmissiveRadiance += iridescence*rim;`,
      stormground: `float arc = pow(max(0.0,sin(12.*vCut.y-cutClock*10.+vCut.x*7.)),12.);
        float vein = pow(max(0.0,sin(25.*vCut.x+14.*vCut.z+sin(vCut.y*7.))),9.);
        totalEmissiveRadiance += vec3(0.14,0.12,0.35)*arc*vein;`
    }[style];
    material.onBeforeCompile = shader => {
      shader.uniforms.cutClock = view.terrainTime;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCut;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut = position;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
        '#include <common>\nvarying vec3 vCut;\nuniform float cutClock;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float grain = sin(dot(vCut,vec3(71.,34.,23.))) * sin(dot(vCut,vec3(32.,67.,45.)));
          float bed = sin(dot(vCut,vec3(${banded ? '3.,49.,7.' : '34.,-9.,21.'}))
            + sin(vCut.z*7.+vCut.y*3.)*.9 + sin(vCut.x*16.)*0.22);
          diffuseColor.rgb *= 0.93 + 0.09*grain + 0.11*bed;
          diffuseColor.rgb += vec3(0.025,0.032,0.034)*smoothstep(0.90,0.998,bed);`);
      if (surfaceLight) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n' + surfaceLight);
    };
    material.customProgramCacheKey = () => `worldshape-cut-${style}-2`;
    view.mat[materialKey] = material;
    view.resources.push(material);
  }
  const mesh = view.mesh(geometryKey, materialKey, group, x, 0, z, radius, 1, radius);
  mesh.name = geometryKey;
  mesh.rotation.y = index * 2.399;
  return mesh;
}
