/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/shared/realm.js
function realmShader(lod = 0) {
	return `
    uniform float realmCode, realmDepth;
    float rh(vec2 p){
      vec3 z=fract(p.xyx*vec3(.11369,.13787,.10987));
      z+=dot(z,z.yzx+19.19);
      return fract((z.x+z.y)*z.z);
    }
    float rn(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(rh(i),rh(i+vec2(1,0)),f.x),mix(rh(i+vec2(0,1)),rh(i+1.),f.x),f.y);
    }
    float rf(vec2 p){
      float a=0.,g=.53;
      for(int i=0;i<${lod >= 2 ? 3 : 5};i++){
        a+=rn(p)*g;g*=.51;
        p=mat2(1.63,-1.23,1.23,1.63)*p+1.53;
      }
      return a;
    }
    mat2 rRot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    float rStar(vec2 p){
      vec2 uv=fract(p)-.5;
      float rnd=rh(floor(p));
      return smoothstep(.83,1.,rnd)*exp(-dot(uv,uv)*(89.+119.*rnd));
    }
    vec3 otherWorld(vec2 uv,vec2 eyeShift,float tm,vec3 ink,vec3 tint,vec3 core){
      float choice=realmCode;
      vec2 drift=clamp(eyeShift,vec2(-1.3),vec2(1.3))*realmDepth;
      vec2 farPlane=uv-drift*.46;
      float parallax=realmDepth;
      vec2 sheet=rRot(-.47)*farPlane;
      float gas=rf(sheet*vec2(1.8,4.2)+vec2(.042*tm,4.2));
      float streak=abs(sheet.y+.16-.28*gas);
      vec3 dust=mix(tint,core,clamp(gas*.94,0.,1.));
      vec3 sky=vec3(.002,.003,.011)+ink*.065+pow(gas,3.8)*mix(tint,vec3(.49,.12,.87),.32)*1.75;
      sky+=dust*(.08+gas)*exp(-streak*(5.2+gas*2.7))*rf(sheet*7.);
      float stars=rStar(farPlane*23.)+rStar(farPlane*61.+74.2)*.7;
      sky+=mix(vec3(.8,.87,1.),core,.33)*stars*2.7;
      vec2 u=uv-.29*drift;
      if(choice<1.5){
        // A ringed planet, diffuse terminator and a distinct near moon.
        vec2 center=vec2(.026+.13*sin(.17*tm),.19+.041*cos(.3*tm));
        vec2 planet=u-center;
        float radius=.404;
        float dis=length(planet);
        vec2 qplanet=rRot(-.33)*planet;
        vec2 belt=qplanet*vec2(1.,4.7);
        float br=length(belt);
        float lines=smoothstep(.467,.5,br)*(1.-smoothstep(.72,.76,br))*(.21+.53*rn(vec2(br*113.,5.))+.18*sin(br*249.));
        vec3 ring=vec3(.91,.55,.31)+core*.36;
        if(qplanet.y>=0.)sky+=ring*lines;
        float atmosphere=exp(-abs(dis-radius)*48.);
        sky+=core*.44*atmosphere;
        if(dis<radius){
          vec3 n=vec3(planet/radius,sqrt(max(0.,1.-dis*dis/(radius*radius))));
          float sunny=dot(n,normalize(vec3(-.72,.44,.03)));
          float terrain=rf(vec2(n.x*3.+tm*.052+n.z,12.*n.y+1.7*gas));
          float zones=.5+.5*cos(n.y*24.+terrain*7.);
          vec3 albedo=mix(tint*.35+ink*.13,vec3(1.,.51,.19)+.2*core,.66*zones+.31*terrain);
          sky=albedo*(.025+1.24*max(.0,sunny))+(.3*core+tint*.4)*pow(1.-n.z,2.1);
          sky+=atmosphere*.78*core;
        }
        if(qplanet.y<0.)sky+=ring*lines;
        float moon=length(uv-.125*drift-vec2(.32+.045*sin(tm*.7),-.24));
        sky=mix(sky,ink*.035,1.-smoothstep(.082,.091,moon));
        sky+=core*.56*exp(-abs(moon-.087)*114.);
      }else if(choice<2.5){
        // A three-plane citadel and its reflection in water.
        vec2 q=u;
        float water=1.-step(-.29,q.y);
        if(water>.5)q=vec2(q.x+.026*sin(74.*q.y+tm*2.5),-.58-q.y+.031*rn(vec2(q.x*24.,q.y*171.-tm)));
        float sun=length(q-vec2(-.096,.18));
        sky+=vec3(1.3,.55,.13)*exp(-abs(q.y-.01)*4.3);
        sky+=vec3(1.,.78,.44)*(1.54*(1.-smoothstep(.224,.23,sun))+.92*exp(-sun*4.));
        for(int i=0;i<3;i++){
          float fi=float(i);
          vec2 pos=q+drift*(fi*.091);
          float xx=pos.x*(13.-fi*4.);
          float height=.58*pow(rh(vec2(floor(xx),fi+4.)),3.)+.32*exp(-abs(xx+.5)*.8)-.25-.07*fi;
          float col=abs(fract(xx)-.5);
          float y=pos.y-height;
          float block=max(col-.36,max(y-.012,y-.065+col*.54));
          float roof=max(col-.185,y-.19+col*.89);
          float tip=max(col-.025,y-.25);
          float mountain=pos.y+.215+.098*fi-.18*rn(vec2(pos.x*8.,fi))-.032*rn(vec2(pos.x*31.,fi));
          float land=1.-smoothstep(-.006,.002,min(mountain,min(block,min(roof,tip))));
          float windows=step(.73,fract(pos.y*47.))*step(.6,fract(xx*3.))*step(.42,rh(floor(vec2(xx*3.,pos.y*47.))));
          sky=mix(sky,.025*ink+vec3(.044,.018,.062)*(2.2-fi)+vec3(1.,.43,.2)*windows*.6,land);
        }
        sky*=1.-water*(.38+.28*rn(vec2(q.x*11.,q.y*190.)));
      }else{
        // Event horizon surrounded by advected streams and receding light.
        vec2 d=uv-drift*.235;
        float rad=length(d);
        float a=atan(d.y,d.x);
        vec2 path=rRot(2.8*log(.08+rad)-.72*tm)*d/(rad+.14);
        float field=rf(path*6.+.15*tm);
        float line=pow(.5+.5*cos(rad*67.-tm*5.7+field*11.),4.);
        sky+=mix(core,tint,field)*exp(-abs(rad-.348)*7.4)*(.16+.96*line+field*.43);
        sky*=smoothstep(.235,.253,rad);
        sky+=vec3(1.,.67,.27)*2.12*exp(-abs(rad-.248)*121.);
        sky+=core*pow(abs(cos(a*13.+tm)),26.)*exp(-abs(rad-.29)*7.)*.25;
      }
      for(int i=0;i<${lod >= 2 ? 1 : 3};i++){
        float k=float(i);
        vec2 layer=(uv-drift*(.18-.063*k))*vec2(18.,13.)+vec2(.5,.2)*tm*(.23+.46*k);
        sky+=rStar(layer)*(.4+.3*k)*core;
      }
      return sky;
    }
  `;
}
//#endregion
export { realmShader as t };
