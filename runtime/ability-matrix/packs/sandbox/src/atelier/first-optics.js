import * as T from 'three';
import {frame} from '../core/FrameUniforms.js';

const vert=`varying vec3 p,n,w,ink;void main(){
  p=position;ink=instanceColor;
  vec3 s=vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
  n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*(normal/max(s,vec3(.000001))));
  vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);w=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`;
const noise=`float h(vec3 p){return fract(sin(dot(p,vec3(17.13,91.71,113.5)))*43758.5);}
float noise3(vec3 p){vec3 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),q.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),q.x),q.y),
 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),q.x),mix(h(i+vec3(0,1,1)),h(i+1.),q.x),q.y),q.z);}
vec3 reflection(vec3 dir){vec2 uv=vec2(atan(dir.z,dir.x)*.159155+.5,asin(clamp(dir.y,-1.,1.))*.31831+.5);
 return clamp(texture2D(envMapTexture,uv).rgb,0.,2.5);}`;
const ice=`
 float seam=abs(sin(p.x*11.7+p.y*5.9+floor(p.z*3.)*.91+noise3(p*7.)*4.6));
 float fissure=(1.-smoothstep(.015,.10,seam))*.66;
 float frost=pow(noise3(p*38.+vec3(0.,p.y*27.,0.)),4.);
 float interior=noise3(p*4.+V*.53);
 vec3 body=mix(ink*.48,ink*1.18,.2+.8*interior);
 vec3 col=body*(.52+.56*day)+vec3(.11,.32,.49)*fissure+frost*vec3(.45,.68,.8);
 col+=reflection(R)*(.12+.61*rim)+vec3(.31,.61,.85)*rim+spec*vec3(.88,1.06,1.27);
`;
const water=`
 // Wet, not glassy: a deep absorbing body, streaks sliding down the faces,
 // churned white caps on the upward-facing crests and a hard sun glint.
 vec3 ripple=vec3(sin(w.z*4.+clock*12.)+cos(w.x*3.-clock*9.),.0,cos(w.z*5.-clock*10.)-sin(w.x*4.+clock*8.))*.11;
 N=normalize(N+ripple);R=reflect(-V,N);
 float bands=abs(sin(w.x*4.8+w.z*3.1+sin(w.z*3.3-clock*12.)*1.7+clock*8.));
 float caustic=pow(1.-bands,7.);
 float run=smoothstep(.56,.9,noise3(vec3(w.x*7.,w.y*1.9+clock*6.5,w.z*7.)))*(.3+.7*(1.-abs(N.y)));
 float cap=smoothstep(.6,.82,noise3(w*9.+vec3(0.,clock*2.2,0.)))*smoothstep(.1,.7,N.y);
 vec3 deep=vec3(.012,.09,.17);
 vec3 col=mix(deep,ink*.66,.24+.5*rim+.3*day)+reflection(R)*(.14+.78*rim)+vec3(.04,.30,.40)*caustic;
 col+=vec3(.78,.98,1.)*run*.5;
 col=mix(col,vec3(.94,1.,1.),cap*.78);
 col+=vec3(.72,.96,.98)*pow(max(dot(N,normalize(V+lightDir)),0.),90.)*1.35+vec3(.16,.48,.6)*rim;
 float absorption=.9+.1*rim;
`;
const glass=`
 float flute=cos(atan(p.z,p.x)*12.+p.y*.45);
 float ridge=smoothstep(.76,.98,flute);
 float border=smoothstep(.24,.43,p.y);
 float absorption=.23+.32*rim+.16*ridge+.18*border;
 vec3 col=ink*.16+reflection(R)*(.22+.62*rim)+vec3(.08,.38,.39)*(.12+.58*ridge);
 col+=vec3(.55,.91,.95)*(rim+spec*(.6+.36*ridge));
`;
export function opticalMaterial(shared,medium){
  return new T.ShaderMaterial({
    uniforms:{clock:shared.uClock,fade:shared.uFade,lightDir:frame.uLightDir,envMapTexture:frame.uEnvMap},vertexShader:vert,
    fragmentShader:`varying vec3 p,n,w,ink;uniform float clock,fade;uniform vec3 lightDir;uniform sampler2D envMapTexture;${noise}
    void main(){vec3 V=normalize(cameraPosition-w),N=normalize(n),R=reflect(-V,N);
      float rim=pow(max(0.,1.-abs(dot(N,V))),2.8),day=max(0.,dot(lightDir,N)),spec=pow(max(0.,dot(N,normalize(V+lightDir))),31.);
      ${medium==='ice'?ice:medium==='glass'?glass:water}
      gl_FragColor=vec4(col,fade*${medium==='ice'?'1.':'absorption'});
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,transparent:true,depthWrite:medium!=='glass',
  });
}
export function dialEtching(shared){
  return new T.ShaderMaterial({uniforms:{fade:shared.uFade},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 f;void main(){f=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 f;uniform float fade;void main(){float r=length(f),h=atan(f.y,f.x);
      float rim=1.-smoothstep(.0017,.004,abs(r-.465));
      float tick=(1.-smoothstep(.018,.055,abs(sin(h*12.))))*smoothstep(.413,.423,r)*(1.-smoothstep(.463,.468,r));
      float inner=(1.-smoothstep(.001,.004,abs(r-.387)))*.45;
      float a=max(inner,max(tick,rim*.6));if(a<.025)discard;gl_FragColor=vec4(.16,.43,.63,a*.74*fade);
      #include <colorspace_fragment>
    }`});
}
