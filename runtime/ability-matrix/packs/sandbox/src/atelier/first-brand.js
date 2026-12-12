import * as T from 'three';
import { frame } from '../core/FrameUniforms.js';

// A forge die carries a forked anvil under an open horseshoe. The face is
// incised in local coordinates, so the hot mark left on the ground has the
// same shape visible on the iron while it tumbles.
export function brandMaterial(shared){
  return new T.ShaderMaterial({
    uniforms:{uClock:shared.uClock,uFade:shared.uFade,uLightDir:frame.uLightDir},
    transparent:true,depthWrite:true,
    vertexShader:`varying vec3 pos,norm,kind;
      void main(){pos=position;kind=instanceColor;norm=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float uClock,uFade;uniform vec3 uLightDir;varying vec3 pos,norm,kind;
      float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
      float random(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
      void main(){vec2 p=pos.xy;float side=step(.23,abs(pos.z));
        vec2 a=abs(p);float edge=max(a.x*.87+a.y*.49,max(a.y*1.15,a.x*.96));
        float ore=random(floor(p*73.));float hammer=random(floor(p*17.+pos.z));
        float forged=.17+.18*hammer+.12*ore;
        float ring=abs(length(vec2(p.x,p.y+.02))-.295);
        if(p.y<-.10&&abs(p.x)<.13)ring=.2;
        float stamp=min(ring,seg(p,vec2(-.19,.065),vec2(.18,.065)));
        stamp=min(stamp,seg(p,vec2(-.13,.045),vec2(-.04,-.07)));
        stamp=min(stamp,seg(p,vec2(.14,.045),vec2(.04,-.07)));
        stamp=min(stamp,seg(p,vec2(0.,-.065),vec2(0.,-.16)));
        stamp=min(stamp,seg(p,vec2(-.10,-.16),vec2(.10,-.16)));
        float core=1.-smoothstep(.012,.034,stamp);
        float bevel=1.-smoothstep(.028,.057,stamp);
        float rivet=1.-smoothstep(.027,.038,length(a-vec2(.335,.229)));
        float sundot=.5+.5*max(dot(normalize(norm),normalize(mat3(viewMatrix)*uLightDir)),0.);
        float heat=clamp(kind.r,0.,1.);
        vec3 iron=mix(vec3(.026,.036,.048),vec3(.29,.24,.21),forged)*sundot;
        float rim=smoothstep(.37,.48,edge);
        vec3 c=iron+(rim*(.14+.6*hammer)+rivet*.36)*vec3(.83,.40,.13);
        c=mix(c,vec3(.025,.007,.003),bevel*side);
        c+=vec3(2.4,.54,.052)*core*heat*side+vec3(1.5,1.1,.31)*pow(core,5.)*side*heat;
        c+=vec3(.55,.12,.015)*rim*heat*(.45+.55*ore);
        if(kind.g>1.5){
          // The shoe left in the earth is the hot negative of the die:
          // smoky pits outside the stamped groove, incandescent in its cut.
          c=mix(vec3(.055,.022,.012),vec3(.135,.058,.017),ore*.69);
          c+=vec3(3.8,.81,.085)*core*heat+vec3(.64,.12,.013)*bevel*heat;
          c+=vec3(.49,.09,.008)*rim*heat*ore;
        }
        gl_FragColor=vec4(c,uFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
