/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { D as polar, M as sq, r as fxMaterial } from "./material.js";
import { i as lcgBytes, r as lcg, s as randomFloats } from "./rng.js";
import { i as instancedPlane, n as instancedFromOwned } from "./instanced.js";
import "./geometry.js";
import * as T from "three";
//#region src/shared/kiln/burn.js
function flowMap() {
	const data = new Uint8Array(16384 * 4);
	const byte = lcgBytes(71791);
	for (let i = 0; i < data.length; i += 4) {
		data[i] = byte();
		data[i + 1] = byte();
	}
	for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
		const i = 4 * (x + y * 128), j = 4 * ((x + 17 & 127) + (y + 43 & 127) * 128);
		data[i + 2] = data[j];
		data[i + 3] = data[j + 1];
	}
	const tex = new T.DataTexture(data, 128, 128, T.RGBAFormat);
	tex.magFilter = tex.minFilter = T.LinearFilter;
	tex.wrapS = tex.wrapT = T.RepeatWrapping;
	tex.needsUpdate = true;
	return tex;
}
const header = `
  uniform float seconds,phase,jitter,swirl,mode,look,fade,flash,front,cycle;
  uniform vec3 ash,fire,core;
  uniform vec2 gust;
  uniform vec4 body;
  const float TAU=6.28318530718;
  ${sq}
  ${polar}
  mat2 spin(float a){vec2 h=polar(a);return mat2(h.x,h.y,-h.y,h.x);}
`;
const flow = `
  uniform sampler2D kilnField;
  vec2 flow(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec4 pair=textureLod(kilnField,(i.xy+f.xy+i.z*vec2(17.,43.)+.5)/128.,0.);
    return mix(pair.rg,pair.ba,f.z);
  }
  vec3 tone(vec3 c){
    if(look==1.)return .81*c;
    if(look==2.)return 1.09*c;
    if(look==3.)return .034+floor(6.*c+.28)/6.;
    return c;
  }
`;
function field(r, variant) {
	const lod = Math.max(r.quality === "eco" ? 2 : 0, Math.min(3, r.lod | 0));
	const [ash, fire, core] = r.colors.map((c) => new T.Color(c));
	const seed = r.seed ?? r.id, uniform = (value) => ({ value });
	const uniforms = {
		seconds: uniform(0),
		phase: uniform(0),
		cycle: uniform(0),
		kilnField: uniform(flowMap()),
		ash: uniform(ash),
		fire: uniform(fire),
		core: uniform(core),
		swirl: uniform(r.turbulence ?? 1),
		mode: uniform(variant),
		look: uniform({
			natural: 1,
			stylized: 2,
			toon: 3
		}[r.style] || 0),
		jitter: uniform(seed % 121 * .813),
		gust: uniform(new T.Vector2()),
		body: uniform(new T.Vector4()),
		fade: uniform(1),
		flash: uniform(0),
		front: uniform(0)
	};
	function layer(group, label, geo, shaders, order, options = {}) {
		const material = fxMaterial({
			uniforms: {
				...uniforms,
				...options.uniforms
			},
			transparent: true,
			depthWrite: false,
			blending: options.add ? T.AdditiveBlending : T.NormalBlending,
			side: options.two ? T.DoubleSide : T.FrontSide,
			forceSinglePass: true,
			chunks: ["sat"],
			vertex: header + shaders[0],
			fragment: header + flow + shaders[1].replace("FINISH", "")
		});
		const mesh = new T.Mesh(geo, material);
		mesh.name = "Kiln / " + label;
		mesh.renderOrder = order;
		mesh.frustumCulled = false;
		group.add(mesh);
		return mesh;
	}
	function copies(count, u = 1, v = 1) {
		return instancedPlane({
			segX: u,
			segY: v,
			count,
			attributes: { lot: [randomFloats(count * 4, lcg(seed ^ Math.imul(count, 317))), 4] }
		});
	}
	function update(seconds, wx = 0, wz = 0) {
		const p = seconds / r.duration;
		uniforms.phase.value = r.loop ? p % 1 : p;
		uniforms.cycle.value = Math.cos(2 * Math.PI * p);
		uniforms.seconds.value = seconds;
		const force = Math.hypot(wx, wz);
		uniforms.gust.value.set(wx, wz).multiplyScalar(1 / (2.4 + .62 * force));
		if (r.contacts?.length && r.cine) {
			const a = seconds - r.cine.hit * r.duration, b = seconds - r.cine.wave * r.duration;
			uniforms.flash.value = a < 0 ? 0 : Math.exp(-a * 4.4);
			uniforms.front.value = b < 0 ? 0 : Math.min(1, b * .95);
		}
		return uniforms.phase.value;
	}
	return {
		uniforms,
		update,
		layer,
		copies,
		lod,
		variant,
		density: r.density ?? 1
	};
}
const ground = [`
  varying vec2 uv0;
  void main(){
    uv0=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,.018,position.y,1.);
  }
`, `
  varying vec2 uv0;
  void main(){
    float t=seconds;
    vec2 p=uv0;
    vec2 coarse=flow(vec3(p*5.,jitter));
    vec2 fine=flow(vec3(p*19.+coarse*2.7,jitter+3.));
    vec2 hot=flow(vec3(p*8.+coarse*1.6,jitter+.68*t));
    float l=length(p);
    float r=l+.098*(coarse.x-.5)+.055*(fine.y-.5);
    float rim=mode==0.?.415:mode==9.?.53:mode==11.?phase*.81:mode==3.?.28:.12;
    if(mode==8.)r=length(vec2(max(0.,abs(p.x)-.51),p.y*.59))+.09*(fine.x-.5);
    if(mode==10.)r=length(vec2(abs(p.x)-.47,p.y*.67))+.08*(fine.y-.5);
    float u=abs(r-rim);
    float cracks=1.-smoothstep(.002,.047,abs(fine.x+.19*coarse.x-.58));
    float fireline=exp2(-34.*u)*(hot.y+.17)+.18*exp2(-8.*u);
    float scorch=(1.-smoothstep(.19,.88,r))*(.36+.55*fine.y);
    float blast=exp2(-67.*abs(l-.22-.69*front))*(1.-front)*smoothstep(0.,.04,front);
    float mul=mode==1.||mode==2.||mode==4.||mode==5.?.26:1.;
    float glow=fireline*(.38+.96*hot.x+1.6*cracks)*mul;
    vec3 c=vec3(.008,.003,.004)+.19*ash*scorch+glow*mix(ash,fire,.48)+blast*(core+fire);
    c+=flash*fire*(1.-smoothstep(0.,.7,r));
    float alpha=sat(.84*scorch+1.42*glow+blast+.19*flash)*(1.-smoothstep(.79,.982,l))*fade;
    gl_FragColor=vec4(tone(c),alpha);
    FINISH
  }
`];
const sparks = [`
  attribute vec4 lot;
  varying vec2 pixel;
  varying vec2 attenuation;
  void main(){
    float age=fract(lot.x+seconds*(.31+.52*lot.y));
    float turn=TAU*lot.z+2.7*age;
    vec2 d=polar(turn);
    float strength=mode==0.?.56:mode<6.?.68:.88;
    float height=(.65+4.9*lot.w*lot.w)*age;
    vec2 foot=d*(.37+(1.-lot.w)*1.62);
    if(mode==0.){
      foot=d*(2.08+lot.y*1.19*age);
      height=(.34+2.27*lot.w*lot.w)*sin(age*3.141593);
    }
    if(mode==7.)foot=d*(.64+.47*age);
    if(mode==8.)foot.x=7.1*(lot.z-.5);
    if(mode==9.)foot=d*2.4;
    if(mode==10.)foot=vec2(sign(lot.z-.5)*1.78*(1.-age),lot.y-.5);
    if(mode==11.){
      foot=d*(phase*4.05+.24*lot.y);
      height*=.57;
    }
    vec2 wind=gust*age*age*1.71;
    vec3 p=vec3(foot.x+wind.x,height+.043,foot.y+wind.y);
    vec3 tangent=vec3(.18*d.x+gust.x,.63,.18*d.y+gust.y);
    if(mode<6.&&mode>0.){
      vec3 axis=normalize(vec3(d.x,lot.y*2.-1.,d.y));
      if(mode==5.)axis=vec3(d.x,lot.y*.15-.07,d.y);
      float radius=(mode==5.?1.11+.77*lot.x:1.04+.48*age)*body.w;
      p=body.xyz+radius*axis;
      tangent=vec3(-d.y,.14,d.x);
      if(mode==5.)p.xy=body.xy+spin(.25+.16*cycle)*(p.xy-body.xy);
      if(mode==3.&&phase>.64){
        float ageOut=(phase-.64)*2.8;
        p=vec3(d.x,.0,d.y)*ageOut*(2.6+lot.z*3.1);
        p.y=.11+5.23*lot.y*sin(ageOut*3.14);
        tangent=vec3(d.x,cos(3.14*ageOut),d.y);
      }
    }
    float impulse=flash*lot.y;
    p.xz+=d*impulse;
    p.y+=impulse*lot.w;
    vec4 center=modelViewMatrix*vec4(p,1.);
    vec2 dir=normalize((modelViewMatrix*vec4(tangent,0.)).xy+.00001);
    float size=(.016+.037*pow(lot.w,5.))*(1.+impulse);
    vec2 offset=position.xy*vec2(size,size*(1.5+3.1*lot.y));
    center.xy+=(dir*offset.y+vec2(dir.y,-dir.x)*offset.x)*length(modelViewMatrix[0].xyz);
    gl_Position=projectionMatrix*center;
    pixel=position.xy;
    attenuation=vec2(fade*strength*sin(3.141593*age)*(.66+.34*sin(19.*seconds+turn)),lot.y);
  }
`, `
  varying vec2 pixel;
  varying vec2 attenuation;
  void main(){
    float r=dot(pixel,pixel);
    float halo=exp2(-7.*r),bead=exp2(-32.*r);
    gl_FragColor=vec4((fire*3.1+core*(bead+.1)*2.1)*(.45+attenuation.y),attenuation.x*(.52*halo+bead));
    FINISH
  }
`];
//#endregion
//#region src/shared/kiln/fuel.js
const chunks = [`
  attribute vec4 grain;
  varying vec3 pos,N;
  varying float temp;
  void main(){
    float i=grain.x;
    vec2 dir=polar(2.39996323*i);
    float size=.062+.24*grain.z*grain.z;
    float radial=1.69*sqrt(grain.w);
    if(mode==0.){
      radial=1.52+1.79*grain.w*grain.w;
      size*=.64;
    }
    vec3 n=normalize(position);
    float shape=.85+.14*sin(23.*n.x+17.*n.z+11.*n.y+i);
    vec3 v=n*size*shape*vec3(1.,.68,.74);
    v.xz=spin(15.71*grain.y)*v.xz;
    pos=vec3(dir.x*radial,.017+.34*size,dir.y*radial)+v;
    if(mode==0.){
      float a=fract(.77*seconds+grain.z);
      pos.y+=(.095+1.01*grain.y)*sin(3.141593*a)*step(.71,grain.w);
    }
    N=n;
    N.xz=spin(15.71*grain.y)*N.xz;
    temp=.57+.49*grain.y-.24*grain.w;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }
`, `
  varying vec3 pos,N;
  varying float temp;
  void main(){
    vec2 a=flow(pos*8.46);
    vec2 b=flow(pos*23.1+1.91*a.x);
    float chill=1.-sat(dot(normalize(N),normalize(vec3(-pos.x,.86,-pos.z))));
    float coal=sat(temp+.58*a.y+.27*b.x-.53*chill+.048*sin(seconds*4.74+pos.x*4.31));
    float vein=1.-smoothstep(.003,.084,abs(a.x+.29*b.y-.63));
    vec3 stone=vec3(.054,.055,.061)*(.51+.57*b.x)*(.75+.53*N.y);
    vec3 c=stone+ash*(.028+.17*coal)+fire*(.057+1.92*vein)*sq(coal);
    c+=mix(fire,core,.41)*sq(smoothstep(.71,1.,coal))*(.21+2.21*vein);
    gl_FragColor=vec4(c,fade);
    FINISH
  }
`];
function fuel(group, layer, r, lod) {
	const count = [
		231,
		184,
		137,
		93
	][lod];
	const data = new Float32Array(count * 4);
	for (let i = 0; i < count; i++) data.set([
		i,
		(.317 * i + .12) % 1,
		i * .231109 % 1,
		i * .743113 % 1
	], 4 * i);
	const mesh = layer(group, "Cracked fuel", instancedFromOwned(new T.IcosahedronGeometry(1, lod > 1 ? 0 : 1), count, { grain: [data, 4] }), chunks, 1);
	mesh.material.depthWrite = true;
	if (r.hearthFuel === "wide") mesh.scale.set(1.47, 1, .43);
}
//#endregion
//#region src/shared/kiln/veils.js
const veils = [`
  attribute vec4 lot;
  uniform vec3 extent;
  uniform float lift;
  varying vec2 coord;
  varying vec3 thermals;
  void main(){
    float t=seconds,v=position.x,u=.5+.5*position.y;
    float age=fract(lot.y+t*(.38+.71*lot.z));
    float warm=sin(3.141593*age);
    float h=(.014+.28*lot.z+.49*lot.w*lot.w)*u;
    float azimuth=6.283185*lot.x+1.23*sin(1.7*age)-.47*h;
    float distance=(.31+.25*lot.y)*(1.-.91*u);
    float curl=9.7*u-4.1*t+lot.z*17.;
    vec2 fold=polar(curl*.67)*(.024+.049*u)*swirl;
    vec2 p=extent.xz*(distance*polar(azimuth)+fold)+gust*h*(.38+.62*h)*lift;
    vec4 center=modelViewMatrix*vec4(p.x,h*extent.y,p.y,1.);
    float size=extent.x*(.033+.097*lot.w)*(.28+.73*warm);
    center.x+=length(modelViewMatrix[0].xyz)*size*v;
    gl_Position=projectionMatrix*center;
    coord=vec2(v,u);
    thermals=vec3(warm,lot.y,age);
  }
`, `
  varying vec2 coord;
  varying vec3 thermals;
  uniform float plume;
  void main(){
    float u=coord.y,v=coord.x;
    vec3 loc=vec3(v*.52,3.8*u-1.6*seconds,thermals.y*19.);
    vec2 n=flow(loc),m=flow(loc*2.7+n.x);
    float ridge=abs(v+.64*(n.x-.5)+.22*(m.x-.5));
    float fold=exp2(-7.*ridge);
    float w=(1.-v*v)*sin(3.141593*sqrt(sat(u)));
    float tongue=w*(.34+.96*fold)*(.32+.87*n.y);
    float burn=1.-smoothstep(.19,.81,u+.1*thermals.z-.23*m.x);
    vec3 color=mix(ash,fire*1.68,smoothstep(.04,.31,u))+core*fold;
    color=mix(vec3(.086,.091,.11),color,burn);
    gl_FragColor=vec4(color,.69*tongue*thermals.x*fade*plume);
    FINISH
  }
`];
//#endregion
//#region src/shared/kiln/hearth.js
function volume(samples, detail) {
	return [`
    varying vec3 entry,eye;
    uniform vec3 extent;
    uniform float lift;
    void main(){
      entry=position+vec3(0.,.5,0.);
      vec3 p=entry*extent;
      p.xz+=gust*entry.y*lift;
      eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
      eye.xz-=gust*(eye.y/extent.y)*lift;
      eye/=extent;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }
  `, `
    varying vec3 entry,eye;
    uniform vec3 extent;
    uniform float lift,plume,soot,quiet,velocity;
    void main(){
      vec3 ray=normalize(entry-eye);
      vec3 side=mix(vec3(-1.,0.,-1.),vec3(1.),step(vec3(0.),ray));
      vec3 dist=abs(side-entry)/max(vec3(.000001),abs(ray));
      float range=min(dist.x,min(dist.y,dist.z));
      // Keep the spacing fixed along each viewing direction. Scaling
      // it to the clipped chord would cause bands wherever rays hit the floor.
      float span=1./max(max(abs(ray.x),abs(ray.z))*.5,abs(ray.y));
      float ds=span/float(${samples});
      vec3 delta=ray*ds;
      float jittered=fract(52.982*.999*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec3 p=entry+(.407+.186*jittered)*delta;
      float weight=1.;
      vec3 radiance=vec3(0.);
      float t=seconds*velocity;
      float breeze=.42+.47*swirl;

      vec2 curvingWind=gust*lift/extent.xz;
      for(int i=0;i<${samples};i++,p+=delta){
        if((float(i)+.5)*ds>range)break;
        float h=p.y;
        vec2 q=p.xz+curvingWind*(h-h*h)*.69;
        vec2 noiseSpace=q;
        float width=.51-.81*h;

        float power=1.;
        if(mode==7.){
          q=spin(9.2*h-t*2.7)*q;
          q.x=abs(q.x)-.278+.12*h;
          width=.272-.18*h;
          power=1.19;
        }
        if(mode==8.){
          q.x=max(0.,abs(q.x)-.54)*1.32;
          q.y*=.69;
          width=.34-.5*h;
        }
        if(mode==9.){
          q=vec2(length(q)-(.57-.31*h+.046*cycle),0.);
          width=.14-.165*h;
          power=.77;
        }
        if(mode==10.){
          q.x=abs(q.x)-.524+.86*h;
          q.y*=.73;
          width=.194-.117*h;
          power=.61;
        }
        if(mode==11.){
          q=vec2(length(q)-(.035+phase*.774-.164*h),0.);
          width=.155-.193*h;
          power=.7;
        }
        if(length(q)>max(width,.052)+.44*power)continue;
        vec3 a=vec3(noiseSpace*3.7,h*3.81-t*1.14);
        a.xy+=vec2(jitter,.73*jitter);
        vec2 drift=flow(a*.71+vec3(t*.12,0.,0.))-.5;
        vec2 rolling=flow(a*1.45+vec3(drift*1.82,t*.28))-.5;
        float variance=1.04*power*breeze*(1.-.84*quiet)*(.49+.51*smoothstep(0.,.26,h));
        q+=drift*variance*(.26+.67*h);
        q+=rolling*variance*(.076+.16*h);
        float rad=length(q);
        vec3 b=vec3(a.xy*1.77+drift*2.37+rolling*1.12,h*3.33-t*1.73);
        vec2 sheet=flow(b)-.5;
        vec2 detail=flow(b*2.23+vec3(sheet*.91,t*.14))-.5;
        ${detail ? "detail+=.41*(flow(b*4.68+vec3(rolling*2.14,-t*.47))-.5);" : ""}
        // Inner and outer temperature fields share the moving folds. The
        // smoke takes over as temperature drops, without a second billboard.
        float tongues=variance*(.47*sheet.x+.165*detail.x+.204*rolling.x);
        float distanceToGas=max(.038,width)-rad+variance*(.12*sheet.y+.07*detail.y);
        float sense=width-rad+tongues;
        if(mode==6.)sense+=.069*(1.-smoothstep(.0,.11,h));
        float thin=smoothstep(-.069,.074,sense);
        float hot=smoothstep(-.02,.245,sense);
        float height=sat(h/plume);
        float shallow=1.-smoothstep(.0,.137,h);
        float root=.58*shallow*sat(1.34-.72*hot+.54*sheet.y);
        float combustion=smoothstep(-.003,.016,h)*thin*(1.-smoothstep(.29,.83,height+.19*sheet.y));
        float mist=smoothstep(-.097,.153,distanceToGas)*smoothstep(.025,.35,h)
                  *(1.-smoothstep(.52,.98,h))*(.94+.77*rolling.y+.63*detail.x);
        float fold=smoothstep(.062,.36,abs(sheet.x+.61*rolling.x+.35*detail.x));
        float ridges=1.-smoothstep(.043,.26,abs(sheet.y+.23*detail.y+.24*drift.x));
        float density=combustion*(1.43+.58*fold)+1.65*soot*mist*(1.-combustion);
        float edge=max(abs(p.x),abs(p.z));
        density*=1.-smoothstep(.79,.995,edge);
        float contribution=1.-exp2(-density*ds*8.6);
        float energy=sat(.137+.81*hot-.43*h+sheet.y*.39+detail.y*.19-root+.28*fold-.16*ridges);
        vec3 base=mix(ash*.17,fire*1.13,smoothstep(.0,.54,energy));
        base=mix(base,core*1.67,smoothstep(.54,.99,energy));
        vec3 sootColor=vec3(.075,.078,.099)*(.44+2.2*ridges)+ash*.035+fire*(.09+.13*hot)*sq(1.-h);
        vec3 color=mix(sootColor,base*(.68+.46*thin)*(.84+.38*fold),sat(combustion*1.36));
        radiance+=weight*contribution*color;
        weight*=1.-contribution;
        if(weight<.019)break;
      }
      float alpha=1.-weight;
      gl_FragColor=vec4(tone(radiance/max(.002,alpha)),alpha*fade);
      FINISH
    }
  `];
}
const profiles = {
	6: [
		3.02,
		6.94,
		3.02,
		2.1,
		1,
		.92
	],
	7: [
		2.68,
		8.35,
		2.68,
		1.59,
		1.18,
		.88
	],
	8: [
		5.31,
		6.32,
		1.86,
		1.61,
		.91,
		1.25
	],
	9: [
		4.19,
		5.67,
		4.19,
		1.21,
		.86,
		.61
	],
	10: [
		3.64,
		7.77,
		1.57,
		.82,
		1.47,
		.47
	],
	11: [
		5.18,
		4.05,
		5.18,
		1.04,
		1.19,
		1.06
	]
};
const heritage = {
	201: [
		1.23,
		5.67,
		1.23,
		1.33,
		1.37,
		.68
	],
	203: [
		2.76,
		6.24,
		2.76,
		1.62,
		1,
		1.2
	],
	204: [
		2.47,
		7.94,
		2.47,
		2.11,
		.94,
		1.72
	],
	205: [
		.68,
		4.69,
		.68,
		.39,
		.45,
		.09
	],
	207: [
		3.41,
		5.81,
		1.44,
		.63,
		.89,
		.53
	],
	208: [
		3.51,
		2.51,
		2.68,
		.7,
		.74,
		.57
	],
	222: [
		4.68,
		6.82,
		2.55,
		2.01,
		1.28,
		1.57
	],
	233: [
		3.57,
		6.81,
		1.71,
		.56,
		1.33,
		.53
	],
	421: [
		2.22,
		7.1,
		2.22,
		1.83,
		1.19,
		.47
	],
	422: [
		3.01,
		7.86,
		3.01,
		1.37,
		1.14,
		1.28
	],
	423: [
		2.83,
		7.51,
		2.83,
		1.55,
		1.15,
		.82
	],
	424: [
		2.72,
		7.28,
		2.72,
		2.07,
		.89,
		1.52
	],
	435: [
		2.97,
		5.62,
		1.59,
		1.31,
		1.29,
		.81
	],
	708: [
		3.92,
		5.69,
		3.92,
		1.1,
		.71,
		.46
	],
	784: [
		3.51,
		7.29,
		3.51,
		1.99,
		1.13,
		1.68
	],
	901: [
		2.15,
		5.88,
		2.15,
		1.47,
		1.32,
		1.15
	],
	991: [
		2.63,
		6.21,
		2.63,
		1.63,
		.93,
		.97
	]
};
function hearth(group, r, legacy = false) {
	const variant = legacy ? {
		207: 8,
		222: 8,
		233: 10,
		422: 7,
		435: 10,
		708: 9,
		784: 7
	}[r.id] ?? 6 : r.variant;
	const { uniforms, layer, copies, lod, update, density } = field(r, variant);
	const [x, y, z, lean, speed, smoke] = legacy && heritage[r.id] || profiles[variant] || profiles[6];
	const candle = Boolean(r.hearthCandle);
	const extent = new T.Vector3(x, y, z), power = T.MathUtils.clamp(density, .25, 1.7);
	layer(group, "Radiant footprint", new T.PlaneGeometry(2, 2), ground, 0, { two: true }).scale.set(x, 1, z);
	if (r.hearthFuel) fuel(group, layer, r, lod);
	const extra = {
		extent: { value: extent },
		lift: { value: lean },
		velocity: { value: speed },
		quiet: { value: candle ? 1 : 0 },
		plume: { value: 1 },
		soot: { value: smoke * (.91 + .13 * power) }
	};
	layer(group, "Advected gas", new T.BoxGeometry(2, 1, 2), volume([
		33,
		25,
		17,
		11
	][lod], lod < 2), 2, { uniforms: extra });
	if (variant === 6 && !candle) layer(group, "Flame veils", copies(7 + Math.ceil(density * 17), 1, lod > 1 ? 12 : 25), veils, 3, {
		uniforms: extra,
		two: true
	});
	const coals = candle ? null : layer(group, "Convection sparks", copies(Math.max(8, Math.floor(257 * density))), sparks, 4, { add: true });
	const ramp = T.MathUtils.smoothstep;
	return (t, wx = 0, wz = 0) => {
		const p = update(t, wx, wz);
		let scale = 1, plume = 1, alpha = 1;
		if (!legacy && !r.loop) {
			scale = .09 + .91 * ramp(p, 0, .108) - .69 * ramp(p, .76, .98);
			plume = 1 - .81 * ramp(p, .76, .94);
			alpha = ramp(p, 0, .027) * (1 - ramp(p, .9, 1));
		}
		if (variant === 8) plume = .89 + .11 * Math.cos(2 * Math.PI * (p - .3));
		if (variant === 10) plume = .9 + .1 * Math.cos(2 * Math.PI * (p - .66));
		extent.y = y * scale;
		extra.plume.value = plume;
		extra.lift.value = lean * scale;
		uniforms.fade.value = alpha;
		if (coals) coals.scale.set(x / (variant === 8 ? 5.31 : variant === 9 ? 4.19 : variant === 10 ? 3.64 : variant === 11 ? 5.18 : 3), extent.y / 7, z / (variant === 8 ? 5.4 : 3));
	};
}
//#endregion
export { sparks as a, ground as i, fuel as n, field as r, hearth as t };
