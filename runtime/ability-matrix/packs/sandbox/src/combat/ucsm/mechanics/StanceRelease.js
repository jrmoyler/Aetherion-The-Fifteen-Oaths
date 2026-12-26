import { SOVEREIGN_ART } from './SovereignArt.js';
import { BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, Vector3 } from 'three';
import { bindSolidExit, poolGeometry, poolMaterial } from './ConvergenceCounterStanceVfx.js';

// A section is [tangent, height, radial offset, half-width, half-depth].
// Horizontal coordinates are fractions of the actual hit radius; Y is in metres.
const releases = {
  ...SOVEREIGN_ART,
  force: {
    count: 6, metal: 0.65, rough: 0.32, colors: ['#2f4757', '#cfad67', '#98dbee'],
    shape(add) {
      // A deployed escutcheon, with chamfered rim, raised central boss and keel.
      add([[0, 0.03, 0.46, 0.012, 0.01], [0, 0.34, 0.52, 0.093, 0.023], [0, 0.93, 0.61, 0.12, 0.035], [0, 1.09, 0.62, 0.095, 0.018]], 0);
      add([[0, 0.19, 0.51, 0.008, 0.006], [0, 0.65, 0.59, 0.02, 0.015], [0, 1.13, 0.64, 0.014, 0.008]], 1);
      for (const side of [-1, 1]) add([[side*0.01, 0.09, 0.484, 0.006, 0.004], [side*0.098, 0.41, 0.56, 0.009, 0.006],
        [side*0.122, 0.97, 0.617, 0.009, 0.007], [side*0.093, 1.085, 0.623, 0.006, 0.005]], 1);
      add([[0, 0.57, 0.607, 0.008, 0.004], [0, 0.75, 0.629, 0.025, 0.015], [0, 0.89, 0.63, 0.006, 0.005]], 2);
    }
  },
  fire: {
    count: 5, metal: 0.38, rough: 0.55, colors: ['#752c23','#f49035','#ffe294'],
    shape(add) {
      // A long coal-red pinion and four overlapping, swept brass-edged barbs.
      add([[-0.1, 0.04, 0.29, 0.026, 0.019], [-0.04, 0.22, 0.45, 0.056, 0.028], [0.035, 0.71, 0.64, 0.05, 0.024], [0.13, 1.34, 0.75, 0.001, 0.002]], 0);
      for (let j=0;j<4;j++) {
        const z=0.35+j*0.07, h=0.08+j*0.14;
        add([[-0.06+j*0.018, h, z, 0.016, 0.01], [-0.14+j*0.014, h+0.23, z+0.09, 0.043, 0.017],
          [-0.16+j*0.035, h+0.44, z+0.17, 0.028, 0.016], [-0.11+j*0.055, h+0.6, z+0.22, 0.001, 0.002]], 1);
      }
      add([[-0.1, 0.07, 0.3, 0.007, 0.006], [-0.035, 0.28, 0.46, 0.012, 0.009], [0.05, 0.75, 0.65, 0.013, 0.01], [0.13, 1.34, 0.75, 0.002, 0.002]], 2);
    }
  },
  frost: {
    count: 6, metal: 0.22, rough: 0.22, colors: ['#265271','#62a9c0','#d8fbff'],
    shape(add) {
      // Tapered crystal branches grow from a dark glacial socket.
      add([[0, 0.03, 0.49, 0.07, 0.038], [0, 0.21, 0.54, 0.088, 0.049], [0.018, 0.38, 0.57, 0.044, 0.027]], 0);
      add([[0, 0.10, 0.55, 0.035, 0.018], [0, 0.46, 0.57, 0.043, 0.032], [0.017, 1.13, 0.68, 0.033, 0.023], [0.025, 1.54, 0.73, 0.001, 0.002]], 1);
      for (const side of [-1, 1]) {
        add([[0, 0.44, 0.58, 0.021, 0.014], [side*0.055, 0.60, 0.614, 0.022, 0.016], [side*0.09, 0.96, 0.64, 0.001, 0.001]], 2);
        add([[0.009, 0.78, 0.64, 0.019, 0.012], [side*0.033, 0.91, 0.665, 0.018, 0.013], [side*0.061, 1.17, 0.677, 0.001, 0.001]], 1);
      }
    }
  },
  storm: {
    count: 5, metal: 0.43, rough: 0.31, colors: ['#414269','#b288e8','#f0daff'],
    shape(add) {
      // Ground-to-ground discharge: a raised, angular fork with branching returns.
      for (const side of [-1, 1]) {
        add([[side*0.11, 0.03, 0.53, 0.033, 0.024], [side*0.11, 0.21, 0.53, 0.027, 0.018], [side*0.094, 0.41, 0.54, 0.009, 0.006]], 0);
        add([[side*0.095, 0.35, 0.54, 0.011, 0.008], [side*0.124, 0.72, 0.59, 0.013, 0.008],
          [side*0.055, 0.67, 0.61, 0.014, 0.008], [side*0.075, 1.11, 0.64, 0.014, 0.007],
          [side*0.028, 1.03, 0.66, 0.012, 0.007], [0, 1.47, 0.72, 0.005, 0.005]], 1);
        add([[side*0.075, 0.83, 0.617, 0.009, 0.006], [side*0.14, 0.97, 0.63, 0.008, 0.005], [side*0.126, 0.91, 0.65, 0.007, 0.005], [side*0.185, 1.16, 0.66, 0.002, 0.002]], 2);
      }
    }
  },
  water: {
    count: 4, metal: 0.36, rough: 0.2, colors: ['#174b64','#3999a9','#c2f3ec'],
    shape(add) {
      // A breaking wave curls over its own dark face; tapering foam trails
      // continue off the lip rather than forming a second concentric ring.
      add([[-0.04, 0.02, 0.37, 0.18, 0.08], [-0.025, 0.20, 0.48, 0.19, 0.069], [0.01, 0.62, 0.60, 0.186, 0.045],
        [0.075, 1.02, 0.62, 0.136, 0.03], [0.11, 1.13, 0.56, 0.083, 0.022], [0.135, 0.98, 0.5, 0.04, 0.014]], 0);
      add([[-0.11, 0.05, 0.42, 0.025, 0.013], [-0.10, 0.38, 0.54, 0.038, 0.019], [-0.04, 0.78, 0.625, 0.065, 0.024],
        [0.04, 1.08, 0.617, 0.062, 0.018], [0.12, 1.16, 0.55, 0.045, 0.012], [0.15, 0.9, 0.48, 0.012, 0.007]], 1);
      for (let j=0;j<3;j++) add([[-0.025+j*0.044, 0.96+j*0.03, 0.629, 0.015, 0.009], [0.026+j*0.043, 1.16, 0.6, 0.023, 0.012],
        [0.068+j*0.043, 1.23, 0.55, 0.018, 0.008], [0.085+j*0.045, 1.09, 0.5, 0.012, 0.006], [0.094+j*0.043, 0.94-j*0.04, 0.48, 0.002, 0.002]], 2);
    }
  },
  earth: {
    count: 7, metal: 0.12, rough: 0.88, colors: ['#49434a','#98704d','#e1ad62'],
    shape(add) {
      // Alternating tilted fault blocks split on a copper-coloured thrust plane.
      add([[-0.042, 0.01, 0.43, 0.11, 0.09], [-0.033, 0.4, 0.47, 0.136, 0.079], [-0.065, 0.78, 0.54, 0.103, 0.069], [-0.03, 0.91, 0.57, 0.058, 0.043]], 0);
      add([[0.047, 0.02, 0.58, 0.084, 0.078], [0.056, 0.28, 0.635, 0.087, 0.07], [0.069, 0.53, 0.69, 0.073, 0.064], [0.086, 0.59, 0.704, 0.036, 0.035]], 1);
      add([[-0.11, 0.14, 0.49, 0.007, 0.004], [-0.048, 0.32, 0.543, 0.013, 0.007], [-0.058, 0.5, 0.55, 0.007, 0.005], [-0.004, 0.64, 0.578, 0.009, 0.005]], 2);
      add([[0.04, 0.07, 0.645, 0.008, 0.005], [0.084, 0.27, 0.687, 0.009, 0.004], [0.072, 0.48, 0.725, 0.004, 0.004]], 2);
    }
  }
};

function buildPetal(spec, element) {
  const positions = [], colors = [], index = [];
  const palette = spec.colors.map(c => new Color(c));
  const flowing = ['water','fire','nature','poison','holy'].includes(element);
  const segments = { water: 16, fire: 10, frost: 6, force: 8, earth: 8, storm: 6 }[element] ?? 8;
  spec.shape((sections, tone) => {
    const base = positions.length / 3;
    let samples = sections;
    if (flowing) {
      const spine = new CatmullRomCurve3(sections.map(([x,y,z]) => new Vector3(x,y,z)));
      const radii = new CatmullRomCurve3(sections.map((s,i) => new Vector3(s[3],s[4],i)));
      const count = (sections.length - 1) * 5;
      samples = Array.from({ length: count + 1 }, (_,i) => {
        const point = spine.getPoint(i/count), radius = radii.getPoint(i/count);
        return [point.x, point.y, point.z, Math.max(0.001, radius.x), Math.max(0.001, radius.y)];
      });
    }
    for (const [x,y,z,w,d] of samples) {
      for (let k = 0; k < segments; k++) {
        const angle = Math.PI - k * 2 * Math.PI / segments;
        positions.push(x+w*Math.cos(angle), y, z+d*Math.sin(angle));
        colors.push(palette[tone].r, palette[tone].g, palette[tone].b);
      }
    }
    for (let row = 0; row < samples.length-1; row++) {
      for (let k = 0; k < segments; k++) {
        const a = base + row*segments + k, b = base + row*segments + (k+1)%segments;
        index.push(a, b, a+segments, b, b+segments, a+segments);
      }
    }
    const end = base + (samples.length - 1)*segments;
    for (let k = 1; k < segments-1; k++) index.push(base,base+k+1,base+k,end,end+k,end+k+1);
  });
  const geo=new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// Object-space motifs stay registered to each separate crest. The shared
// view clock freezes during pause/reduced motion along with the rest of the rig.
const engravings = {
  ...Object.fromEntries(Object.entries(SOVEREIGN_ART).map(([element, spec]) => [element, `
    float seam = stroke(${spec.engraving});
    diffuseColor.rgb *= .82 + .18 * seam;
    glow += diffuseColor.rgb * (.12 + .5 * seam);
  `])),
  force: `
    float chevron = rel.y * 4.5 + abs(rel.x) * 1.6;
    float borders = stroke(chevron) * smoothstep(.08,.56,abs(rel.x));
    float medallion = stroke(length(vec2(rel.x,rel.y-.68) * vec2(1.0,1.85)) * 4.1);
    float heraldry = max(borders * .62,medallion * (1.0-smoothstep(.2,.42,abs(rel.x))));
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.66,.38,.095),heraldry*.72);
    glow += heraldry * vec3(.15,.075,.015);`,
  earth: `
    float layer = rel.y * 11.0 + rel.x * 1.75 + .32*sin(rel.z*6.0+rel.x*4.0)+.12*sin(rel.x*17.);
    float seam = stroke(layer);
    float grain = sin(dot(rel,vec3(63.0,15.,21.))) * sin(dot(rel,vec3(81.,27.,69.)));
    diffuseColor.rgb *= .78+.17*cos(layer*6.283)+grain*.12;
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.41,.225,.10),seam*.77);
    glow += seam * vec3(.08,.031,.008);`,
  water: `
    float wave = sin(rel.y*8.0+rel.x*3.8-crestTime*2.0)+.65*cos(rel.z*6.0+rel.x*4.+crestTime*1.3);
    float light = pow(max(0.,1.-abs(wave)),6.);
    float foam = smoothstep(.9,1.16,rel.y)*(.55+.45*cos(rel.x*18.+wave*3.));
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.25,.76,.78),light*.49);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.71,.95,.9),foam*.8);
    glow += (.16*light+.13*foam)*vec3(.17,.75,.84);`,
  frost: `
    float spines = stroke(rel.y*7.8 + abs(rel.x)*5.5 + sin(rel.z*6.)*.12);
    float inclusions = sin(rel.y*14.+rel.z*11.) * sin(rel.x*14.+rel.z*19.);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.34,.68,.84),.17+.16*inclusions);
    glow += spines*.20*vec3(.44,.90,1.0);`,
  fire: `
    float barb = rel.y*8.0+rel.x*6.0+sin(rel.z*7.+rel.y*4.)*.45;
    float veins = stroke(barb);
    float heat = .45 + .35*sin(rel.y*8.-crestTime*5.+rel.z*5.);
    diffuseColor.rgb *= .62+.32*heat;
    glow += (veins*.70 + heat*.18)*vec3(1.,.34,.026);`,
  storm: `
    float flash = .5+.5*cos(rel.y*8.-crestTime*11.);
    float filament = pow(flash,5.);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.50,.27,.83),.24);
    glow += vec3(.46,.27,.93) * (.22+.87*filament);`
};

function createReleaseMaterial(view, element, spec) {
  const material = new MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, metalness: spec.metal, roughness: spec.rough,
    flatShading: ['earth','frost','storm'].includes(element), side: DoubleSide,
    emissive: spec.colors[0], emissiveIntensity: 0.22
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.crestTime = view.terrainTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      '#include <common>\nvarying vec3 crestPoint;').replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncrestPoint=position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec3 crestPoint;
      uniform float crestTime;
      float stroke(float v) {
        float phase=abs(fract(v+.5)-.5);
        return 1.-smoothstep(.01,max(.038,min(.24,fwidth(v)*1.1)),phase);
      }`).replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 rel=crestPoint*vec3(4.8,1.,4.8);
      vec3 glow=vec3(0.);
      ${engravings[element]}`).replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += glow;');
  };
  material.customProgramCacheKey = () => 'stance-insignia-'+element;
  return material;
}

function releaseResources(view, element) {
  const spec = releases[element];
  const geometry = poolGeometry(view, 'stanceRelease:'+element, () => buildPetal(spec, element));
  const material = poolMaterial(view, 'stanceReleaseBody:'+element, () => createReleaseMaterial(view, element, spec));
  return { geometry, material };
}

// The same forged crest appears on the held regalia and in the outward
// release. Mirrored shoulder pieces leave a gap through the length of the body.
export function addStanceInsignia(view, group, element) {
  const { geometry, material } = releaseResources(view, element);
  const settings = {
    force: [0.43, 1.12, 1.72, 0.62, 0.41],
    fire: [0.52, 1.09, 1.82, 0.70, 0.63],
    frost: [0.52, 1.13, 1.32, 0.54, 0.44],
    storm: [0.59, 0.95, 1.18, 0.46, 0.43],
    water: [0.46, 1.02, 1.32, 0.63, 0.67],
    earth: [0.43, 0.90, 1.55, 0.59, 0.61],
    crystal: [.61,1.02,2.35,1.24,.28],
    wind: [.56,1.33,2.9,1.05,.87],
    sound: [.49,1.18,2.22,.96,.24],
    nature: [.42,1.2,2.72,1.05,.52],
    poison: [.72,1.18,2.55,.98,.66],
    light: [.43,.74,2.52,1.13,.51],
    holy: [.46,1.25,3.04,1.19,.7]
  };
  const [width, height, scaleX, scaleY, cant] = settings[element] ?? releases[element].fit;
  for (const side of [-1, 1]) {
    const crest = view.mesh(geometry, material, group, side*width, height, -0.33, side*scaleX, scaleY, 0.64);
    crest.name = 'insignia-'+element;
    crest.rotation.set(-0.19, side*0.27, -side*cant);
  }
}

export function addStanceRelease(view, group, element, life, bankFraction) {
  const spec = releases[element];
  const { geometry, material } = releaseResources(view, element);
  for (let index = 0; index < spec.count; index++) {
    const mesh = view.mesh(geometry, material, group);
    mesh.name = 'release-'+element+'-'+index;
    mesh.userData.releasePetal = { element, angle: index*2*Math.PI/spec.count, index, bankFraction };
    bindSolidExit(view, mesh, 'stance', life);
    poseStanceRelease(mesh, 0, false);
  }
}

export function poseStanceRelease(mesh, age, reducedMotion) {
  const {element, angle, index, bankFraction} = mesh.userData.releasePetal;
  const t = reducedMotion ? 1 : Math.min(1, Math.max(0, (age-index%3*0.016)/0.23));
  const rise = 1 - (1-t)**3;
  const follow = reducedMotion ? 0 : Math.max(0, Math.min(1, (age-0.23)/0.38));
  const lift = (0.7 + 0.42*bankFraction) * (index%2 ? 0.93 : 1);
  const reach = 0.64+0.36*rise;
  mesh.scale.set(reach, (0.09+0.91*rise)*lift, reach);
  mesh.rotation.y = angle;
  if (element === 'fire') mesh.rotation.y += (rise-0.5)*0.44 + follow*0.17;
  if (element === 'water') mesh.rotation.y += (rise-0.5)*0.52 + follow*0.12;
  if (element === 'earth') mesh.rotation.z = (index%2 ? 1 : -1)*(0.17*rise+0.06*follow);
  if (element === 'force') mesh.rotation.z = (index%2 ? 1 : -1)*(0.38*(1-rise));
  if (element === 'storm') mesh.scale.y *= reducedMotion ? 1 : 1+0.06*Math.sin(age*48+index);
  if (element === 'frost') mesh.scale.y *= 1-0.17*follow;
  if (element === 'wind' || element === 'light') mesh.rotation.y += (rise-.4)*.54 + follow*.12;
  if (element === 'nature' || element === 'holy') mesh.rotation.z = (index%2 ? -1:1) * .25 * (1-rise);
  if (element === 'sound') mesh.scale.y *= reducedMotion ? 1 : 1+.05*Math.sin(age*29+index);
  const side = index % 2 ? -1 : 1;
  // The later sovereigns previously shared one straight vertical expansion.
  // All secondary travel stays inside the release's authoritative disc.
  const recoil = reducedMotion ? 0 : Math.sin(Math.PI * follow);
  switch (element) {
    case 'crystal':
      // A splayed facet locks upright, catching the rim light in sequence.
      mesh.rotation.z = side * .46 * (1 - rise);
      mesh.scale.y *= 1 + .21 * recoil;
      break;
    case 'poison':
      mesh.rotation.x = .56 * (1 - rise) - .30 * recoil;
      mesh.rotation.z = side * .20 * recoil;
      break;
    case 'cosmic':
      mesh.rotation.y += .49 * rise + .20 * follow;
      mesh.position.y = .25 * recoil * (1 + .3 * side);
      break;
    case 'gravity':
      mesh.scale.x *= 1 - .32 * recoil;
      mesh.scale.z *= 1 - .15 * recoil;
      mesh.scale.y *= 1 + .67 * recoil;
      break;
    case 'shadow':
      mesh.rotation.y += side * (.53 * (1 - rise) - .22 * follow);
      mesh.scale.y *= 1 - .27 * follow;
      break;
    case 'void':
      mesh.rotation.z = side * (.52 * rise - .22 * follow);
      mesh.scale.x *= .85 - .19 * follow;
      mesh.scale.z *= .74;
      mesh.rotation.y += .36;
      break;
    case 'blood': {
      const pulse = reducedMotion ? 0 : Math.sin(Math.PI * Math.min(1, follow * 2.4)) +
        .60 * Math.sin(Math.PI * Math.max(0, Math.min(1, (follow - .54) * 3.15)));
      mesh.scale.y *= 1 + .33 * pulse;
      break;
    }
    case 'arcane':
      mesh.rotation.y += side * (.36 * rise + .19 * follow);
      mesh.rotation.x = .20 * recoil;
      break;
    case 'illusion':
      mesh.position.y = .23 * recoil * (1 + side);
      mesh.rotation.z = side * (.31 * (1 - rise) + .17 * recoil);
      break;
    case 'time': {
      const ratchet = Math.min(1, follow * 4.7) + Math.max(0, Math.min(1, (follow - .52) * 5.1));
      mesh.rotation.y += ratchet * .18;
      break;
    }
    case 'motion':
      mesh.rotation.y += .75 * rise + .24 * follow;
      mesh.scale.x *= 1.08 + .10 * follow;
      mesh.rotation.z = -.39 * recoil;
      break;
    case 'tech':
      mesh.scale.y *= 1 + .46 * Math.max(0, 1 - Math.abs(2 * follow - 1) * 2);
      mesh.rotation.z = side * .18 * (1 - rise);
      break;
  }
}
