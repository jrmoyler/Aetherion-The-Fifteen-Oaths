/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { D as polar, k as rot, r as fxMaterial } from "./material.js";
import { r as lcg } from "./rng.js";
import { i as instancedPlane } from "./instanced.js";
import "./geometry.js";
import { r as voxelNoise } from "./spatial.js";
import { i as uniform, n as mountProfile, r as profileSamples, t as glslFloat } from "./profileBatch.js";
import * as T from "three";
//#region src/effects/collections/plumeBatch.js
const shared = `
    uniform vec3 chroma,diffuse,pale;
    uniform vec2 gust;
    uniform float time,phase,sizeFactor,speedFactor,turb,mode,style,heat,magma,ramp,pivot,substance;
    varying vec4 flow,props;
    varying vec2 uv0;
    const float tau=6.28318530718;
    ${polar}
    ${rot}
    float pulse(float u){return (.79+.13*cos(u*9.4)+.04*sin(u*22.3)+.09*sin(u*4.74));}
    vec3 temp(float z){
      vec3 deep=mix(vec3(.33,.018,.002),chroma,magma);
      vec3 mid=mix(vec3(1.,.153,.019),diffuse,magma);
      vec3 tip=mix(vec3(1.,.68,.22),pale,magma);
      vec3 e=mix(deep,mid,smoothstep(.04,.66,z));
      return mix(e,tip,smoothstep(.58,1.07,z))*(.44+3.46*z*z);
    }
  `;
const noise = `
    uniform sampler2D noiseMap;
    float sampleField(vec3 p){
      vec3 i=floor(p),u=fract(p);
      u=u*u*(3.-2.*u);
      vec2 n=texture2D(noiseMap,(i.xy+u.xy+i.z*vec2(37.,17.)+.5)/256.).rg;
      return mix(n.x,n.y,u.z);
    }
    const mat3 twist=mat3(.00,.8,.60,-.8,.36,-.48,-.60,-.48,.64);
    float field(vec3 p){
      float a=sampleField(p)*.49;
      p=twist*p*2.07+41.1;
      a+=sampleField(p)*.262;
      p=twist*p*2.03+12.21;
      a+=sampleField(p)*.14;
      p=twist*p*2.08+7.82;
      a+=sampleField(p)*.072;
      p=twist*p*2.04+16.8;
      return a+sampleField(p)*.036;
    }
  `;
function createPlumeBatch({ group, uniforms, detail, random }) {
	return function draw(name, count, order, vertex, fragment, { segments = 1, add = false, volume = true, solid = false } = {}) {
		const widthSegments = solid ? Math.max(14, Math.round(detail * 36)) : 1;
		const num = Math.max(1, Math.round(count));
		mountProfile(group, instancedPlane({
			segX: widthSegments,
			segY: segments,
			count: num,
			attributes: profileSamples(num, random, .5)
		}), fxMaterial({
			uniforms,
			transparent: !solid,
			depthWrite: solid,
			side: T.DoubleSide,
			forceSinglePass: true,
			blending: add ? T.AdditiveBlending : T.NormalBlending,
			chunks: ["sat"],
			vertex: shared + `
        attribute vec4 jitter,samples;
        void main(){
          float t=time,age=phase,a=jitter.x,b=jitter.y,c=jitter.z,d=jitter.w;
          float e=samples.x,f=samples.y,i=samples.z,j=samples.w;
          float angle=tau*fract(j*.381966+f*.08+pivot);
          float source=mode==3.&&substance!=22.?mix(-1.,1.,step(.5,mod(j,2.))):0.;
          float src=source*(substance==4.?.36:.78);
          float rate=speedFactor;
          float swirl=(mode==1.?2.62:mode==7.?1.73:1.)*turb;
          float op=mode==0.?.72:mode==4.?1.32:1.;
          float spread=sizeFactor;
          vec2 wind=gust*(mode==5.?2.15:mode==7.?1.52:1.);
          float rad=.5;
          vec3 pos=vec3(0.);
          vec2 bill=vec2(0.);
          float zoom=length(modelViewMatrix[0].xyz);
          props=jitter;uv0=position.xy;flow=vec4(0.);
          ${vertex}
          vec4 mv=modelViewMatrix*vec4(pos,1.);
          mv.xy+=bill*zoom;
          gl_Position=projectionMatrix*mv;
        }`,
			fragment: shared + (volume ? noise : "") + `
        void main(){
          vec2 q=uv0;
          float t=time,s=flow.z,u=flow.y;
          float alpha=0.;
          vec3 col=vec3(0.);
          ${fragment}
          alpha=sat(alpha*flow.x*ramp);
          if(alpha<.001)discard;
          if(style>.35){
            float steps=style>.92?4.:9.;
            col=mix(col,floor(col*steps+.45)/steps,style*.84);
            alpha=mix(alpha,floor(alpha*steps+.5)/steps,style*smoothstep(.08,.27,alpha));
          }
          gl_FragColor=vec4(max(vec3(.0),col),alpha);
        }`
		}), "Transport · " + name, order);
	};
}
//#endregion
//#region src/effects/collections/plumePaths.js
const foundryHeight = 1.08;
const locomotiveHeight = .73;
const plumePaths = [
	{
		count: 34,
		opacity: .92,
		cap: foundryHeight,
		vent: .241,
		path: `pos.y=${glslFloat(foundryHeight)}-.037+4.94*u;
      pos.xz=polar(angle)*(.03+.2*u)*e;
      pos.xz+=wind*(.11*u+.92*u*u);
      rad=(.33+u*1.32)*(.88+.23*f);
      fade=(1.-smoothstep(.56,1.,u));`
	},
	{
		count: 24,
		opacity: .66,
		path: `pos.y=.39+4.15*u;
      pos.xz=polar(angle)*(.16+.27*u)*b+wind*u*u*.62;
      rad=.39+.87*u;
      fade*=.89;`
	},
	{
		count: 24,
		opacity: .72,
		path: `float beat=.68+.32*cos((t-u*3.)*5.61);
      pos.y=.25+u*(3.52+.22*beat);
      pos.xz=polar(angle)*(.12+c*.64)*(.55+u)+wind*u*u*.71;
      rad=(.36+1.02*u)*(.61+.54*beat);
      fade*=.87*beat;`
	},
	{
		count: 38,
		opacity: .95,
		cap: locomotiveHeight,
		vent: .327,
		path: `float box=floor(i*7.);
      u=fract(box/7.+t*.256*rate)+.018*(d-.5);
      fade*=smoothstep(.0,.036,u)*(1.-smoothstep(.54,.97,u));
      pos.y=${glslFloat(locomotiveHeight)}+3.46*u+.21*e;
      pos.xz=polar(angle)*u*.42+wind*.21*u;
      pos.x-=u*3.47;
      rad=.32+.91*u;
      spin+=u*2.42;`
	},
	{
		count: 47,
		opacity: .77,
		path: `pos.y=.058+u*4.86;
      pos.xz=polar(2.12*t-11.2*u)*u*.34*swirl+wind*u*u*.51;
      pos.xz+=.033*polar(angle);
      rad=.087+.61*u*u;
      stretch=vec2(.73,1.52);
      fade*=.71;`
	},
	{
		count: 30,
		opacity: 1.1,
		path: `float pocket=floor(e*4.);
      pos.y=.16+4.36*u;
      pos.xz=vec2(pocket-1.44,.32*cos(pocket*7.))+wind*(.85*u*u+.14*u);
      pos.xz+=polar(angle)*.35*c;
      rad=.55+1.31*u;`
	},
	{
		count: 31,
		opacity: 1.03,
		path: `pos.y=.42+5.25*u;
      pos.xz=vec2(4.28*(e-.5),cos(e*6.41)*.37)+wind*(.21*u+.53*u*u);
      rad=.68+1.47*u;
      spin+=u*1.6;`
	},
	{
		count: 34,
		opacity: 1.16,
		path: `float head=smoothstep(.48,.84,u);
      pos.y=.28+4.76*(1.-pow(1.-u,1.57));
      pos.xz=polar(angle)*(.13+.44*u+1.66*head)*(.31+d);
      pos.xz+=wind*(.22*u+.38*u*u);
      rad=.69+u*.88+head*.74;
      stretch=vec2(1.+.39*head,1.-.24*head);
      fade*=1.24;`
	},
	{
		count: 23,
		opacity: .71,
		path: `pos.y=.27+4.56*u;
      pos.xz=polar(angle)*(.24+.87*u)+wind*.64*u*u;
      rad=.54+u*1.23;
      fade*=.87;`
	},
	{
		count: 18,
		opacity: .64,
		path: `pos.y=.065+2.68*u;
      pos.xz=polar(angle)*(.31+1.62*e)+wind*u*u*.63;
      rad=.34+.72*u;
      fade*=.67;`
	},
	{
		count: 14,
		opacity: .34,
		path: `pos=vec3(8.*(e-.5),.37+3.93*c,(d-.5)*5.31);
      pos.xz+=wind*(u-.5)*1.3;
      stretch=vec2(1.61,.91);
      rad=1.28+u*.88;
      fade*=.39;`
	},
	{
		count: 24,
		opacity: .65,
		path: `pos.y=.14+1.82*u*u;
      pos.xz=vec2(.47*cos(angle),1.2*(c-.5))+wind*(.66*u+.81*u*u);
      rad=.4+.89*u;
      stretch=vec2(1.43,.67);`
	},
	{
		count: 17,
		opacity: .56,
		path: `pos=vec3(7.7*(d-.5),.22+.42*b+u*.21,6.12*(c-.5));
      pos.xz+=wind*(u-.5)*1.78;
      rad=1.47+u*1.11;
      stretch=vec2(1.68,.47);
      fade*=.56;`
	},
	{
		count: 14,
		opacity: .63,
		path: `pos=vec3(7.1*(c-.5),.24+2.48*d,5.63*(f-.5));
      pos.xz+=wind*(u-.5)*2.12;
      rad=1.77+u*1.28;
      stretch=vec2(1.44,.92);
      fade*=.57;`
	},
	{
		count: 18,
		opacity: .74,
		path: `pos=vec3((e-.5)*5.91,.12+pow(c,2.)*3.64,(d-.5)*5.94);
      pos.xz+=wind*(u-.5)*1.74;
      pos.x+=4.*(u-.5);
      rad=.79+u*1.45;
      stretch=vec2(1.91,.66);
      spin*=.35;`
	},
	{
		count: 39,
		opacity: .72,
		path: `float helix=angle+u*7.94+t*3.21*rate;
      pos.y=4.79*u;
      pos.xz=polar(helix)*(.24+.79*u+.44*exp(-u*17.));
      pos.xz+=wind*.31*u*u;
      rad=.49+.47*u;
      spin+=u*6.;`
	},
	{
		count: 19,
		opacity: .58,
		path: `pos=vec3((b-.5)*7.55,.14+pow(d,3.)*2.96,5.91*(f-.5));
      pos.xz+=wind*(u-.5)*1.81;
      pos.x+=(u-.5)*4.81;
      rad=.58+1.17*u;
      stretch=vec2(2.2,.53);
      fade*=.69;`
	},
	{
		count: 27,
		opacity: .87,
		path: `pos.xz=vec2((d-.5)*4.13,(e-.5)*.81)+polar(angle)*reach*(1.+c);
      pos.y=2.61*(1.-step(.4,e))*max(0.,1.-u*3.86)+.13+reach*.67+u*f;
      rad=.28+reach*(.91+.76*b);
      stretch=vec2(1.21,.91);`
	},
	{
		count: 29,
		opacity: 1.24,
		path: `float head=smoothstep(.11,.51,u);
      pos.y=.23+4.74*reach+.61*u;
      if(e<.46){pos.y*=.036+2.01*e;head*=e*1.36;}
      pos.xz=polar(angle)*reach*(.23+head*(.49+1.68*b));
      pos.xz+=wind*u*u*.47;
      rad=.49+1.28*reach+.66*head;
      stretch=vec2(1.+.48*head,1.);
      fade*=1.34;`
	},
	{
		count: 25,
		opacity: .79,
		path: `pos.xz=polar(angle)*reach*(2.76+1.14*b);
      pos.y=.06+u*(.74+.78*c);
      rad=.24+.97*reach;
      stretch=vec2(1.13,.69);`
	},
	{
		count: 24,
		opacity: 1.04,
		path: `pos.xz=vec2((b-.5)*4.82,-2.62+u*6.97)+polar(angle)*reach*.84;
      pos.y=.18+e*1.58*(1.-u);
      rad=.62+reach*1.27;
      stretch=vec2(1.29,.89);
      spin+=u*3.91;`
	},
	{
		count: 21,
		opacity: .87,
		path: `pos.xz=polar(angle)*reach*(.53+d*2.91);
      pos.y=.42+reach*(.48+2.71*c)+u*.8;
      rad=.32+reach*1.21;`
	},
	{
		count: 19,
		opacity: .94,
		path: `pos.xz=polar(angle)*reach*(.46+.76*d);
      pos.x-=.76*reach;
      pos.y=.048+u*(.21+.53*c);
      rad=.108+.61*reach;
      stretch=vec2(1.22,.69);`
	},
	{
		count: 27,
		opacity: .86,
		path: `pos.xz=polar(angle)*reach*(.15+1.01*e);
      pos.y=.17+reach*4.58*c+u*1.09;
      rad=.23+reach*.94;
      stretch=vec2(.89,1.33);`
	},
	{
		count: 23,
		opacity: .81,
		path: `pos.xz=vec2(-2.61+5.2*u,(e-.5)*2.43);
      pos.y=.27+2.57*(1.-u)*(1.-u)+.56*d;
      rad=.51+.81*reach;
      spin+=u*3.31;`
	}
];
//#endregion
//#region src/effects/collections/plumeSources.js
function plumeVent(draw, { cap, vent, pair, detail }) {
	if (cap <= 0) return;
	const steps = Math.max(24, Math.round(detail * 64));
	draw("wylot", pair ? 2 : 1, 1, `
    float theta=uv.y*tau;
    float h=uv.x;
    float sq=min(h/.75,1.);
    float lip=smoothstep(.78,.89,sq)+.46*(1.-smoothstep(.0,.053,abs(sq-.19)));
    float roll=sat((h-.75)*7.);
    float inside=smoothstep(.82,.92,h);
    float taper=1.-sq*.17+.21*lip-.195*roll;
    float radius=${glslFloat(vent)}*taper;
    float height=sq*${glslFloat(cap)}+.033*sin(roll*3.141593)-max(0.,h-.895)*2.8;
    pos=vec3(src+radius*cos(theta),height,radius*sin(theta));
    flow=vec4(1.,sq,theta,lip);
    props.x=inside;
    props.y=roll;
  `, `
    float grit=field(vec3(cos(s)*7.,u*2.7,sin(s)*7.));
    vec3 side=vec3(cos(s),.08,sin(s));
    float l=sat(dot(side,normalize(vec3(-.6,.4,.7))));
    float rivet=exp(-abs(fract(s*1.91)-.5)*15.-abs(u-.79)*48.);
    float rail=1.-smoothstep(.02,.037,abs(u-.802));
    float trim=smoothstep(.13,.41,flow.w);
    float stain=smoothstep(.91,1.,u)+.62*smoothstep(.62,1.,grit);
    vec3 steel=mix(vec3(.032,.039,.046),vec3(.225,.135,.062),grit*.6);
    col=steel*(.32+l*.76+.74*trim)*(1.-.52*stain);
    col+=vec3(.075,.085,.09)*pow(l,9.)*trim;
    col*=1.-.56*rail;col+=vec3(.26,.205,.152)*rivet;
    col+=vec3(.24,.18,.12)*sin(3.141593*props.y)*(.24+.76*l);
    col*=1.-.87*props.x;
    float opening=smoothstep(.81,1.,u)*props.x;
    col+=vec3(.69,.17,.036)*opening*pulse(t)*(.33+.38*grit);
    col+=vec3(.18,.19,.21)*pow(l,19.)*(.13+.47*trim);
    alpha=1.;
  `, {
		segments: steps,
		solid: true
	});
}
function plumeGround(draw, { hot, is, loop, pair }) {
	if (!hot && !is(4, 11, 15, 19, 21, 22, 23)) return;
	const extent = is(4) ? .16 : is(22) ? .52 : is(5, 6, 9, 19, 18) ? 2.63 : 1.55;
	draw("ground", pair ? 2 : 1, 2, `
    float progress=${loop ? "1." : "1.-exp(-phase*18.)"};
    pos=vec3(src,.024,.0)+vec3(position.x,0.,position.y)*${glslFloat(extent)}*spread*progress;
    flow=vec4(1.,progress,pivot,0.);
  `, `
    if(dot(q,q)>1.)discard;
    vec3 p=vec3(q*6.92,s);
    float f=field(p);
    float r=length(q)+.45*(f-.53);
    float m=sampleField(p*1.65+f*.42);
    float cut=pow(sat(1.-abs(m*2.-1.)),15.);
    float coal=pow(f,2.1)*(.72+cut*1.64);
    float activity=.45+.46*sampleField(p*.91+t*.73);
    float scorch=heat*(.15+.93*magma+.45*step(1.5,substance));
    float emberFlux=sat(1.-r*.82)*activity*coal*scorch;
    col=vec3(.024,.018,.014)*f+temp(emberFlux)*emberFlux;
    ${is(9) ? "col+=temp(.57+.43*cut)*cut*activity;" : ""}
    alpha=(1.-smoothstep(.19,.89,r))*(.49+.44*heat);
    ${is(4) ? "alpha=.8*(1.-smoothstep(.35,.91,r));col=temp(.65+.2*m);" : ""}
  `);
}
function plumeJets(draw, { hot, is, loop, density, stepCount, detail }) {
	if (!hot && !is(4, 11, 23)) return;
	const flameHeight = is(1) ? 1.55 : is(2) ? .87 : is(6) ? 2.84 : is(5) ? .93 : is(7, 18) ? .68 : 1.04;
	const scatter = is(1, 2) ? .72 : is(5, 6, 9) ? 1.94 : .43;
	draw("strugi", Math.max(3, Math.round((is(4) ? 3 : 9) * Math.sqrt(density) * stepCount)), 7, `
    float u=uv.y;
    float seq=t*rate;
    float stir=angle+u*7.7-seq*5.7;
    float reach=1.;
    ${loop ? "" : "reach=(1.-exp(-phase*25.))*(1.-smoothstep(.41,.96,phase));"}
    float extent=${glslFloat(is(4) ? 3.94 : is(11, 23) ? 3.67 : flameHeight)}*(1.-.45*i)*reach;
    pos.xz=polar(angle)*b*${glslFloat(is(4) ? .01 : scatter)}*(1.-u*.34);
    pos.y=.032+extent*u;
    pos.x+=src;
    if(mode==2.)pos.y*=.77+.22*cos(t*5.);
    if(mode==6.)pos.y*=1.22;
    pos.xz+=wind*(.02+.061*extent)*u*u;
    pos.xz+=polar(stir)*.16*u*swirl+polar(stir*.66)*.21*u*turb;
    rad=(.71+.28*e)*${glslFloat(is(4) ? .062 : is(6) ? .88 : .52)}*spread;
    if(style>.34)pos.xz+=polar(seq*2.-u*5.13)*u*.38;
    vec3 axis=mat3(modelViewMatrix)*vec3(wind.x*.088*u,1.,wind.y*.088*u);
    vec2 side=vec2(axis.y,-axis.x)/max(.21*zoom,length(axis.xy));
    bill=side*rad*position.x*(.59+.53*u);
    flow=vec4(reach,u,59.*a,seq);
  `, `
    vec3 p=vec3(q.x*1.67,u*4.68-flow.w*3.86,s+flow.w*.97);
    float n=field(p+vec3(sampleField(p*.84),sampleField(p+4.23),sampleField(p+12.6)));
    float x=abs(q.x+.34*(n-.5));
    float shape=.73-.62*u-x+(n-.5)*.81;
    if(style>.36)shape=.72-.71*u-abs(q.x+.23*sin(6.6*u-t*5.+s))+.11*(n-.5);
    float energy=.97-.61*u-.31*x+.48*(n-.49);
    col=heat>.5?temp(energy):mix(diffuse,pale,n*.72);
    alpha=smoothstep(-.19,.28,shape)*(.49+.38*n);
    if(style>.9)alpha=step(.02,shape);
    alpha*=smoothstep(.0,.091,u)*(1.-smoothstep(.68,1.,u))*(1.-smoothstep(.72,.99,abs(q.x)));
    ${is(4, 11, 23) ? "alpha*=.49;" : ""}
  `, { segments: Math.max(14, Math.round(42 * detail)) });
}
function grainPath(is, cap) {
	const fall = is(10, 16, 24), glide = is(14), spit = is(2, 8, 9, 18, 19, 21, 22, 23);
	return fall ? `
          pos.xz+=vec2((b-.5)*8.72,(c-.5)*5.82);
          pos.xz+=wind*(age0-.5)*1.71;
          pos.y+=5.82*(1.-age0);
          pos.xz+=polar(a0+ft*2.35)*.27*turb;
          ${is(24) ? "pos.x=-2.71+age0*5.3;pos.y*=.56;" : ""}
        ` : glide ? `
          pos.xz+=vec2((age0-.5)*12.,(d-.5)*6.31)+wind*(age0-.5)*.73;
          pos.y+=3.56*c*c*sin(age0*3.14)+.08*cos(4.96*ft+d);
        ` : spit ? `
          float rise=4.*age0*(1.-age0);
          pos.xz+=polar(a0)*${glslFloat(is(9) ? .71 : is(22) ? .81 : 2.63)}*spread*d*age0;
          pos.y+=p*rise;
          pos.xz+=wind*age0*age0*.21;
          ${is(9) ? "pos.xz+=polar(b*tau)*1.54*c;" : ""}
          ${is(19) ? "pos.xz+=polar(a0)*2.63*age0;pos.y*=.55;" : ""}
        ` : `
          pos.xz+=polar(a0+ft*1.43)*d*(.44+age0*.97);
          pos.y+=${glslFloat(cap)}+4.84*age0;
          pos.xz+=wind*age0*age0*.74;
          ${is(3) ? "pos.x-=3.46*age0;" : ""}
          ${is(15) ? "pos.xz+=polar(ft*3.21+angle+age0*7.91)*(.27+.89*age0);" : ""}
        `;
}
function plumeGrains(draw, { atmospheric, hot, lava, is, loop, stepCount, density, cap }) {
	if (is(4, 12, 13)) return;
	draw("ziarna", Math.round((atmospheric ? 1124 : hot ? 423 : is(22) ? 203 : 287) * stepCount * density), 9, `
    float rate0=(.29+.48*e)*rate;
    float u=${loop ? "fract(a+t*rate0)" : "sat((age-.106*d-(mode==2.&&b>.5?.34:0.))*(1.71+e*.72))"};
    float alpha=smoothstep(.0,.038,u)*(1.-smoothstep(.63,1.,u));
    float p=${glslFloat(is(8, 18) ? 4.69 : is(9) ? 1.37 : is(22) ? .54 : is(2) ? 2.4 : 3.26)};
    p*=spread*(.32+.69*f);
    float depth=.0;
    vec3 prev=vec3(0.);
    for(int pass=0;pass<2;pass++){
      float lag=pass==0?.019:.0;
      float age0=max(.0,u-lag*rate0);
      float ft=t-lag;
      float a0=angle+age0*(mode==1.?4.1:.28);
      pos=vec3(src,.044,.0);
      ${grainPath(is, cap)}
      if(mode==6.)pos.y*=1.17;
      if(pass==0)prev=pos;
    }
    vec2 delta=(mat3(modelViewMatrix)*(pos-prev)).xy/zoom;
    float dist=length(delta);
    vec2 along=dist>.0001?delta/dist:vec2(0.,1.);
    float width=(.007+.019*pow(f,4.))*(1.+.82*style);
    width*=1.+magma*(.63+1.38*pow(c,2.4));
    ${is(17, 19, 20, 24) ? "width*=1.98;" : ""}
    float streak=.48*dist*(.28+.72*e)*(1.+magma*(2.63+3.1*pow(d,3.)));
    if(style>.39)streak*=style>.92?.54:2.21;
    pos=mix(pos,prev,.5);
    bill=along*(width*1.76+streak)*position.x+vec2(-along.y,along.x)*width*position.y;
    flow=vec4(alpha,u,a,streak/width);
  `, `
    float len=flow.w;
    float d=length(vec2(max(.0,abs(q.x)*(1.76+len)-len),q.y));
    alpha=1.-smoothstep(.13,.96,d);
    col=mix(chroma,diffuse,.38+.77*s);
    ${hot || is(21) ? `
      float energy=.52+.47*s+.18*q.x-.29*u;
      col=temp(energy);
      alpha*=.72+.35*s;
      ${lava ? `
        float pellet=abs(q.x-.57)+abs(q.y)*.87;
        float iron=smoothstep(.03,.93,d+.21*pellet);
        col=mix(col*1.13,col*.42,iron);
        alpha*=.67+.33*smoothstep(-.83,.11,q.x);
      ` : ""}
    ` : ""}
    if(style>.92)alpha=step(d,.68);
    ${is(7, 10, 16, 17, 20, 24) ? "alpha*=.79+.21*sin(s*37.+t*7.6);" : ""}
  `, {
		volume: false,
		add: hot && !lava
	});
}
//#endregion
//#region src/effects/collections/plumeVolume.js
function motion({ loop, atmospheric, is, family, path }) {
	return `
    ${loop ? `
    float u=fract(i+t*rate*${glslFloat(family === 4 ? .168 : atmospheric ? .13 : is(2, 8, 15) ? .286 : .211)});
    float fade=smoothstep(.0,.049,u)*(1.-smoothstep(.56,1.,u));
    if(mode==2.)fade*=.42+.71*smoothstep(-.28,.34,cos(u*28.-t*6.));
    float reach=u;
  ` : `
    float start=(.012+.103*a)+(mode==2.&&b>.53?.33:0.);
    float u=sat((age-start)/(1.-start));
    float fade=smoothstep(.0,.049,u)*(1.-smoothstep(.41,1.,u));
    float reach=1.-exp(-u*7.*rate);
  `}
    vec2 stretch=vec2(1.);
    float spin=(d-.51)*2.9*u*swirl;
    ${path}
    ${loop ? "" : "pos.xz+=wind*u*u*.55;"}
    pos.x+=src;
    float eddy=.18+sizeFactor*.088;
    pos.xz+=polar(angle+u*8.-time*.33)*eddy*u*swirl;
    if(mode==1.)pos.xz+=polar(t*1.9-10.*u)*u*.91*swirl;
    if(mode==3.)pos.y+=.21*source*u;
    if(mode==4.){pos.y*=.71;stretch.x*=1.36;stretch.y*=.87;}
    if(mode==6.)pos.y*=1.17;
    if(mode==7.)pos.xz+=polar(t*3.1+u*11.)*swirl*u*.44;
    if(style>.34&&style<.9){
      stretch*=vec2(.81,1.41);
      spin+=.46*sin(u*6.-t);
      pos.xz+=polar(7.64*u-t*2.)*u*.42;
    }
    if(style>.92){spin=0.;stretch=mix(stretch,vec2(1.),.53);}
    rad*=spread*(.88+.23*f);
    pos.y=max(.023,pos.y);
    bill=position.xy*stretch*rad;
    flow=vec4(fade*op,u,c*31.+f*17.,spin);
    props=vec4(a,pos.y,rad*stretch.y,b);
  `;
}
function extinction({ detail, eco }) {
	return `
    float d=dot(q,q);
    if(flow.x<.002||d>1.)discard;
    vec2 z=rot(flow.w)*q;
    float y=props.y+q.y*props.z;
    vec3 p=vec3(z*2.17,s+t*.36);p.y-=t*.51;
    vec3 curl=vec3(sampleField(p*.76),sampleField(p*.89+17.),sampleField(p*.77+9.))-.5;
    p+=curl*(.79+.72*turb);
    float n=field(p*1.38);
    float l=length(z+.31*curl.xy);
    float f=.62-l+(n-.48)*.87+curl.z*.19;
    ${detail > .6 ? `
    float fray=sampleField(p*8.46+curl*2.7+t*.18);
    f+=(fray-.5)*.136;
    ` : "float fray=n;"}
    float extinction=smoothstep(-.19,.47,f)*(1.-smoothstep(.71,.99,sqrt(d)));
    vec3 normal=normalize(vec3(q+curl.xy*.58,sqrt(max(.0,1.-d))));
    ${detail > .75 && !eco ? `
    // Use the light-facing optical thickness across three neighbouring
    // slabs. The shell catches light at the top and shades its own lee side.
    vec3 light=vec3(-.57,.79,.19);
    vec3 litPoint=p*1.38+curl*.28;
    float first=sampleField(litPoint+light*.43);
    float second=sampleField(litPoint+light*1.17);
    float deepShadow=(first*.64+second*.36)-n;
    float shadow=exp(-max(.0,deepShadow+.17)*2.87);
    float gradientLight=clamp(2.1*(n-first)+.93*(first-second),-.62,.52);
    normal=normalize(normal+light*gradientLight);
    extinction*=.76+.24*shadow+.16*fray;
    ` : "float shadow=.71;"}`;
}
function lighting({ is, opacity, cap }) {
	return `
    vec2 gradient=clamp(vec2(dFdx(n),dFdy(n))*min(29.,.28/max(.002,fwidth(q.x))),-.64,.64);
    float sun=sat(.49+dot(normal,vec3(-.52,.62,-.126))+dot(gradient,vec2(.21,-.37))-.21*extinction);
    float rim=1.-abs(normal.z);
    if(style>.34&&style<.9){
      float stroke=.62-length(z+vec2(.29*sin(z.y*4.+s),.0))+.38*(n-.5);
      extinction=smoothstep(-.046,.14,stroke)*(.66+.33*n);
      sun=mix(sun,smoothstep(.28,.65,sun),.72);
    }
    if(style>.92){
      float detail=.062*sin(atan(q.y,q.x)*5.+s);
      l=length(z)+detail*.54;
      float edgeWidth=max(.006,.68*fwidth(l));
      extinction=1.-smoothstep(.685-edgeWidth,.685+edgeWidth,l);
      sun=.19+.56*step(.23,-q.x+q.y+.12*n)+.18*step(.25,q.y);
      rim=step(.61,l);
    }
    vec3 ash=mix(chroma,diffuse,.28+.36*n);
    vec3 base=mix(ash,vec3(.035,.025,.021),heat*(.48+.38*magma));
    col=base*(.21+.72*sun+.42*shadow)+pale*.127*(rim*.72+sun*sun+.13);
    if(style<.34){
      vec3 sky=mix(vec3(.39,.54,.73),pale,.59);
      col+=sky*(.03+.086*sun)*(.17+.86*shadow);
      float penumbra=(1.-sun)*extinction;
      col*=1.-.27*penumbra;
      col+=pale*sun*sun*(.14+.15*rim)*shadow;
    }
    // Forward scattering is strongest through the thinner sunlit fringe.
    float fringe=smoothstep(.09,.47,extinction)*(1.-smoothstep(.57,.98,extinction));
    col+=pale*fringe*sun*sun*(.048+.12*fray);
    col*=.93+.13*fray;
    col+=mix(diffuse,vec3(.96,.24,.046),heat)*heat*(.11+.42*sun)*exp(-max(.0,y)*.84)*pulse(t);
    ${is(18) ? "col+=temp(.52+n*.34)*exp(-u*9.68)*(.56+.58*sun);" : ""}
    ${is(3, 12, 16, 20, 23) ? "col+=diffuse*(.15+.34*sun);" : ""}
    if(style>.92)col=mix(col,chroma*.37,rim);
    if(style>.05&&style<.34)col=mix(col,vec3(dot(col,vec3(.26,.64,.10))),.34);
    alpha=extinction*(.71+.53*n)*${glslFloat(opacity)}*smoothstep(-.05,.092,y);
    if(style>.92)alpha=extinction*.83*smoothstep(-.05,.079,y);
    ${cap > 0 ? `
      float throat=smoothstep(.0,.57,u);
      float vent=smoothstep(${glslFloat(cap - .061)},${glslFloat(cap + .087)},y);
      col+=vec3(.44,.108,.023)*(.16+.48*fray)*(1.-throat)*vent*pulse(t);
      alpha*=vent;
    ` : ""}
  `;
}
function plumeVolume(draw, context) {
	const { count, density, stepCount, pair, profile } = context;
	draw("plumes", Math.round(count * Math.sqrt(density) * stepCount * (pair ? 1.38 : 1) * (profile === 7 ? 1.18 : 1)), 5, motion(context), extinction(context) + lighting(context));
}
//#endregion
//#region src/effects/collections/plumes.js
function plumes(group, r) {
	const index = Number.isInteger(r.variant) ? r.variant : r.id - 1301;
	const family = Math.floor(index / 8), profile = index % 8, is = (...types) => types.includes(family);
	const loop = r.loop ?? family < 17, duration = Math.max(.2, r.duration || 4);
	const cinematic = r.style === "cinematic", eco = r.quality === "eco";
	const hot = is(1, 2, 5, 6, 7, 8, 9, 18), lava = is(8, 9, 18);
	const atmospheric = is(10, 12, 13, 14, 16);
	const size = family === 22 ? [
		.9,
		.65,
		.82,
		.79,
		1.23,
		.86,
		.92,
		1.08
	][profile] : [
		.67,
		.88,
		1,
		.86,
		1.15,
		1,
		1.16,
		1.21
	][profile];
	const speed = family === 22 ? [
		1,
		1.39,
		.76,
		.71,
		.85,
		1.21,
		1.07,
		.88
	][profile] : [
		.73,
		.95,
		1.1,
		.94,
		.62,
		1.26,
		1.42,
		1.37
	][profile];
	const pair = profile === 3 && !is(22);
	const { cap = 0, vent = 0, count, opacity, path } = plumePaths[family] ?? {};
	const stepCount = eco ? .68 : 1;
	const detail = [
		1,
		.8,
		.58,
		.41
	][r.lod] ?? 1;
	const density = Math.min(2.4, Math.max(.15, r.density ?? 1));
	const random = lcg((r.seed ?? r.id) ^ Math.imul(index + 99, 90256807));
	const tex = voxelNoise(random);
	const [chroma, diffuse, pale] = r.colors.map((c) => uniform(new T.Color(c)));
	const uniforms = {
		chroma,
		diffuse,
		pale,
		noiseMap: uniform(tex),
		time: uniform(0),
		phase: uniform(0),
		gust: uniform(new T.Vector2()),
		sizeFactor: uniform(size),
		speedFactor: uniform(speed),
		turb: uniform(r.turbulence ?? 1),
		mode: uniform(profile),
		style: uniform(cinematic ? 0 : r.style === "natural" ? .24 : r.style === "toon" ? 1 : .58),
		heat: uniform(hot ? 1 : 0),
		magma: uniform(lava ? 1 : 0),
		ramp: uniform(0),
		pivot: uniform(random() * 5.82),
		substance: uniform(family)
	};
	const draw = createPlumeBatch({
		group,
		uniforms,
		detail,
		random
	});
	const context = {
		family,
		profile,
		is,
		loop,
		hot,
		lava,
		atmospheric,
		eco,
		stepCount,
		density,
		detail,
		pair,
		cap,
		vent,
		count,
		opacity,
		path
	};
	plumeVent(draw, context);
	plumeGround(draw, context);
	plumeVolume(draw, context);
	plumeJets(draw, context);
	plumeGrains(draw, context);
	return (time, wx = 0, wz = 0) => {
		const u = Math.min(1, Math.max(0, time / duration));
		const envelope = Math.min(1, u * 34, (1 - u) * 7.5);
		const fade = loop ? 1 : envelope * envelope * (3 - 2 * envelope);
		uniforms.ramp.value = fade;
		uniforms.time.value = time;
		uniforms.phase.value = u;
		uniforms.gust.value.set(wx, wz);
		group.visible = fade > 0;
	};
}
//#endregion
export { plumes };
