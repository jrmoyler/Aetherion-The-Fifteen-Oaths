import { AlwaysDepth, Vector3 } from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Integrate height falloff along the visible ray, ending at the opaque scene
// depth. A separate depth pass would miss foliage alpha and double draw cost.
export function valleyMist(camera) {
  const pass = new ShaderPass({
    uniforms: {
      tDiffuse:{value:null}, sceneDepth:{value:null}, inverseLens:{value:null},
      cameraWorld:{value:null}, baseHeight:{value:0}, humidity:{value:0},
      air:{value:new Vector3(.43,.49,.52)}, seconds:{value:0}
    },
    vertexShader:`varying vec2 at;
      void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    varying vec2 at;
    uniform sampler2D tDiffuse, sceneDepth;
    uniform mat4 inverseLens, cameraWorld;
    uniform vec3 air;
    uniform float humidity,baseHeight,seconds;
    void main() {
      vec4 pixel=texture2D(tDiffuse,at);
      float depth=texture2D(sceneDepth,at).r;
      gl_FragDepth=depth;
      vec4 eye=inverseLens*vec4(at*2.-1.,depth*2.-1.,1.);
      vec3 ray=mat3(cameraWorld)*(eye.xyz/eye.w);
      float distanceToSurface=max(length(ray),.001);
      float stepLength=min(92.,distanceToSurface)/8.;
      vec3 delta=ray*(stepLength/distanceToSurface);
      vec3 p=cameraWorld[3].xyz+.5*delta;
      float thickness=0.;
      for(int i=0;i<8;i++){
        float drift=.92+.28*sin(p.x*.19+seconds*.11+sin(p.z*.17))+ .2*cos(p.z*.32-seconds*.17+p.y);
        thickness+=max(0.,drift)*exp(-max(0.,p.y-baseHeight)*.39);
        p+=delta;
      }
      float amount=1.-exp(-humidity*thickness*stepLength);
      gl_FragColor=vec4(mix(pixel.rgb,air,amount),pixel.a);
    }`
  });
  // This precedes GTAO. Forward the original depth into the swapped target
  // so the AO reconstruction sees the same surfaces, including leaf cut-outs.
  pass.material.depthFunc=AlwaysDepth;
  pass.material.depthTest=pass.material.depthWrite=true;
  pass.uniforms.inverseLens.value=camera.projectionMatrixInverse;
  pass.uniforms.cameraWorld.value=camera.matrixWorld;
  const render=pass.render;
  pass.render=function(renderer,write,read,...args){
    this.uniforms.sceneDepth.value=read.depthTexture;
    render.call(this,renderer,write,read,...args);
  };
  pass.enabled=false;
  return pass;
}
