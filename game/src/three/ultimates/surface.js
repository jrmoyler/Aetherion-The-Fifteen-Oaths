// The surface of an ultimate's solids. Each is finished as the stuff it is made of: stone is grained, pitted and split;
// ice is cloudy inside and bright where it is thin; metal is drawn, scratched and hot where it has been worked; bark is
// furrowed; leaves let light through; glass shows its rim and what is in it. All of it is worked out from where on the
// thing a pixel lies, in metres, so a 1 m slab and a 9 m blade carry the same grain. One program per stuff.
// A geometry may bring its own paint (solids.js `paint`): colour per vertex, and in the alpha how red-hot that part is.
/** Seconds, for the stuffs that move by themselves (cloud, water). The director winds it. */
export const stuffClock = { value: 0 };
const NOISE = `
float usHash(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float usNoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(usHash(i),usHash(i+vec3(1,0,0)),f.x),mix(usHash(i+vec3(0,1,0)),usHash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(usHash(i+vec3(0,0,1)),usHash(i+vec3(1,0,1)),f.x),mix(usHash(i+vec3(0,1,1)),usHash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float usFbm(vec3 p){ return usNoise(p)*.5+usNoise(p*2.3+7.)*.3+usNoise(p*5.3+3.)*.2; }
uniform float usTime;
float usH=0., usGlow=0., usThin=0.;
`;
/** What each stuff does: sets the height usH (metres of relief = usDepth), tints diffuseColor, sets usGlow (how much of the inner light shows). */
const SKIN = [
  /* stone */ `float strata=usNoise(vec3(vUs.x*.7,vUs.y*5.+usFbm(vUs*1.3)*2.2,vUs.z*.7)), grain=usFbm(vUs*7.), split=abs(usNoise(vUs*1.15+4.)-.5+(usNoise(vUs*4.7)-.5)*.16);
    float crack=1.-smoothstep(.0,.028,split); usH=grain*.6+strata*.5-crack*.9; diffuseColor.rgb*=(.55+.55*grain+.35*strata)*(1.-.7*crack); usGlow=crack*crack*smoothstep(.42,.66,usNoise(vUs*.8+9.))*1.5;`,
  /* ice   */ `float cloud=usFbm(vUs*vec3(2.6,1.1,2.6)), flaw=pow(1.-abs(2.*usNoise(vUs*vec3(3.4,1.5,3.4)+cloud*2.5)-1.),14.), frost=usFbm(vUs*13.); usH=cloud*.35+frost*.12; float face=abs(dot(normalize(vNormal),normalize(vViewPosition))); usThin=pow(1.-face,2.2);
    diffuseColor.rgb=mix(diffuseColor.rgb*mix(.42,1.02,cloud),mix(diffuseColor.rgb,vec3(1.),.6),clamp(usThin*.75+flaw*.5+smoothstep(.62,.8,frost)*.22,0.,1.)); usGlow=.14+usThin*.85+flaw*.45;`,
  /* metal */ `float drawn=usNoise(vUs*vec3(46.,2.4,46.)), wear=usFbm(vUs*3.1), scratch=smoothstep(.93,.99,usNoise(vUs*vec3(90.,5.,90.)+11.)), heat=usFbm(vUs*vec3(2.2,1.3,2.2)+2.); usH=drawn*.12+wear*.4-scratch*.25;
    diffuseColor.rgb*=(.62+.3*drawn+.4*wear)*(1.-.25*smoothstep(.55,.8,usNoise(vUs*5.3+3.)))+.25*scratch; usGlow=smoothstep(.38,.75,heat)*smoothstep(.38,.75,heat)*1.35;`,
  /* bark  */ `float ang=usNoise(vUs*vec3(9.,1.6,9.)+usNoise(vUs*2.)*2.), furrow=smoothstep(.36,.62,ang), moss=smoothstep(.55,.75,usFbm(vUs*2.1+5.)); usH=furrow*1.1+usNoise(vUs*22.)*.25; diffuseColor.rgb*=.42+.8*furrow+.25*usNoise(vUs*19.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.15,.04),moss*.5); usGlow=(1.-furrow)*.35;`,
  /* leaf  */ `float tone=usNoise(vUs*4.1), blade=usNoise(vUs*17.); usH=blade*.25; diffuseColor.rgb*=.5+.5*tone+.35*blade; usThin=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.5); usGlow=.25+.5*tone+.35*usThin;`,
  /* glass */ `float face=abs(dot(normalize(vNormal),normalize(vViewPosition))), rim=pow(1.-face,2.4), swirl=usFbm(vUs*1.7+vec3(0.,cameraPosition.x*.05,0.)), streak=smoothstep(.6,.78,usNoise(vUs*vec3(1.3,.35,1.3)+3.)); usThin=rim; usH=swirl*.1;
    diffuseColor.rgb=mix(diffuseColor.rgb*(.22+.5*swirl),mix(diffuseColor.rgb,vec3(1.),.4),clamp(rim+streak*.25,0.,1.)); usGlow=.12+.55*smoothstep(.45,.7,swirl)+rim*.8;`,
  /* flesh */ `usH=usFbm(vUs*9.)*.4; diffuseColor.rgb*=.7+.5*usFbm(vUs*5.); usGlow=.3;`,
  /* cloud */ `vec3 q=vUs*.55+vec3(usTime*.12,-usTime*.05,0.); float puff=usFbm(q), fine=usFbm(vUs*1.9-vec3(usTime*.2,0.,0.)); usH=puff+fine*.5; diffuseColor.rgb*=.5+.75*puff+.35*fine; float lit=smoothstep(.5,.78,usNoise(vUs*.42+vec3(0.,usTime*1.7,0.))); usGlow=lit*lit*(.6+.8*fine)*step(.35,usHash(vec3(floor(usTime*9.),1.,2.)));`,
  /* water */ `float run=usNoise(vUs*vec3(1.5,.7,1.5)+vec3(0.,-usTime*1.8,0.)), rib=1.-abs(2.*usNoise(vUs*vec3(1.1,2.6,1.1)+run*1.6+vec3(0.,-usTime*1.1,0.))-1.), lace=smoothstep(.8,.95,rib)*smoothstep(.4,.7,run); usThin=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.); usH=rib*.5+run*.4; diffuseColor.rgb=mix(diffuseColor.rgb*(.62+.55*run+.25*rib),vec3(.9,.98,1.),clamp(lace*.7+usThin*.3,0.,1.)); usGlow=.12+.5*usThin+.3*lace;`,
];
const DEPTH = [0.035, 0.01, 0.004, 0.03, 0.006, 0.004, 0.006, 0.12, 0.03];
const at = (src, chunk, add) => { if (!src.includes(chunk)) throw new Error(`[ultimates] ${chunk} is gone from the standard material`); return src.replace(chunk, chunk + add); };

export function workedSurface(mat, stuff = 0) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.usTime = stuffClock;
    s.vertexShader = 'varying vec3 vUs;\n' + at(s.vertexShader, '#include <begin_vertex>', `
    #ifdef USE_INSTANCING
      vUs = position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz))+vec3(float(gl_InstanceID%17)*3.7,0.,0.);
    #else
      vUs = position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
    #endif`);
    let f = `varying vec3 vUs;\n${NOISE}` + s.fragmentShader;
    f = at(f, '#include <color_fragment>', `
#ifdef USE_COLOR_ALPHA
  diffuseColor.a=opacity; // the fourth number is heat, not glass
#endif
\n{ ${SKIN[stuff]} }`);
    f = at(f, '#include <roughnessmap_fragment>', '\nroughnessFactor=clamp(roughnessFactor*(1.25-.5*usH),.06,1.);');
    // Relief is taken from the height above and fades out before it is finer than a pixel, so nothing shimmers far away.
    f = at(f, '#include <normal_fragment_maps>', `
    { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1), fade=1.-smoothstep(.02,.12,length(fwidth(vUs)));
      normal=normalize(abs(det)*normal-sign(det)*(dFdx(usH)*r1+dFdy(usH)*r2)*${DEPTH[stuff].toFixed(4)}*fade); }`);
    f = at(f, '#include <emissivemap_fragment>', `
    #ifdef USE_COLOR_ALPHA
      totalEmissiveRadiance*=usGlow*vColor.a*${stuff === 2 ? '.08' : '1.'}+(1.-vColor.a)*(1.+.8*usNoise(vUs*2.+vec3(0.,usTime*.7,0.)));
    #else
      totalEmissiveRadiance*=usGlow;
    #endif`);
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `ultimate-stuff-${stuff}`;
  return mat;
}
