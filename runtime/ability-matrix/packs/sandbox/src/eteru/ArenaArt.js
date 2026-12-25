// Corrections from the player camera. Keep gameplay units and the native
// emitter's time, path and impact position independent of presentation.
import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

// Directional scenery was authored with the viewer on the local +Z side.
// In the arena the caster looks down +Z from behind it.
const falls = new Set([151, 152, 155, 157]);
const weather = new Set([51, 56, 57, 69, 70, 173, 206, 619, 648, 739, 796, 929, 930]);
const stream = new Set([86, 102, 114, 115, 133, 145, 146, 149, 194, 264, 295]);
const faint = new Set([
  16, 17, 20, 23, 25, 63, 79, 88, 90, 96, 99, 105, 106, 108, 128, 130,
  132, 139, 144, 147, 159, 170, 189, 193, 197, 202, 214, 228, 231, 232, 237, 254,
  255, 288, 296, 299, 1749, 1751, 1752, 1753, 1754, 1755, 1756, 1757, 1759, 1799, 1812, 1814,
  1816
]);
const dust = new Set([3, 8, 16, 17, 36, 47, 128, 214, 228, 237, 287, 288, 295, 299]);
const short = new Set([215, 250, 600, 757, 776]);
const footprint = new Set([
  2342, 2344, 2350, 2352, 2354, 2360, 2362, 2364, 2370, 2372, 2374, 2380, 2382, 2384, 2390, 2392,
  2394, 2400, 2412, 2414, 2420, 2422, 2424, 2430, 2442, 2444, 2450, 2482, 2484, 2490, 2492, 2494,
  2500
]);
const ground = new Set([
  3, 16, 36, 47, 264, 326, 336, 350, 383, 385, 387, 408, 414, 455, 466, 497,
  516, 522, 546, 551, 558, 588, 598, 663, 674, 690, 780, 960, 966, 1317, 1318, 1319,
  1322, 1325, 1334, 1365, 1366, 1373, 1374, 1375, 1376, 1378, 1437, 1438, 1453, 1454, 1456, 1459,
  1469, 1473, 1493, 1494, 1495, 1496, 1497, 1498, 1499, 1500, 1917, 4276, 4888, 4889, 4890, 4891,
  4929, 4930
]);
const screenIds = new Set([
  807, 809, 820, 822, 833, 842, 849, 850, 852, 855, 856, 878, 881, 895, 917, 919,
  933, 935, 937, 939, 945, 974, 988, 994, 996, 998, 1597, 1598, 1599, 1600, 1601, 1603,
  1604, 1605, 1606, 1607, 2693, 2694, 2697, 2699, 2700, 2731, 3002, 3004, 3007, 3009, 3022, 3045,
  3047, 3050, 3072, 3094, 3123, 3167, 3187, 3214, 3219
]);
const powder = new Set([
  88, 90, 105, 106, 108, 128, 214, 237, 315, 319, 336, 428, 459, 479, 495, 579,
  693, 785
]);
const cue = new Set([
  106, 128, 214, 319, 336, 428, 459, 479, 495, 546, 579, 693, 785, 878, 906, 910,
  933, 939, 955, 973, 988, 994, 996, 2172, 2846, 2860, 2869, 2910, 2911, 2915, 2918, 2919,
  2923, 2927, 2930, 2935, 2939, 2940, 2950, 2966, 2971, 2974, 2976, 2985, 2987, 2992, 2993, 2999,
  3000, 3017, 3022, 3041, 3043, 3045, 3057, 3072, 3081, 3084, 3098, 3341, 3514, 3533, 3557, 3575,
  3578, 3682, 3708, 3747, 3796, 3824, 3840, 3857, 3903, 3905, 3907, 3908, 3909, 3910, 3912, 3916,
  3917, 3921, 3924, 3925, 3927, 3928, 3931, 3935, 3937, 3939, 3940, 3941, 3942, 3945, 3946, 3948,
  3949, 3950, 3952, 3955, 3956, 3957, 3958, 3959, 3960, 3961, 3962, 3964, 3965, 3966, 3968, 3969,
  3971, 3973, 3974, 3975, 3977, 3978, 3980, 3981, 3982, 3984, 3987, 3988, 3989, 3990, 3991, 3992,
  3994, 3995, 3996, 3997, 3998, 3999, 4000, 4003, 4005, 4011, 4012, 4024, 4071, 4074, 4103, 4113,
  4119, 4122, 4158, 4175, 4187, 4198, 4200, 4203, 4206, 4208, 4212, 4216, 4225, 4245, 4257, 4261,
  4271, 4273, 4276, 4280, 4290, 4296, 4298, 4349, 4364, 4367, 4370, 4456, 4476, 4677, 4721, 4722,
  4723, 4724, 4725, 4770, 4772, 4788, 4792, 4798, 4802, 4817, 4819, 4820, 4823, 4837, 4838, 4839,
  4840, 4842, 4843, 4844, 4845, 4846, 4848, 4852, 4867, 4897, 4898, 4906, 4910, 4918, 4926, 4927
]);
const peaks = new Set([255, 395, 435, 579, 749, 871, 873, 964, 1846, 2601, 2603, 2611, 3626, 3638, 4234]);
const haze = new Set([
  315, 319, 336, 342, 394, 396, 397, 436, 449, 479, 495, 497, 500, 522, 551, 588,
  630, 672, 693, 696, 707, 725, 732, 735, 738, 746, 757, 758, 788, 799, 897, 973,
  975
]);
const turned = new Set([254, 255, 296, 356, 484]);
const thin = new Set([
  303, 315, 319, 323, 326, 336, 342, 350, 356, 383, 385, 387, 396, 397, 408, 414,
  428, 436, 449, 455, 459, 466, 479, 484, 492, 495, 497, 499, 500, 502, 516, 522,
  533, 536, 539, 542, 546, 549, 551, 558, 568, 569, 585, 588, 594, 598, 600, 619,
  630, 644, 663, 672, 674, 690, 693, 695, 696, 707, 725, 735, 746, 748, 776, 780,
  785, 788, 796, 798, 799, 906, 910, 930, 948, 952, 955, 960, 966, 975, 993, 999,
  1301, 1317, 1318, 1319, 1322, 1325, 1334, 1365, 1366, 1373, 1374, 1375, 1376, 1378, 1381, 1383,
  1397, 1405, 1406, 1410, 1413, 1421, 1422, 1429, 1430, 1431, 1432, 1433, 1434, 1435, 1436, 1437,
  1438, 1453, 1454, 1456, 1459, 1469, 1473, 1530, 1532, 1819, 1859, 1879, 1889, 1899, 1902, 1908,
  1909, 1917, 1941, 1944, 1946, 1948, 1950, 1972, 1979, 1990, 2000, 2010, 2020, 2030, 2040, 2050,
  2060, 2070, 2080, 2100, 2110, 2120, 2124, 2130, 2140, 2160, 2172, 2174, 2175, 2177, 2180, 2217,
  2220, 2230, 2240
]);
const crop = new Set([
  805, 807, 809, 822, 842, 849, 852, 855, 856, 878, 881, 917, 974, 998, 1301, 1303,
  1304, 1306, 1307, 1308, 1371, 1488, 1491, 1530, 1531, 2702, 2704, 2724, 2726, 2733, 2734, 2741,
  2743, 2744, 2749, 2763, 2774, 2775, 2803, 2805, 2826, 2827, 2829, 2832, 2833, 2854, 2870, 2873,
  2914, 2924, 2928, 2934, 2937, 2938, 2943, 2947, 2955, 2975, 3016, 3054, 3058, 3102, 3103, 3105,
  3114, 3116, 3118, 3119, 3124, 3133, 3142, 3143, 3145, 3147, 3152, 3166, 3171, 3174, 3175, 3177,
  3179, 3242, 3245, 3253, 3301, 3315, 3321, 3341, 3397, 3403, 3459, 3469, 3487, 3524, 3578, 3612,
  3622, 3626, 3638, 3701, 3705, 3708, 3716, 3739, 3744, 3746, 3764, 3838, 3854, 3858, 3939, 4016,
  4061, 4069, 4074, 4113, 4114, 4119, 4124, 4135, 4144, 4149, 4150, 4155, 4159, 4161, 4172, 4186,
  4190, 4262, 4317, 4410, 4411, 4416, 4417, 4422, 4425, 4433, 4445, 4460, 4461, 4473, 4477, 4478,
  4486, 4487, 4497, 4794, 4801, 4832, 4885, 4886, 4887, 4893, 4894, 4912
]);
const flare = new Set([
  3624, 3627, 3638, 3651, 3652, 3666, 3682, 3687, 3691, 4676, 4677, 4678, 4679, 4787, 4788, 4792,
  4794, 4799, 4801, 4802
]);
const fine = new Set([
  2702, 2707, 2737, 2743, 2746, 2757, 2763, 2816, 2835, 2846, 2848, 2854, 2860, 2869, 2878, 2907,
  2910, 2911, 2914, 2915, 2916, 2918, 2919, 2922, 2923, 2924, 2927, 2928, 2930, 2935, 2939, 2940,
  2950, 2966, 2967, 2969, 2971, 2974, 2976, 2979, 2985, 2987, 2992, 2993, 2999, 3000, 3017, 3035,
  3040, 3041, 3043, 3057, 3081, 3084, 3098, 3132, 3138, 3143, 3155, 3177, 3179, 3299, 3315, 3317,
  3321, 3341, 3351, 3364, 3377, 3403, 3409, 3417, 3428, 3434, 3437, 3440, 3453, 3456, 3459, 3464,
  3469, 3474, 3487, 3488, 3492, 3499, 3503, 3510, 3514, 3519, 3522, 3526, 3533, 3535, 3538, 3546,
  3547, 3549, 3551, 3556, 3557, 3560, 3564, 3569, 3570, 3572, 3575, 3578, 3580, 3584, 3588, 3596,
  3598, 3600, 3612, 3618, 3622, 3624, 3626, 3627, 3638, 3651, 3652, 3662, 3666, 3682, 3686, 3687,
  3691, 3701, 3708, 3711, 3715, 3722, 3732, 3739, 3747, 3755, 3757, 3766, 3792, 3796, 3800, 3803,
  3823, 3824, 3826, 3827, 3829, 3835, 3839, 3840, 3844, 3849, 3857, 3865, 3882, 3890, 3899, 3903,
  3905, 3907, 3908, 3909, 3910, 3912, 3916, 3917, 3921, 3924, 3925, 3927, 3928, 3931, 3935, 3937,
  3939, 3940, 3941, 3942, 3945, 3946, 3948, 3949, 3950, 3952, 3955, 3956, 3957, 3958, 3959, 3960,
  3961, 3962, 3964, 3965, 3966, 3968, 3969, 3971, 3973, 3974, 3975, 3977, 3978, 3980, 3981, 3982,
  3984, 3987, 3988, 3989, 3990, 3991, 3992, 3994, 3995, 3996, 3997, 3998, 3999, 4000, 4003, 4005,
  4011, 4012, 4015, 4016, 4024, 4065, 4071, 4072, 4074, 4075, 4101, 4103, 4109, 4112, 4113, 4114,
  4119, 4120, 4122, 4124, 4131, 4135, 4136, 4139, 4144, 4149, 4152, 4153, 4155, 4158, 4159, 4161,
  4164, 4170, 4172, 4175, 4177, 4186, 4187, 4190, 4191, 4196, 4198, 4200, 4203, 4206, 4208, 4212,
  4216, 4225, 4245, 4254, 4257, 4261, 4262, 4271, 4273, 4276, 4279, 4280, 4290, 4296, 4298, 4317,
  4337, 4349, 4364, 4367, 4370, 4399, 4456, 4465, 4476, 4503, 4515, 4520, 4528, 4557, 4649, 4651,
  4652, 4654, 4656, 4657, 4658, 4659, 4660, 4664, 4666, 4667, 4668, 4670, 4674, 4676, 4677, 4678,
  4679, 4721, 4722, 4723, 4724, 4725, 4768, 4769, 4770, 4771, 4772, 4776, 4786, 4787, 4788, 4789,
  4790, 4792, 4794, 4798, 4799, 4800, 4801, 4802, 4804, 4815, 4817, 4819, 4820, 4823, 4826, 4832,
  4837, 4838, 4839, 4840, 4842, 4843, 4844, 4845, 4846, 4848, 4852, 4867, 4868, 4888, 4889, 4890,
  4891, 4897, 4898, 4906, 4910, 4918, 4926, 4927, 4929, 4930
]);

// Light the low-energy part of a trail without blowing out its brightest
// part. Modulate the shoulders of a saturated flash independently.
function contour(mat, hot) {
  mat.fragmentShader = mat.fragmentShader.replace('#include <colorspace_fragment>', `
    float energyAM = max(max(gl_FragColor.r,gl_FragColor.g),gl_FragColor.b)*gl_FragColor.a;
    float rimAM = 1.-smoothstep(.02,.56,energyAM);
    gl_FragColor.rgb *= mix(${hot ? '.63' : '1.'}, 2.85, rimAM);
    gl_FragColor.a = min(1.,gl_FragColor.a * mix(${hot ? '.41' : '.91'}, 1.72, rimAM));
    #include <colorspace_fragment>`);
}

function grade(mat, strength, opacity) {
  // Adjust energy before display conversion. Preserve the shape's cutouts.
  mat.fragmentShader = mat.fragmentShader.replace('#include <colorspace_fragment>',
    `gl_FragColor.rgb *= ${strength.toFixed(2)};
     gl_FragColor.a = min(1., gl_FragColor.a * ${opacity.toFixed(2)});
     #include <colorspace_fragment>`);
}

// A short ground shadow with a chipped, illuminated leading edge. The
// birth and decay are driven by the same clock as the wall or foot strike.
function contact(fx, state, wall) {
  const phase = { value: 0 };
  const size = wall ? [6.5, 2.8] : [2.7, 1.6];
  const mesh = new Mesh(new PlaneGeometry(...size), new ShaderMaterial({
    uniforms: { phase, grit: { value: new Color(state.colors[2]) } },
    transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
    vertexShader: `
      varying vec2 v;
      void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `
      varying vec2 v;
      uniform float phase;
      uniform vec3 grit;
      void main() {
        float r = length(v);
        float a = atan(v.y, v.x);
        float edge = .83 + .047 * sin(a*13.) + .025 * cos(a*31.);
        float spread = smoothstep(.0,.23,phase);
        float debris = max(0.,sin(31.*a+8.*r)) * max(0.,cos(11.*a-2.*r));
        float lip = (1.-smoothstep(.008,.103,abs(r-edge*spread))) * (.27+.73*debris);
        float fade = smoothstep(.01,.10,phase) * (1.-smoothstep(.52,.95,phase));
        gl_FragColor=vec4(mix(vec3(.001,.002,.005),grit,lip),
          fade * max(lip,.82*(1.-smoothstep(.19,.87,r))));
        #include <colorspace_fragment>
      }`
  }));
  if ([1494,1499,1500].includes(state.id)) {
    mesh.scale.set(2.65,2.9,1);
    mesh.renderOrder = 42;
    mesh.material.uniforms.grit.value.set('#ffbc71');
  }
  mesh.name = 'Fractured contact edge';
  mesh.rotation.x = -Math.PI/2;
  mesh.position.y = state.id === 4891 ? .29 : .025;
  return attach(fx, mesh, phase);
}

// Wind-up and recoil for attacks whose first and last strokes were a few
// pixels at full camera distance. Two counter-rotating arcs close around
// the primary, flare into tapered rays, then open into a fading afterimage.
// Orientation follows the camera, with depth testing against live bodies.
function windup(fx, state) {
  const phase = { value: 0 };
  const mesh = new Mesh(new PlaneGeometry(1,1), new ShaderMaterial({
    uniforms: {
      sustain:{ value:[3840,4276,4677,4891].includes(state.id) },
      spread:{ value:state.id === 3840 ? 2.25 : state.id === 4891 ? 2.65 : 1 },
      bright:{ value:[3533,3840,4276,4721,4724,4725].includes(state.id) },
      phase, tint: { value: new Color(state.colors[1]) },
      tip: { value: new Color(state.colors[2]) },
      rays: { value: 3 + state.seed % 5 }, spin: { value: state.seed % 2 ? -1 : 1 }
    },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float phase, spin, spread;
      varying vec2 p;
      void main(){
        p = uv * 2. - 1.;
        vec4 center = modelViewMatrix * vec4(0.,1.16,0.,1.);
        float size = 1.5 + .41*cos(phase*12.56);
        center.xy += p*size*spread;
        gl_Position = projectionMatrix * center;
      }`,
    fragmentShader: `
      uniform float phase, rays, spin;
      uniform vec3 tint, tip;
      uniform bool sustain, bright;
      varying vec2 p;
      void main(){
        float radius = length(p);
        float angle = atan(p.y,p.x+.00001)+spin*phase*5.;
        float pulse = smoothstep(.01,.14,phase)*(1.-smoothstep(.72,.94,phase));
        float gap = smoothstep(.31,.47,phase)*(1.-smoothstep(.5,.68,phase));
        float fan = pow(max(0.,cos(rays*angle)),9.);
        float curve = abs(radius-.58-.12*sin(angle*rays+phase*7.));
        float sliver = (1.-smoothstep(.012,.081,curve))*smoothstep(-.7,.81,sin(angle*2.+radius*2.));
        float streak = fan*(1.-smoothstep(.1,.9,radius))*smoothstep(.05,.34,radius);
        float spark = max(sliver,streak);
        vec3 color = mix(tint,tip,.18+.72*spark)+vec3(.045,.035,.024);
        if (sustain) gap = 0.;
        if (bright) {
          color += vec3(.38,.23,.20);
          spark = max(spark,.84*(1.-smoothstep(.025,.081,abs(radius-.74))));
        }
        float halo = .28*exp(-curve*8.);
        gl_FragColor = vec4(color,pulse*(1.-gap)*min(1.,spark+halo));
        #include <colorspace_fragment>
      }`
  }));
  mesh.name = 'Converging cast accents';
  if (state.id === 3840 || state.id === 4891) {
    mesh.renderOrder = 90;
    mesh.position.z -= 1.65;
  }
  mesh.frustumCulled = false;
  return attach(fx, mesh, phase);
}

// Player-facing aim shapes on the real floor. Extinguish the advance
// indicator as the authored Judgment / bolide contact takes over.
function warning(fx, state, fan) {
  const phase = {value:0};
  const mesh = new Mesh(new PlaneGeometry(6.8,6.8), new ShaderMaterial({
    uniforms: {phase, echo:{value:state.id===546}, fan: {value:fan}, fire: {value:new Color(state.colors[1])}},
    transparent:true, side:DoubleSide, forceSinglePass:true, depthWrite:false,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=2.*uv-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float phase;
      uniform bool fan;
      uniform bool echo;
      uniform vec3 fire;
      void main(){
        vec2 v=fan?vec2(p.x,p.y*.5+.5):p;
        float a=abs(atan(v.x,v.y+.00001)), r=length(v);
        float extent=fan?.46:3.15;
        float edge=1.-smoothstep(.0,.036,abs(r-.89));
        float blade=1.-smoothstep(.005,.038,abs(a-extent)*r);
        float inside=(1.-smoothstep(.89,.93,r))*(1.-smoothstep(extent,extent+.025,a));
        float rings=1.-smoothstep(.0,.059,abs(r-.81*fract(phase*3.)));
        float ticks=step(.28,cos(a*24.))*(1.-smoothstep(.0,.07,abs(r-.67)));
        float mark=max(max(edge,ticks),max(.76*rings,fan?blade:0.));
        float f=fan?1.-smoothstep(.69,.97,phase):1.-smoothstep(.26,.44,phase);
        if(echo) {
          f=1.-smoothstep(.74,1.,phase);
          mark=1.-smoothstep(.02,.09,abs(fract(r*2.7-phase*3.)-.5));
        }
        gl_FragColor=vec4(mix(fire+vec3(.09,.04,.02),vec3(1.,.84,.51),mark),
          f*inside*(.25+.74*mark)*smoothstep(.0,.065,phase));
        #include <colorspace_fragment>
      }`
  }));
  mesh.rotation.x = -Math.PI/2;
  mesh.position.set(0,state.id===546?.21:.052,fan?3.42:0);
  if (state.id === 546) {
    mesh.scale.setScalar(1.77);
    mesh.renderOrder = 90;
  }
  mesh.name = 'Advance warning';
  return attach(fx,mesh,phase);
}

// Spectral silhouettes move across the existing fog bank. Derive the
// cutout, rigging, translucent cloth and wake from the same phase.
function apparition(fx,state) {
  const phase = {value:0};
  const mesh = new Mesh(new PlaneGeometry(7,3.7), new ShaderMaterial({
    uniforms:{phase,ship:{value:state.id===897}, glow:{value:new Color(state.colors[2])}},
    transparent:true, depthWrite:false, side:DoubleSide, forceSinglePass:true,
    vertexShader:`
      varying vec2 uv0;
      uniform float phase;
      uniform bool ship;
      void main(){
        uv0=uv*2.-1.;
        vec3 v=position;
        v.y+=.16*sin(phase*12.);
        if(ship) v.x+=(phase-.5)*2.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      varying vec2 uv0;
      uniform float phase;
      uniform bool ship;
      uniform vec3 glow;
      void main(){
        vec2 v=uv0;
        float opacity=0.;
        float light=0.;
        if(ship){
          float edge=abs(v.x)-(.93+.64*(v.y+.35));
          float deck=v.y+.34-.22*v.x*v.x;
          if(edge<0. && deck<0. && v.y>-.77){
            opacity=.94;
            light=step(-.045,deck)+.65*step(.34,cos(35.*v.x))*step(abs(v.y+.48),.05);
          }
          for(int i=-1;i<=1;i++){
            float k=float(i);
            vec2 s=vec2(v.x-.43*k,v.y+.31);
            s.y/=1.-.27*abs(k);
            if(s.y>0. && s.y<1.18 && abs(s.x)<.016){opacity=1.;light=.87;}
            if(s.y>.16 && s.y<1.12){
              float x=s.x-.095*sin(3.*s.y+phase*4.)-.05*s.y;
              if(abs(x)<.21-.093*s.y && s.y>.24+.06*sin(x*40.)){
                opacity=.8;
                light=.34+.5*cos(x*12.)+.15*sin(18.*s.y);
              }
            }
          }
        }else{
          v.x*=3.;
          float line=floor(v.x+.5);
          v.x-=line;
          v.y+=.13*sin(phase*22.+line*2.)-.08*abs(line);
          if(abs(v.x)<.26-.12*v.y && v.y<.23 && v.y>-.73){opacity=.9;light=.2;}
          if(length(vec2(v.x*2.,v.y-.4))<.22){opacity=1.;light=.72;}
          if(abs(v.x-.34-.09*v.y)<.026 && abs(v.y)<.86){opacity=1.;light=1.;}
        }
        float f=smoothstep(.01,.21,phase)*(1.-smoothstep(.59,.91,phase));
        gl_FragColor=vec4(mix(vec3(.006,.029,.058),glow,clamp(light,.05,1.)),opacity*f);
        #include <colorspace_fragment>
      }`
  }));
  mesh.name = 'Phantom in the mist';
  mesh.position.set(0,1.84,1.75);
  return attach(fx,mesh,phase);
}

function attach(fx, mesh, phase) {
  fx.group.add(mesh);
  return {
    group: fx.group, duration: fx.duration,
    update(t) { phase.value = t / fx.duration; fx.update(t); },
    dispose() {
      mesh.removeFromParent();
      mesh.material.dispose();
      mesh.geometry.dispose();
      fx.dispose();
    }
  };
}

export function arenaArt(state, fx) {
  const { id } = state;
  if (falls.has(id)) fx.group.rotation.y = Math.PI;
  if (short.has(id)) fx.group.scale.y *= .71;
  if (id >= 1681 && id <= 1692) fx.group.scale.y *= .66;
  if (id === 159) fx.group.scale.set(.93, 1.34, 1.75);
  if (turned.has(id)) fx.group.rotation.y = .78;
  if (id === 23 || id === 25) fx.group.scale.multiplyScalar(1.42);
  if (id === 704 || id === 835) {
    fx.group.rotation.z = Math.PI / 2;
    fx.group.position.set(1.47,2.7,0);
    fx.group.scale.set(.78,.70,.8);
  }
  if (id === 2613 || id === 2614 || id === 2699) fx.group.scale.set(1.25,.45,1.25);
  if (id === 2854) {
    fx.group.position.y += 1.07;
    fx.group.scale.set(.67,.46,.67);
    fx.group.traverse(({material:m}) => {
      if (m?.isShaderMaterial) {
        m.transparent = true;
        m.depthWrite = false;
        m.fragmentShader = m.fragmentShader.replace('#include <colorspace_fragment>',
          'gl_FragColor.rgb += vec3(.034,.012,.09); gl_FragColor.a *= .56;\n#include <colorspace_fragment>');
      }
    });
  }
  if (id === 619) fx.group.scale.set(.49,.73,.49);
  if (id === 4839) fx.group.scale.multiplyScalar(1.53);
  if (id === 536) {
    fx.group.position.set(.37,.76,.43);
    fx.group.scale.set(.92,.58,.83);
  }
  if (id === 255) {
    fx.group.rotation.y = 1.22;
    fx.group.scale.set(.72,.70,1.13);
  }
  if (state.kind === 'bolide') {
    fx.group.traverse(({name, material:m}) => {
      if ((id === 4610 || id === 4613) && /Air glow|Impact glass|Pressure front|mantle/.test(name)) grade(m,.57,.58);
      if (name === 'Bolide / Orbital horizon') {
        m.transparent = true;
        m.depthWrite = false;
        grade(m,.63,.17);
      }
    });
  }
  if (id === 833) fx.group.scale.set(1.28,.49,1.28);
  if (id === 4926 || id === 4927) fx.group.scale.multiplyScalar(1.55);
  if (id === 4465) {
    fx.group.position.y += .23;
    fx.group.scale.multiplyScalar(.71);
  }
  if (id === 952 || id === 955) fx.group.scale.multiplyScalar(1.52);
  if (id === 993) fx.group.rotation.x = .99;
  if (id === 995) {
    fx.group.position.y += .092;
    fx.group.traverse(n => { if (n.name.includes('caustic')) n.visible = false; });
  }
  if (id === 1334 || id === 1433) {
    fx.group.scale.set(.76,.77,.88);
    fx.group.traverse(({material:m}) => {
      if (!m?.isShaderMaterial) return;
      grade(m,.88,.68);
      m.fragmentShader = m.fragmentShader
        .replace('smoothstep(-.05,.092,y)', 'smoothstep(.03,.46,y)')
        .replace('smoothstep(-.05,.079,y)', 'smoothstep(.03,.46,y)');
    });
  }
  if (id === 303) fx.group.rotation.x = 1.04;
  if (id === 368 || id === 595 || id === 628 || id === 648 || id === 739 || id === 796 || id === 929 || id === 930) fx.group.scale.set(.53,.73,.53);
  if (id === 435 || id === 536) fx.group.scale.multiplyScalar(.63);
  if (id === 350) fx.group.rotation.x = -.36;
  if (id === 492) fx.group.scale.y *= 1.29;
  if (footprint.has(id)) fx.group.position.z -= 2.2;
  if (crop.has(id) || id >= 2561 && id <= 2570) fx.group.scale.y *= .67;
  if (fine.has(id) || thin.has(id)) {
    const width = fine.has(id) ? 1.34 : id >= 2172 ? 1.36 : 1.12;
    fx.group.scale.x *= width;
    fx.group.scale.z *= width;
    if (fine.has(id) && !crop.has(id)) fx.group.scale.y *= 1.12;
  }
  const screen = screenIds.has(id) || id >= 2589 && id <= 2596 || id >= 2613 && id <= 2620 ||
    id >= 2653 && id <= 2660 || id === 2661 || id === 2662 || id === 2666;
  if (screen || peaks.has(id) || fine.has(id) || thin.has(id) || haze.has(id)) {
    // Several atlas meshes share one material. Install each change once.
    const graded = new Set();
    fx.group.traverse(({material: m, name}) => {
      if (!m?.isShaderMaterial || graded.has(m)) return;
      graded.add(m);
      if (screen) return grade(m, .83, id === 856 ? .74 : id === 833 ? .19 : .32);
      if (peaks.has(id)) return grade(m, .79, .48);
      if (haze.has(id) && /dust|mist|smoke/i.test(name)) return grade(m, .94, .46);
      if (id >= 1990 && id <= 2240 && !/Ostrze/.test(name)) return grade(m, .89, .61);
      if (/Glancing rays|Refracted air/.test(name)) return;
      if (state.kind === 'siege') {
        m.vertexShader = m.vertexShader.replace('position.y*width*length', 'position.y*width*3.1*length');
      }
      if (state.kind === 'electric') {
        const radius = flare.has(id) ? '1.61' : '3.65';
        m.vertexShader = m.vertexShader.replace('position.y*radius*size','position.y*radius*size*'+radius);
      }
      contour(m, flare.has(id));
    });
  }
  if (faint.has(id) || weather.has(id) || stream.has(id) || dust.has(id)) {
    fx.group.traverse(({ material: m, name }) => {
      if (!m?.isShaderMaterial) return;
      if (dust.has(id) && /Thermal transport|mist/i.test(name)) {
        if (m.vertexShader.includes('offset=position.xy*rad')) return grade(m, 1.12, .47);
        m.vertexShader = m.vertexShader.replace('size*2.1','size*4.1');
      }
      if (stream.has(id)) {
        m.vertexShader = m.vertexShader.replace('*radius*position.y*2.', '*radius*position.y*4.25');
      }
      if (weather.has(id)) {
        m.vertexShader = m.vertexShader
          .replace('size=vec2(w,l);','size=vec2(w*2.85,l*1.22);')
          .replace('float width=.007+.022*pow(e,2.6);','float width=.021+.049*pow(e,2.6);');
      }
      if (name?.startsWith('VFX · ')) m.vertexShader = m.vertexShader.replace('position.xy*sz','position.xy*sz*1.38');
      grade(m, weather.has(id) ? 1.76 : 1.83, stream.has(id) ? 1.70 : 1.36);
    });
  }
  if (powder.has(id)) {
    fx.group.traverse(({material:m, name}) => {
      if (!m?.isShaderMaterial) return;
      if (/VFX · /.test(name)) {
        m.vertexShader = m.vertexShader.replace('position.xy*sz', 'position.xy*sz*2.56');
        grade(m,1.64,1.85);
      }
    });
  }
  if (id === 1334 || id === 1433) return windup(fx,state);
  if ([4888,4890,4891].includes(id)) {
    const edge=contact(fx,state,false);
    return windup(edge,{...state,colors:['#522c1a','#fa9731','#fff4ce']});
  }
  if (id === 546) {
    fx.group.traverse(({material:m}) => {
      if (m?.isShaderMaterial) grade(m, .65, .35);
    });
    return warning(fx,state,false);
  }
  if (id === 897 || id === 961) return apparition(fx,state);
  if (id === 971 || state.kind === 'judgment' || state.kind === 'bolide') {
    if (id === 971) fx.group.traverse(n => { if (n.material) n.visible = false; });
    return warning(fx,state,id === 971);
  }
  if (cue.has(id)) return windup(fx, state);
  const wall = id >= 1801 && id <= 1810 || id >= 1821 && id <= 1830;
  if (wall || ground.has(id)) return contact(fx, state, wall);
  return fx;
}
