import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

const poses = [
  [[-.34,.16],[-.48,.39],[.40,.43],[.53,.54],[-.36,-.24],[-.50,-.54],[.26,-.39],[.06,-.72]],
  [[-.36,.19],[-.22,.03],[.28,.50],[.47,.69],[-.26,-.31],[-.48,-.23],[.28,-.24],[.31,-.62]],
  [[-.27,.49],[-.44,.59],[.34,.46],[.52,.46],[-.29,-.21],[-.44,-.37],[.34,-.18],[.16,-.48]],
  [[-.33,.45],[-.45,.70],[.39,.30],[.47,.16],[-.21,-.40],[-.30,-.63],[.27,-.30],[.51,-.39]],
  [[-.35,.23],[-.51,.37],[.34,.18],[.43,.37],[-.29,-.32],[-.39,-.67],[.25,-.40],[.34,-.68]]
];

export function chronophotograph(parent, frame) {
  const points = poses[frame].map(p=>'vec2('+p.map(x=>x.toFixed(2)).join(',')+')');
  const strokes = [
    ['vec2(-.10,.29)',points[0],'.065','.048'],[points[0],points[1],'.052','.037'],
    ['vec2(.12,.29)',points[2],'.066','.047'],[points[2],points[3],'.050','.036'],
    ['vec2(-.06,-.025)',points[4],'.093','.063'],[points[4],points[5],'.071','.038'],
    ['vec2(.08,-.025)',points[6],'.092','.062'],[points[6],points[7],'.070','.036']
  ];
  const develop = {value:0};
  const material = new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,uniforms:{develop},
    vertexShader:`varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 v; uniform float develop;
      float limb(vec2 p,vec2 a,vec2 b,float aR,float bR){
        vec2 delta=b-a;float u=clamp(dot(p-a,delta)/dot(delta,delta),0.,1.);
        return length(p-a-delta*u)-mix(aR,bR,u);
      }
      void main(){
        vec2 p=v*vec2(1.40,1.76);
        float d=length((p-vec2(.035,.46))*vec2(.87,1.0))-.11;
        d=min(d,limb(p,vec2(.016,.34),vec2(.01,-.01),.145,.10));
        ${strokes.map(([a,b,r1,r2])=>'d=min(d,limb(p,'+a+','+b+','+r1+','+r2+'));').join('\n')}
        float edge=1.-smoothstep(.002,.035,abs(d));
        float figure=1.-smoothstep(-.008,.012,d);
        float exposure=smoothstep(.0,.8,develop);
        float grain=fract(sin(dot(floor(p*73.),vec2(73.91,31.72)))*17539.47);
        float vignette=1.-smoothstep(.36,.72,length(v));
        float alpha=exposure*vignette*(.16+.67*figure+.15*edge);
        if(alpha<.015)discard;
        vec3 c=mix(vec3(.032,.018,.092),vec3(.64,.74,.83),figure*(.66+.23*grain));
        gl_FragColor=vec4(c+vec3(.36,.28,.13)*edge,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const film=new Mesh(new PlaneGeometry(1.93,2.18),material);
  film.position.z=-.06;
  parent.add(film);
  return develop;
}
