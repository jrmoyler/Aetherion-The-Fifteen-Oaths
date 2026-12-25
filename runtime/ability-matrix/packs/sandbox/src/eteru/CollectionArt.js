import {
  AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial
} from 'three';
import { t as playBlade } from '../vendor/eteru/bladeScore.js';

// The same timed contacts that emit dust in the source now throw hot slivers.
// Each sliver has a bevel, a taper and its own ballistic arc. One draw per
// active effect, no extra particles on the CPU or per-frame buffer uploads.
function shrapnel(state, fx, blade) {
  const origin = [], launch = [], shape = [], indices = [];
  let seed = state.seed;
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  function hit(when, [x, y, z], strength) {
    const count = Math.ceil((state.lod > 1 ? 10 : 18) * strength);
    for (let i = 0; i < count; i++) {
      const a = Math.PI * 2 * (i + rand()) / count;
      const distance = (.8 + rand() * 2.8) * Math.sqrt(strength);
      const dx = Math.cos(a) * distance, dz = Math.sin(a) * distance;
      const rise = (.48 + 2 * rand()) * strength;
      const start = when + rand() * .048;
      const life = Math.min(.99 - start, .22 + .31 * rand());
      const width = (.05 + rand() * .108) * Math.sqrt(strength);
      const n = origin.length / 3;
      for (const [u, v] of [[0,0],[.68,-1],[.6,0],[.68,1],[1,0]]) {
        origin.push(x,y,z);
        launch.push(dx,rise,dz,start);
        shape.push(u,v,width,life);
      }
      indices.push(n,n+1,n+2, n,n+2,n+3, n+1,n+4,n+2, n+2,n+4,n+3);
    }
  }
  if (blade) playBlade(Math.floor(state.variant / 10), { hit });
  else {
    hit(.08, [0, .1, 0], .78);
    hit(.36, [0, .08, 0], 1.16);
    hit(.57, [0, .12, 0], .65);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(origin, 3));
  geometry.setAttribute('launch', new Float32BufferAttribute(launch, 4));
  geometry.setAttribute('shape', new Float32BufferAttribute(shape, 4));
  geometry.setIndex(indices);
  const phase = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: {
      phase, ember: { value: new Color(state.colors[1]) }, edge: { value: new Color(state.colors[2]) }
    },
    vertexShader: `
      uniform float phase;
      attribute vec4 launch, shape;
      varying vec3 facet;
      void main(){
        float age = (phase - launch.w) / shape.w;
        float p = clamp(age - (1. - shape.x) * .28, 0., 1.);
        float envelope = smoothstep(0., .06, age) * (1. - smoothstep(.54, 1., age));
        vec3 path = launch.xyz * p;
        path.y = launch.y * 4. * p * (1. - p);
        vec4 center = modelViewMatrix * vec4(position + path, 1.);
        vec2 tangent = mat3(modelViewMatrix)[0].xy * launch.x
          + mat3(modelViewMatrix)[1].xy * launch.y * (4. - 8. * p)
          + mat3(modelViewMatrix)[2].xy * launch.z;
        center.xy += vec2(-tangent.y,tangent.x) / max(.001,length(tangent)) * shape.y * shape.z * envelope;
        gl_Position = projectionMatrix * center;
        facet = vec3(shape.xy, envelope);
      }`,
    fragmentShader: `
      uniform vec3 ember, edge;
      varying vec3 facet;
      void main(){
        float ridge = (1. - abs(facet.y)) * facet.x;
        vec3 color = mix(ember, edge, ridge * ridge);
        gl_FragColor = vec4(color * (.83 + .35 * facet.y), facet.z * (.65 + .35 * facet.x));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, forceSinglePass: true
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.name = 'Contact slivers';
  mesh.renderOrder = 9;
  fx.group.add(mesh);
  return {
    group: fx.group, duration: fx.duration,
    update(t) { phase.value = t / fx.duration; fx.update(t); },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
      fx.dispose();
    }
  };
}

function lift(state, gain) {
  // Work in linear light and preserve dark shadow detail in the first stop.
  state.colors = state.colors.map((c, i) =>
    '#' + new Color(c).multiplyScalar(i === 1 ? gain : Math.sqrt(gain)).getHexString());
}

export function collectionArt(state, createVFX) {
  const { id, kind } = state;
  if (kind === 'volley' && (id <= 1300 || id === 4557 || id === 4558)) {
    // Only widen the emissive trail and payload. Moving the root would
    // detach the missile from its lane and the contact from the target.
    const fx = createVFX(state);
    fx.group.traverse(({ material }) => {
      if (!material?.isShaderMaterial) return;
      material.vertexShader = material.vertexShader
        .replace('float size=unit*(order0', 'float size=2.15*unit*(order0')
        .replace('float factor=unit*life', 'float factor=1.48*unit*life')
        .replace('float rad=unit*(.06+sqrt(impact)', 'float rad=1.38*unit*(.06+sqrt(impact)');
    });
    return fx;
  }
  if (kind === 'blade' && id <= 2240) {
    lift(state, 1.48);
    state.scale = id <= 2140 ? 1.26 : 1.1;
    return shrapnel(state, createVFX(state), true);
  }
  if (kind === 'frontier') {
    lift(state, 1.64);
    state.scale = 1.21;
    return shrapnel(state, createVFX(state), false);
  }
  if (kind === 'tracks') {
    const delicate = state.variant >= 110 && state.variant < 130;
    state.scale = delicate ? 1.91 : 1.66;
    if (state.variant % 10 === 6) state.colors[2] = '#ffd1a4';
    lift(state, 1.75);
    const fx = createVFX(state);
    fx.group.traverse(({ name, material }) => {
      if (name !== 'Tracks · imprint') return;
      // Derive a moving lip from the footprint's signed-distance field.
      // Match the original gait, erosion, weight transfer and surface.
      material.fragmentShader = material.fragmentShader.replace('alpha*=ttl*gate', `
        float lip = 1. - smoothstep(.009, .057 + width, abs(d));
        float sweep = exp(-abs(p.y + .5 - 1.8 * age) * 9.);
        float rim = lip * (.58 + .32 * matter) * (1. - erosion);
        col += mix(c1, c2, .46 + sweep * .54) * rim * (.84 + sweep);
        alpha = max(alpha, rim);
        alpha*=ttl*gate`);
    });
    return fx;
  }
  if (kind === 'plumes') {
    if (id === 1334) state.density *= 2;
    const wispy = id >= 1333 && id <= 1340 || id >= 1381 && id <= 1388 || id >= 1477 && id <= 1484;
    state.girth = wispy ? 1.62 : id >= 1493 ? 1.45 : 1.07;
    state.stretch = id >= 1445 && id <= 1452 ? .74 : id >= 1493 ? 1.3 : .91;
    lift(state, wispy ? 2.35 : 1.72);
    if (id >= 1429 && id <= 1436) {
      state.girth = 1.93;
      state.stretch = 1.6;
      state.density *= 1.46;
      state.colors = ['#517ead','#cee6ff','#ffffff'];
    }
    if (id >= 1493 && id <= 1500 || [1365,1366,1373,1374,1375,1376,1378,1437,1438,1453,1454,1456,1459].includes(id)) {
      return shrapnel(state, createVFX(state), false);
    }
    if (wispy) {
      const fx = createVFX(state);
      fx.group.traverse(({ material }) => {
        if (!material?.isShaderMaterial) return;
        // Ground-level ash crosses the arena floor at a shallow angle.
        // Feather the dense lower edge before the floor depth test cuts it.
        material.fragmentShader = material.fragmentShader
          .replace('alpha=sat(alpha*flow.x*ramp);', 'alpha=sat(2.35*alpha*flow.x*ramp);');
        if (id === 1381) {
          material.fragmentShader = material.fragmentShader
            .replace('smoothstep(-.05,.092,y)', 'smoothstep(.01,.48,y)');
        }
      });
      return fx;
    }
  }
  if (kind === 'cataclysm') {
    if (id >= 1513 && id <= 1524 || id >= 1585 && id <= 1596) state.stretch = .78;
    if (id >= 1645 && id <= 1656) state.girth = .76;
  }
  if (kind === 'elemental' && (id <= 1870 || id >= 1941 && id <= 1950)) {
    lift(state, 1.72);
    state.scale = id >= 1821 && id <= 1830 ? .86 : 1.12;
  }
  if (fine.has(id) || kind === 'umbra') {
    lift(state, kind === 'umbra' ? 2.15 : 1.6);
    state.scale = kind === 'umbra' ? 1.09 : 1.31;
  }
  if (flares.has(id) || kind === 'tempest' || id >= 4291 && id <= 4300) {
    // Preserve separate threads and spokes through the peak of the burst.
    state.density *= .78;
    lift(state, .47);
    if (kind !== 'tempest') {
      const fx = createVFX(state);
      // Keep the erupting column below the arena HUD without narrowing
      // its ground footprint or shifting the landing point.
      if (id === 3624) fx.group.scale.y *= .69;
      fx.group.traverse(({ material }) => {
        if (material?.blending !== AdditiveBlending || !material.isShaderMaterial) return;
        const opacity = id === 4515 ? '.20' : veryBright.has(id) ? '.34' : '.56';
        material.fragmentShader = material.fragmentShader.replace('#include <colorspace_fragment>',
          `gl_FragColor.a *= ${opacity};\n#include <colorspace_fragment>`);
      });
      return fx;
    }
  }
  if (id >= 4888 && id <= 4891) {
    // Backlight the leading wisp using the integrated optical depth.
    state.girth = 1.27;
    const fx = createVFX(state);
    fx.group.traverse(({ material }) => {
      if (!material?.isShaderMaterial) return;
      material.fragmentShader = material.fragmentShader.replace('vec4(emission,opacity)',
        'vec4(emission + vec3(.28,.39,.54) * opacity * (1. - opacity), min(1., opacity * 1.45))');
    });
    return fx;
  }
  if (kind === 'judgment' || kind === 'bolide' || kind === 'siege') {
    state.scale = kind === 'siege' ? .65 : .78;
  }
  if (id === 4810 || id === 4811) state.stretch = .82;
  if (kind === 'atlas' || kind === 'atelier' || kind === 'legends' || kind === 'electric') {
    state.scale = kind === 'electric' ? 1.15 : 1.45;
    if (id === 4852 || id === 4853 || id === 4794 || id === 4798) state.scale = 1.9;
    if (id === 4786 || id === 4789 || id === 4790 || id === 4791) state.stretch = .84;
    lift(state, 1.27);
  }
  return createVFX(state);
}

// Exceptions found on the three-pose contact sheets. Restrict corrections
// to faint silhouettes and saturated cores within otherwise clear families.
const fine = new Set([
  2706,2708,2709,2717,2725,2726,2738,2741,2750,2757,2774,2775,2779,2787,2788,
  2803,2805,2809,2814,2818,2826,2827,2829,2832,2833,2836,2845,2851,2854,
  2855,2861,2867,2870,2871,2883,2885,2887,2889,2890,2900,
  2901,2914,2924,2938,2947,2955,2962,2975,2984,2988,2997,
  3103,3114,3116,3118,3119,3133,3139,3146,3147,3152,3158,3166,3175,3184,3197,
  3316,3337,3357,3374,3388,3399,3413,3435,3462,3469,3475,3476,3494,
  3509,3515,3521,3524,3542,3552,3554,3558,3578,3581,3587,3726,3736,3742,3775,
  3802,3806,3822,3838,3852,3854,3858,3864,3879,4019,4031,4040,4061,4079,
  4404,4413,4434,4437,4452,4454,4472,4491,4721,4722
]);
const flares = new Set([
  3622,3624,3626,3629,3662,3666,3682,3686,3687,3691,3693,3695,3696,3698,3700,
  4201,4202,4203,4205,4206,4208,4209,4210,4225,4240,4243,4245,4265,4271,4280,
  4288,4290,4515,4525,4536
]);

const veryBright = new Set([3624,3687,3695,3700,4225,4243,4245,4271,4280]);
