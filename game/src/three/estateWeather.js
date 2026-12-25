import * as T from 'three';
import { reflectionRefresh } from './reflectionRefresh.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

// Energy returned by the air/water boundary. F0 for n=1.333 is ~.0204.
// Puddles pool first in low joints. The falling wave fades at the cell edge.
export function rainMirror(camera, height, state) {
  const mirror = new Reflector(new T.PlaneGeometry(5.91,59.98), {
    textureWidth:640, textureHeight:360, multisample:0, clipBias:.0002,
    shader: {
      uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null}},
      vertexShader:`
        uniform mat4 textureMatrix;
        varying vec4 projected;
        varying vec3 eye;
        varying vec2 st;
        void main() {
          projected=textureMatrix*vec4(position,1.);
          st=position.xy;
          eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D tDiffuse, relief;
        uniform float clock, wet, rain;
        varying vec4 projected;
        varying vec3 eye;
        varying vec2 st;
        void main() {
          float pit=texture2D(relief,vec2(st.x,-st.y)/4.2+.5).r;
          float pool=.44+.17*sin(st.x*2.21+sin(st.y*3.3))+.12*sin(st.y*4.+st.x);
          float mask=smoothstep(-.14,.09,pool-pit+.46*wet-.23);
          vec2 uv=st*1.3;
          float seed=fract(sin(dot(floor(uv),vec2(17.3,62.1)))*153.7);
          vec2 center=fract(uv)-.5;
          float age=fract(clock*1.34+seed);
          float r=length(center);
          float d=r-age*.43;
          float ring=sin(100.*d)*exp(-550.*d*d)*(1.-age)*(1.-smoothstep(.38,.5,r));
          vec2 offset=center*(.017*ring*rain)+vec2(.002,.003)*(pit-.5);
          float fresnel=.0204+.9796*pow(1.-clamp(normalize(eye).y,0.,1.),5.);
          vec3 reflected=texture2D(tDiffuse, projected.xy/projected.w+offset).rgb;
          gl_FragColor=vec4(reflected,mask*wet*fresnel);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  mirror.rotation.x=-Math.PI/2;
  mirror.position.y=.078;
  mirror.material.transparent=true;
  mirror.material.depthWrite=false;
  Object.assign(mirror.material.uniforms, state, {relief:{value:height}});
  const render=mirror.onBeforeRender;
  const refresh=reflectionRefresh(mirror.getRenderTarget());
  mirror.onBeforeRender=function(renderer,scene,view) {
    if (view!==camera || scene.overrideMaterial || !refresh(view,state.clock.value)) return;
    const before=renderer.getRenderTarget(), shadow=renderer.shadowMap.autoUpdate, xr=renderer.xr.enabled;
    try { render.call(this,renderer,scene,view); }
    finally {
      this.visible=true;
      renderer.shadowMap.autoUpdate=shadow;
      renderer.xr.enabled=xr;
      renderer.setRenderTarget(before);
    }
  };
  return mirror;
}

export function mapleFall(count) {
  const shape = new T.Shape();
  shape.moveTo(0,-.88);
  for (const [x,y] of [[-.09,-.42],[-.76,-.27],[-.43,-.04],[-.91,.53],[-.28,.26],[0,1.14],
    [.28,.26],[.91,.53],[.43,-.04],[.76,-.27],[.09,-.42]]) shape.lineTo(x,y);
  const g=new T.ShapeGeometry(shape), m=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.9});
  const mesh=new T.InstancedMesh(g,m,count), o=new T.Object3D();
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for(let i=0;i<count;i++) mesh.setColorAt(i,new T.Color([0xb83111,0xe88427,0x8a2311][i%3]));
  return { mesh, update(t,wind) {
    for(let i=0;i<count;i++){
      const p=i*2.39996, age=(i*.618034+t*(.067+.018*Math.sin(i)))%1;
      const a=p+2.4*t;
      o.position.set(4.5*Math.sin(p)+Math.sin(a)*.46+age*wind.x*.38, .09+8.1*(1-age),
        27*Math.cos(p*2.3)+.51*Math.cos(a*.61)+age*wind.z*.38);
      o.rotation.set(-Math.PI/2+Math.sin(a)*.94,p+age*3,Math.cos(a*.8));
      o.scale.setScalar((.061+.021*Math.sin(p))*Math.min(1,age*8,(1-age)*18));
      o.updateMatrix(); mesh.setMatrixAt(i,o.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  }};
}
