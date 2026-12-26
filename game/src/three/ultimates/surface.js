// The surface of an ultimate's solids: worked stone and metal, not a flat box. Mottled albedo, uneven
// roughness and thin seams lit from inside in the school's colour. Object space, scaled by the instance,
// so a 1 m slab and a 9 m blade carry the same grain. One shared program.
const NOISE = `
float usHash(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float usNoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(usHash(i),usHash(i+vec3(1,0,0)),f.x),mix(usHash(i+vec3(0,1,0)),usHash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(usHash(i+vec3(0,0,1)),usHash(i+vec3(1,0,1)),f.x),mix(usHash(i+vec3(0,1,1)),usHash(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
const at = (src, chunk, add) => { if (!src.includes(chunk)) throw new Error(`[ultimates] ${chunk} is gone from the standard material`); return src.replace(chunk, chunk + add); };

export function workedSurface(mat) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vUs;\n' + at(s.vertexShader, '#include <begin_vertex>', `
    #ifdef USE_INSTANCING
      vUs = position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    #else
      vUs = position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
    #endif`);
    let f = `varying vec3 vUs;\n${NOISE}` + s.fragmentShader;
    f = at(f, '#include <color_fragment>', `
    float usA=usNoise(vUs*1.7), usB=usNoise(vUs*6.3+7.), usN=usA*.65+usB*.35;
    float usSeam=smoothstep(.93,.995,1.-abs(2.*(usA*.82+usB*.18)-1.));
    diffuseColor.rgb*=(.5+.85*usN)*(1.-.55*usSeam);`);
    f = at(f, '#include <roughnessmap_fragment>', '\nroughnessFactor=clamp(roughnessFactor*(.7+.6*usB),.08,1.);');
    f = at(f, '#include <emissivemap_fragment>', '\ntotalEmissiveRadiance*=.6+usSeam*2.2; totalEmissiveRadiance+=emissive/max(.001,max(emissive.r,max(emissive.g,emissive.b)))*usSeam*min(.45,.06+.6*max(emissive.r,max(emissive.g,emissive.b)));');
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'ultimate-worked';
  return mat;
}
