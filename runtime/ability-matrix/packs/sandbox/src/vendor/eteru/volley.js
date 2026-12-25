/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { C as hash11_volley, D as polar, b as frostHash21, f as frostCloud, m as grain, p as frostNoise, r as fxMaterial } from "./material.js";
import { i as fieldTypes, l as volleyBody } from "./catalog.js";
import { a as shotPlan, t as flightCurve } from "./plan.js";
import { a as localLoss, c as surfacePoint, i as hasTarget, l as surfaceRadius, n as clamp, r as guided, t as blades, u as wallCenter } from "./ballistics.js";
import { i as instancedPlane, n as instancedFromOwned } from "./instanced.js";
import "./geometry.js";
import * as T from "three";
//#region src/effects/ballistics/compression.js
function impulseChart(s, flight) {
	const guard = hasTarget(s), paths = guard ? shotPlan(s) : null;
	return flight.map((p) => {
		const rest = guard ? clamp(1 - localLoss(paths, s, p.hit, p.uv[0], p.uv[1]), 0, 1) : 1;
		let pressure = 0;
		for (const o of flight) {
			if (o.passes || o === p || Math.abs(o.hit - p.hit) >= .288) continue;
			const u = (o.hit - p.hit) / .177;
			const x = o.uv[0] - p.uv[0], y = o.uv[1] - p.uv[1];
			pressure += Math.exp(-u * u - .44 * (x * x + y * y));
		}
		const breach = guard && !p.passes && rest <= 0;
		const force = (breach ? 1.52 : 1) / Math.sqrt(1 + .77 * pressure);
		return {
			gain: p.passes ? 0 : force,
			breach,
			rest
		};
	});
}
const launchHelix = (launch, gates) => `// A converging helix is released into the first third of the actual
      // flight curve. The launch glow dies behind the advancing arrow.
      float growth=smoothstep(.014,.22,dt);
      float open=smoothstep(.185,.34,dt);
      float flight=phase*(1.-u);
      vec3 dir=forward(flight);
      vec3 side=normalize(cross(dir,abs(dir.y)>.92?vec3(.0,.0,1.):vec3(.0,1.,.0)));
      vec3 vertical=cross(dir,side);
      float a=tau*(i/${launch}.+1.48*u+.5*growth)+seq;
      float radius=(.138+.866*u)*unit*(1.12-.66*growth+.32*open);
      vec3 radial=cos(a)*side+sin(a)*vertical;
      point=travel(flight)+radial*radius-dir*(.06+.71*u*(1.-open))*unit;
      derivative=radius*tau*1.48*(-sin(a)*side+cos(a)*vertical)-dir*(.71+6.*phase)+radial*.52;
      size=.099*unit*max(.001,sin(u*3.141593));
      vis=smoothstep(.01,.123,dt)*(1.-smoothstep(.184,.34,dt))*${gates ? ".5" : "1."};
      arcType=2.;`;
const shockFront = (fronts) => `// Broken, curling shock fronts expand along the surface. The return
      // front bends toward the caster, not back through the shield.
      float v=sat(age-${fronts > 1 ? "order0*.074" : ".0"});
      float bend=1.-exp(-v*4.6);
      float a=tau*u+angle+.57*bend;
      float fluting=sin(9.*a+v*5.)+.72*cos(14.*a-v*8.);
      float radius=(.075+bend*(2.08-.53*order0))*(1.+.037*fluting*chaos)*(.79+.32*unit+.19*crack);
      vec3 radial=tangent*cos(a)+binormal*sin(a);
      float height=.072+(.177+.13*fluting)*bend+order0*.68*bend;
      point=anchor+radial*radius+n*height;
      derivative=binormal*cos(a)-tangent*sin(a);
      size=max(.015,.081+.257*(1.-bend)+.052*fluting)*(.73+.34*crack);
      vis=(.61+.28*cos(a*7.+angle+5.*v))*smoothstep(.0,.113,v)*(1.-smoothstep(.162,.87,v))*stress;
      arcType=0.;`;
const rebound = (spin, water, electric) => `// Ballistic launch in the reflected half-space. Long, bright strokes
      // become thinner as they corkscrew away and settle under gravity.
      float lag=r3*.074;
      float lifespan=.49+.47*r2;
      float v=sat((age-lag)/lifespan);
      float f=max(0.,v-u*(.12+.32*r1)*(.58+.42*(1.-v)));
      float expansion=1.-exp(-f*2.83);
      float yaw=phi+expansion*${spin ? "2.1" : water ? ".56" : ".315"}*(r3-.28)*chaos;
      vec3 radial=tangent*cos(yaw)+binormal*sin(yaw);
      vec3 scatter=reflect(incoming,n);
      vec3 dir=radial*(.47+1.03*r3)+n*(.17+.73*r2)+scatter*(.31+.47*r0);
      float speed=(1.27+1.87*r1)*(.75+.33*unit+.34*crack);
      float gravity=${water ? "2.95" : spin ? ".23" : "1.42"};
      point=anchor+expansion*dir*speed;
      point.y+=f*(.36-f*gravity);
      point.xz+=wind*(.039*f*f);
      ${electric ? "point+=.088*radial*chaos*(hash(floor(u*14.+clock*11.)+seq+i)-.5);" : ""}
      derivative=dir*(2.83*(1.-expansion)*speed);
      derivative.y+=.36-f*2.*gravity;
      size=(.031+.138*r0*r0)*unit*(1.-.86*u)*(.99+.83*crack);
      float cut=smoothstep(.0,.055,f)*(1.-smoothstep(.26,1.,v));
      vis=cut*stress*(.73+.33*r1);
      arcType=1.;`;
function compression(part, s, options) {
	const { guard, gates } = options;
	const lod = s.quality === "eco" ? Math.max(2, s.lod | 0) : s.lod | 0;
	const film = s.style === "cinematic", native = s.style === "natural";
	const water = s.element === "Water" || s.element === "Ice";
	const electric = s.element === "Lightning";
	const spin = s.element === "Air" || s.element === "Arcane" || s.element === "Cosmos";
	const smoke = [
		"Fire",
		"Earth",
		"Metal"
	].includes(s.element);
	const count = Math.max(1, s.count || 1), scale = Math.min(1.7, Math.max(.15, s.density ?? 1));
	const num = Math.max(4, Math.round((film ? 13 : 9) * scale * Math.min(1, Math.sqrt(12 / count))));
	const color = "vec3(" + new T.Color([
		"#48d5ff",
		"#b599ff",
		"#ffbf56",
		"#78d8ef",
		"#c26dff"
	][[
		"honeycomb",
		"glass",
		"sigil",
		"frost",
		"lattice"
	].indexOf(s.target)] || s.colors[1]).toArray().map((v) => v.toFixed(5)).join(",") + ")";
	const pressure = `
    float stress=glyph.x,crack=glyph.y;
    vec3 anchor=travel(1.);
    vec3 incoming=forward(1.);
    vec3 n=${guard ? "normalize(vec3(-.6,.0,.8))" : "-incoming"};
    vec3 tangent=normalize(cross(n,abs(n.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.)));
    vec3 binormal=cross(n,tangent);
    float hitTime=clock-glyph.w;
    float age=hitTime/min(.96,norm*.301);
  `;
	const fronts = lod === 0 ? 2 : 1, launch = lod > 1 ? 1 : 3;
	const stride = lod > 1 ? 3 : num;
	const arcs = part(new T.PlaneGeometry(1, 1, [
		60,
		42,
		26,
		15
	][lod], 1), fronts + stride + launch, `
    ${pressure}
    bool charging=order0>=${fronts + stride}.;
    if(charging?(dt<.01||dt>.34):(age<=0.||age>=1.||stress<=.0)){
      vis=0.;gl_Position=vec4(2.,2.,2.,1.);return;
    }
    float u=uv.x,across=uv.y*2.-1.;
    float i=order0-${fronts}.;
    float r0=hash(21.*seq+.382*i),r1=hash(56.*seq+i*31.1+11.);
    float r2=hash(9.*seq+i*3.4+3.01),r3=hash(15.*seq+i*8.01+18.);
    float phi=(i+.78*r0)*tau/${stride}.;
    vec3 point,derivative;
    float size,arcType;
    if(i>=${stride}.){
      ${launchHelix(launch, gates)}
    }else if(i<0.){
      ${shockFront(fronts)}
    }else{
      ${rebound(spin, water, electric)}
    }
    vec4 projected=modelViewMatrix*vec4(point,1.);
    vec2 h=(modelViewMatrix*vec4(derivative,.0)).xy;
    vec2 perp=vec2(-h.y,h.x)/max(.0001,length(h));
    projected.xy+=perp*size*across*length(modelViewMatrix[0].xyz);
    vis*=smoothstep(.0,.23,point.y)*${native ? ".69" : "1."};
    vState=vec4(u,across,arcType,r3);
    gl_Position=projectionMatrix*projected;
  `, `
    float r=abs(vState.y),u=vState.x;
    float roll=exp(-r*r*5.),core=exp(-r*9.);
    if(vState.z<.5){
      vec2 uv0=polar(tau*u)*4.1-clock*.94;
      float flame=${lod < 2 ? "cloud(uv0+vState.y*.43)" : "grain(uv0)"};
      float contour=abs(vState.y+(flame-.51)*.68);
      float caustic=.92*exp(-contour*14.)+.26*exp(-contour*3.);
      alpha=caustic*(.21+1.18*flame)*(1.-smoothstep(.68,1.,r));
      col=mix(${color},c2,.24+.19*core)*1.61;
    }else{
      float taper=1.-smoothstep(.11,.98,u);
      float drop=exp(-pow(9.*u,2.)-r*r*4.);
      float jet=(.71*roll+.72*core)*taper;
      alpha=vState.z>1.5?(.18*roll+.65*core)*sin(3.141592*u):jet+.54*drop;
      col=mix(c1,c2,.32+.43*core)*(1.36+.56*vState.w+drop);
      ${guard ? "if(vState.z<1.5&&vState.w>.54)col=mix(col," + color + "*1.66,.73);" : ""}
    }
  `, {
		order: 7,
		additive: true
	});
	arcs.name = "Reflected pressure · spiral charge";
	if (lod < 2) secondaryPressure(part, {
		lod,
		smoke,
		color,
		pressure
	});
}
function secondaryPressure(part, { lod, smoke, color, pressure }) {
	const cast = part(new T.PlaneGeometry(1, 1), 2, `
    ${pressure}
    bool trail=order0<.5;
    if(!trail&&(age<=0.||age>=1.||stress<=.0)){vis=0.;gl_Position=vec4(2.,2.,2.,1.);return;}
    float t=sat(age);
    float surge=(1.-exp(-t*7.7));
    vec3 center=trail?travel(phase):anchor;
    float height=max(.1,center.y);
    float radius=trail?1.18+height*.18:1.04+surge*(1.64+.88*crack);
    float modulation=1./(1.+.15*height*height);
    vec2 stretch=vec2(.9,1.39);
    vec2 spot=position.xy*2.*stretch*radius;
    center.xz+=vec2(.8*spot.x-.6*spot.y,.6*spot.x+.8*spot.y);
    center.y=.085;
    vis=trail?life*modulation*(.18+.21*charge)/sqrt(number):
      stress*smoothstep(.0,.09,t)*(1.-smoothstep(.17,.95,t))*(.32+.54*modulation)/max(1.,sqrt(number*.54));
    vState.x=order0;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(center,1.);
  `, `
    float g=grain(p*7.+seed+clock*.61);
    float glow=exp(-d*d*5.7);
    float band=exp(-abs(d-.54+.054*g)*21.);
    float ripple=exp(-abs(d-.53+.075*g)*5.);
    alpha=(.56*glow+.076*band+.139*ripple)*(.66+.51*g)*(1.-smoothstep(.71,.99,d));
    col=vState.x<.5?mix(c1,c2,.25):mix(c1,${color},.58);
  `, {
		order: 1,
		additive: true
	});
	cast.name = "Incident and reflected caustics";
	const smokeCount = lod === 0 ? 7 : 4;
	const puff = part(new T.PlaneGeometry(1, 1), smokeCount, `
    ${pressure}
    if(age<=0.||age>=1.||stress<=.0){vis=0.;gl_Position=vec4(2.,2.,2.,1.);return;}
    float id=seq*37.+order0;
    float time=sat(age);
    float turn=tau*(order0/${smokeCount}.+.15*hash(id)+.066*time);
    float reach=.19+(1.-exp(-time*3.7))*(.83+hash(id+1.1));
    float size=(.31+.91*time)*(.64+.55*hash(id+2.4))*(.71+.28*unit+.22*crack);
    vec3 P=anchor+reach*(cos(turn)*tangent+sin(turn)*binormal+n*.38);
    P.xz+=wind*.097*time*time;
    P.y+=time*(.17+.74*hash(id+3.1));
    vec4 proj=modelViewMatrix*vec4(P,1.);
    proj.xy+=position.xy*2.*size*length(modelViewMatrix[0].xyz);
    vis=stress*smoothstep(.005,.14,time)*(1.-smoothstep(.23,.99,time))*smoothstep(.0,.23,P.y);
    vState=vec4(hash(id),time,turn,crack);
    gl_Position=projectionMatrix*proj;
  `, `
    vec2 world=p*1.47+vState.x*39.-vec2(.29,.83)*vState.y;
    float billow=cloud(world-.37*grain(world*2.1));
    float sd=d-.39-(billow-.39)*.84;
    float frost0=1.-smoothstep(-.24,.32,sd);
    alpha=frost0*mix(.113,.49,billow)*(.75+.26*vState.w)*(1.-smoothstep(.71,1.,d));
    vec3 fog=${smoke ? "mix(c0*.096,vec3(.13,.135,.18),billow)" : "mix(c0*.43," + color + "*.48,billow)"};
    vec3 highlight=mix(c1,c2,.54);
    col=fog+highlight*(.06+.42*exp(-abs(sd+.036)*13.))*exp(-vState.y*2.);
  `, {
		order: 6,
		additive: false
	});
	puff.name = "Rolling wake";
	puff.userData.afterContact = true;
}
//#endregion
//#region src/effects/ballistics/fieldMaterial.js
const fieldInlay = (type) => type === 1 ? `
        m=.34*grid+.066*fine+.045*rnd+.088*pow(1.-sat(border*2.),5.);
        float relay=smoothstep(.86,1.,sin(tick*5.-3.2*r+5.1*rnd));
        m+=relay*(.052+.41*grid);
        ornament=.25*step(.91,rnd)*ink(length(hex)-.3,.018);
      ` : type === 2 ? `
        m=.028*grid+.045*pow(.5+.5*sin(P.x*5.-3.*P.y+v0*.5),7.)+.135*pow(.5+.5*cos(P.x-1.6*P.y),53.);
        float facets=grain(P*1.72+v0*.62);
        m+=.096*exp(-abs(facets-.51)*21.)+.036*facets;
        ornament=.4*ink(clip+.21,.006)+.09*ink(clip+.27,.003);
      ` : type === 3 ? `
        float tile=abs(fract(a*4.45634)-.5);
        float glyph=abs(tile-.22)+abs(r-1.93)*1.1;
        m=.46*ink(glyph-.116,.009)+.23*ink(r-1.74,.01)+.37*ink(r-2.12,.01)+.09*grid;
        float seal=cos(6.*a+tick*1.28)*.39+1.23;
        ornament=.68*ink(r-seal,.011)+.36*ink(r-.55,.016);
        vec2 filigree=vec2(abs(fract(a*.95493+tick*.03395)-.5),r);
        ornament+=.34*ink(abs(filigree.x*.72)+abs(r-.67)-.34,.009);
      ` : type === 4 ? `
        float iceVein=grain(P*2.7+v0*1.47);
        m=.071+.16*pow(v1,3.)+.57*ink(iceVein-.44,.018)+.12*grid+.22*pow(1.-sat(-clip*1.8),4.);
        m+=.19*pow(sat(1.-abs(iceVein-.39)*4.),3.);
        ornament=.09*pow(abs(sin(17.*P.y+18.*iceVein)),9.);
      ` : `
        float strands=abs(fract(P.x*2.+P.y+v0*.14)-.5);
        float crossbar=abs(fract(P.x*2.-P.y-v0*.14)-.5);
        m=.14*ink(strands,.012)+.23*ink(crossbar,.009)+.035*fine;
        ornament=.46*ink(strands+crossbar-.113,.022);
      `;
const contactResponse = `float loss=0.,shock=0.,sizzle=0.,scar=0.,pulse=0.;
      float arcLight=0.,incoming=0.,feedback=0.,breach=0.;
      float arrivalWidth=.102*base;
      float cellWidth=max(.006,.82*fwidth(r));
      float reachSquared=reach*reach;
      float arcWidth=.014+cellWidth;
      float seamWidth=.004+cellWidth;
      float forkWidth=.006+cellWidth;
      float rippleGrain=.7*v0+.52*v1;
      for(int i=0;i<24;++i){
        if(float(i)>=amount)break;
        vec4 eventData=contacts[i];
        float age=tick-eventData.z;
        if(age< -arrivalWidth)break;
        vec2 vec=P-eventData.xy;
        float r2=dot(vec,vec),u=r2/reachSquared;
        float radius=sqrt(r2);
        // A contracting iris catches reflected light from the approaching
        // tip. No fracture, recoil or integrity update until actual impact.
        if(age<0.){
          float t=-age/arrivalWidth;
          float d=abs(radius-(.14+1.12*t));
          incoming+=(1.-t)*(exp(-d*32.)*.91+exp(-d*7.)*.28+grid*exp(-r2*2.7));
          continue;
        }
        float one=power*exp(-1.42*u)*exp(-age*repair);
        loss+=one;
        if(eventData.w>63.){
          float hole=(.14+.24*smoothstep(.0,.16,age))*(1.-.49*smoothstep(.19,.62,age));
          breach=max(breach,(1.-smoothstep(hole*.72,hole,u))*exp(-repair*age*2.7));
        }
        if(age<.68){
          float front=age*6.92;
          float first=abs(radius-front),second=abs(radius-.66*front);
          feedback+=exp(-age*3.4)*exp(-first*1.62);
          float damper=exp(-age*5.62);
          shock+=damper*(1.31*exp(-first*28.)+.57*exp(-second*18.));
          float strobe=abs(second-.18*v0-.041*v1);
          arcLight+=exp(-strobe/arcWidth)*exp(-age*3.44);
          arcLight+=exp(-abs(radius-front-.11*v1)*8.)*damper*rippleGrain;
          pulse+=damper*exp(-r2*7.9)*1.84;
          sizzle+=grid*exp(-first*5.82)*damper*1.53;
        }
        if(u<3.86){
          float dir=atan(vec.y,vec.x+.0001);
          float angle=dir*1.59155+eventData.w*.578+.25*v1+v0*.61+.068*sin(37.*radius);
          float fissure=abs(fract(angle)-.5)*radius;
          float fork=abs(fract(angle+.36*v0+.097*sin(radius*24.))-.5)*radius;
          float seam=exp(-fissure/seamWidth)+.39*exp(-fork/forkWidth);
          scar+=one*3.12*seam*smoothstep(.0,.08,age-.057*radius);
        }
      }`;
function fieldMaterial(uniforms, s, { square, type, simple }) {
	return fxMaterial({
		uniforms,
		transparent: true,
		side: T.DoubleSide,
		forceSinglePass: true,
		depthWrite: false,
		toneMapped: false,
		fragmentChunks: ["sat", "hash21_e"],
		vertex: `
    varying vec2 P;
    varying float edgeLight;
    void main(){
      P=(uv-.5)*4.72;
      vec4 mv=modelViewMatrix*vec4(position,1.);
      edgeLight=pow(1.-clamp(abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz))),.0,1.),2.);
      gl_Position=projectionMatrix*mv;
    }`,
		fragment: `
    varying vec2 P;
    varying float edgeLight;
    uniform vec4 contacts[24];
    uniform float tick,amount,power,repair,reach,base;
    uniform vec3 tint,wound,white;
    ${grain}
    float ink(float d,float w){
      float a=max(.001,.7*fwidth(d));
      return (1.-smoothstep(max(.0,w-a),w+a,abs(d)))*min(1.,1.98*w/a);
    }
    float gleam(float d,float w){return w/(abs(d)+w);}
    void main(){
      // Build the field from its natural boundary inwards. Only optics
      // animate. The physical face stays fixed for picking and ballistics.
      float r=length(P),a=atan(P.y,P.x+.00001);
      vec2 q=abs(P)-vec2(2.07);
      float clip=${square ? "length(max(q,vec2(0.)))+min(max(q.x,q.y),0.)-.28" : "r-2.345"};
      if(clip>.001)discard;
      vec2 pq=P*${type === 5 ? "4.2" : "3.19"};
      vec2 cell=vec2(1.,1.7320508);
      vec2 h1=mod(pq,cell)-.5*cell,h2=mod(pq+.5*cell,cell)-.5*cell;
      vec2 hex=dot(h1,h1)<dot(h2,h2)?h1:h2;
      vec2 center=pq-hex;
      float rnd=hash(floor(center*3.1));
      vec2 d=abs(hex);
      float border=.5-max(d.x,dot(d,vec2(.5,.8660254)));
      float grid=ink(border,.009);
      float fine=ink(border-.078,.005);
      float v0=grain(P*6.6);
      float v1=${simple ? "v0" : "grain(P*21.+v0*1.72)"};
      float ornament=0.;
      float m=0.;
      ${fieldInlay(type)}
      float rim=ink(clip+.036,.019)+.41*ink(clip+.128,.008)+.24*gleam(clip+.05,.052);
      rim+=step(-.166,clip)*step(.77,fract((a+3.141592)*15.2789))*.27;
      ${contactResponse}
      float broken=loss+(.106*v1+.052*rnd-.079)*min(1.,loss);
      float lip=exp(-abs(broken-1.)*15.);
      float torn=max(smoothstep(.968,1.031,broken),breach*smoothstep(.48,.82,loss));
      float energy=max(.0,1.-loss);
      float edge=rim+ornament;
      // Opposite travelling sweeps partition the rim into a luminous rail
      // and a denser inner seal, with highlights relayed from each hit.
      float hotArc=pow(.5+.5*cos(a*3.+tick*2.63),10.);
      float trail=exp(-abs(clip+.075)*7.)*(.25+hotArc);
      float depth=exp(-abs(clip+.22)*5.);
      float reflectBand=exp(-abs(dot(P,vec2(.55,.835))+sin(tick*1.34)*2.1)*6.);
      float activation=smoothstep(.0,.187,tick/base);
      float arrival=2.85*activation;
      float scan=exp(-abs(clip+arrival)*12.)*(1.-activation);
      float engage=smoothstep(.0,.1,activation)*(.12+.88*smoothstep(.0,.36,clip+arrival+.16));
      float glow=.109+edge*.79+.47*edgeLight+1.24*m;
      float fracture=sat(scar+lip+(1.-energy)*grid*.82);
      vec3 ice=tint*(.31+glow*.84)+vec3(.016,.038,.071);
      vec3 col=mix(ice,vec3(.012,.009,.038),sat(loss)*.88);
      col+=tint*(shock+sizzle)*.94+vec3(.73,.92,1.)*rim*.39;
      col+=mix(wound,white,.43)*(fracture*1.17+min(.9,pulse));
      col+=white*min(1.05,shock)*.41;
      col+=tint*(.61*trail+.21*depth+.17*reflectBand)+vec3(.69,.85,.98)*rim*hotArc*.56;
      col+=tint*(.21+.83*m+.47*rim)*min(1.,feedback);
      col+=mix(tint,white,.48)*(min(1.,arcLight)*.89+scan*2.14);
      col+=mix(wound,tint,.64)*min(1.,incoming)*1.02;
      float alpha=sat(.092+.136*edgeLight+m+edge+.17*(1.-energy)+.6*fracture+.64*shock+sizzle+pulse)*(1.-torn);
      alpha=sat(alpha+.14*trail+.11*depth+.065*reflectBand+.52*scan+
        min(.81,.29*feedback+.68*arcLight+.49*incoming)*(1.-torn))*(1.-torn*.27);
      alpha*=engage*(1.-smoothstep(-.018,.001,clip))*(1.-torn);
      col*=.84+.16*engage;
      ${s.style === "toon" ? "col=floor(col*4.+.45)/4.;alpha=ceil(alpha*6.)/6.;" : ""}
      ${s.style === "natural" ? "alpha*=.85;col*=.91;" : ""}
      gl_FragColor=vec4(col,alpha);
    }`
	});
}
//#endregion
//#region src/effects/ballistics/armature.js
function armature(group, uniforms, square, material) {
	const geom = instancedPlane({ count: 2 });
	const shell = new T.Mesh(geom, fxMaterial({
		uniforms,
		transparent: true,
		side: T.DoubleSide,
		forceSinglePass: true,
		depthWrite: false,
		fragmentChunks: ["sat"],
		vertex: `
      varying vec2 uv0;
      varying float front;
      void main(){
        front=float(gl_InstanceID);
        uv0=3.12*position.xy;
        vec3 p=vec3(${wallCenter.map((x) => x.toFixed(4)).join(",")});
        p+=vec3(.8*uv0.x,uv0.y,.6*uv0.x)+vec3(-.6,.0,.8)*mix(-.22,.14,front);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
		fragment: `
      varying vec2 uv0;
      varying float front;
      uniform float tick,base,flare;
      uniform vec3 tint,white;
      float stroke(float x,float w){
        float aa=max(.002,.67*fwidth(x));
        return min(1.,w*1.7/aa)*(1.-smoothstep(max(.0,w-aa),w+aa,abs(x)));
      }
      void main(){
        vec2 P=uv0;
        float a=atan(P.y,P.x+1.e-5);
        vec2 box=abs(P)-vec2(2.07);
        float h=${square ? "length(max(box,vec2(0.)))+min(max(box.x,box.y),0.)-.28" : "length(P)-2.345"};
        float d=h-mix(.068,.164,front);
        float u=a/6.2831853+.5;
        float on=smoothstep(.04,.16,tick/base);
        // Rigid quads on glass, running tessellations around the curved
        // shields. Counter-rotation is purely emissive.
        float cell=fract(u*${square ? "8." : "12."}+.5${square ? "" : "+.135*tick*(2.*front-1.)"});
        float glyph=abs(cell-.5);
        float spark=pow(.5+.5*cos(3.*a+tick*3.1),8.);
        float window=1.-smoothstep(.295,.397,glyph);
        float rail=stroke(d,.009)*(.24+.54*window);
        float trim=stroke(d-.066,.006)*window;
        float label=stroke(abs(d-.034)+.42*glyph-.078,.013);
        float fringe=stroke(glyph-.326,.021)*(1.-smoothstep(.105,.18,abs(d)));
        float timer=abs(fract(u*96.)-.5);
        float ticks=(1.-smoothstep(.04,.17,timer))*(1.-smoothstep(.028,.052,abs(d-.033)));
        float halo=exp(-abs(d)*11.);
        float fire=pow(.5+.5*cos(6.*a-${material === 3 ? "2.6" : "4.2"}*tick+front*2.7),15.);
        float sparkEdge=halo*(.18+.48*spark+.61*fire);
        float border=rail+.57*trim+.36*fringe+.42*ticks;
        float opacity=sat(border+label+.34*sparkEdge);
        if(h<-.046||opacity<.005)discard;
        vec3 cold=mix(.29*tint,.64*tint+.22*white,front);
        vec3 hot=mix(tint,white,.48);
        vec3 col=cold*(.42+.67*border+.56*sparkEdge)+hot*(.46*label+.53*fire+.76*flare);
        gl_FragColor=vec4(col,opacity*on);
      }`
	}));
	shell.name = "Pressure rail";
	shell.renderOrder = 3;
	shell.frustumCulled = false;
	group.add(shell);
}
//#endregion
//#region src/effects/ballistics/field.js
function makeField(group, s, chart = impulseChart(s, shotPlan(s))) {
	const steps = [
		64,
		48,
		32,
		20
	][s.lod] || 48, R = surfaceRadius;
	const square = ["glass", "frost"].includes(s.target), type = fieldTypes.indexOf(s.target);
	const geometry = new T.PlaneGeometry(2 * R, 2 * R, steps, steps);
	const pos = geometry.attributes.position, sample = [
		0,
		0,
		0
	];
	for (let i = 0; i < pos.count; i++) {
		surfacePoint(pos.getX(i), pos.getY(i), s.target, sample);
		pos.setXYZ(i, sample[0], sample[1], sample[2]);
	}
	geometry.computeVertexNormals();
	const shots = shotPlan(s).filter((a) => !a.passes);
	const impacts = Array.from({ length: 24 }, (_, i) => {
		const a = shots[i];
		return a ? new T.Vector4(...a.uv, a.hit, i + (chart[a.i].breach ? 64 : 0)) : new T.Vector4(0, 0, 1e4, 0);
	});
	const tone = [
		"#5dd4ff",
		"#5dd4ff",
		"#9a8aff",
		"#ffd177",
		"#95efed",
		"#ca87ff"
	][type];
	const u = (value) => ({ value });
	const uniforms = {
		tick: u(0),
		flare: u(0),
		base: u(shots[0].base),
		contacts: u(impacts),
		amount: u(shots.length),
		power: u(s.damagePerHit ?? .39),
		repair: u(s.healing ?? 0),
		reach: u(s.woundRadius ?? .68),
		tint: u(new T.Color(tone)),
		wound: u(new T.Color(s.colors[1])),
		white: u(new T.Color(s.colors[2]))
	};
	const simple = s.lod > 1 || s.quality === "eco";
	if (!simple) armature(group, uniforms, square, type);
	const mat = fieldMaterial(uniforms, s, {
		square,
		type,
		simple
	});
	const wall = new T.Mesh(geometry, mat);
	wall.userData.pickShield = true;
	wall.name = "Localized impact surface";
	wall.renderOrder = 2;
	group.add(wall);
	const n = simple ? 9 : Math.round(22 * minDensity(s.density)), count = shots.length * n;
	const ids = new Float32Array(count), data = new Float32Array(4 * count), size = new Float32Array(count);
	let index = 0;
	for (const p of shots) {
		const hit = chart[p.i], mass = (hit.breach ? 2.36 : 1.04) + .24 * hit.gain;
		for (let k = 0; k < n; k++, index++) {
			ids[index] = k + 31.7 * p.i;
			data.set(p.end, index * 4);
			data[index * 4 + 3] = p.hit;
			size[index] = mass;
		}
	}
	const g = instancedFromOwned(new T.OctahedronGeometry(1), ids.length, {
		mass: [size, 1],
		sparkID: [ids, 1],
		origin: [data, 4]
	});
	const fragments = fxMaterial({
		uniforms,
		transparent: true,
		depthWrite: false,
		side: T.DoubleSide,
		forceSinglePass: true,
		vertex: `
    attribute float sparkID,mass;attribute vec4 origin;
    uniform float tick;varying float strength;varying vec3 shade;
    void main(){
      float t=tick-origin.w;
      if(t<0.||t>1.){gl_Position=vec4(2.,2.,2.,1.);strength=0.;shade=vec3(0.);return;}
      float a=fract(sin(sparkID*29.+3.)*4375.4),b=fract(cos(sparkID*20.)*8725.3),angle=6.283*a;
      vec3 v=vec3(.8*cos(angle)-.62,sin(angle)+.54,.6*cos(angle)+.92)*(1.8+2.42*b);
      vec3 loc=origin.xyz+t*v;loc.y-=5.81*t*t;
      float life=1.-smoothstep(.15,.55+.45*b,t);
      vec3 delta=position*vec3(.056,.178,.034)*(.45+.56*b)*life*mass;
      float turn=angle+7.*t;
      mat2 spin=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
      delta.xy=spin*delta.xy;delta.xz=spin*delta.xz;
      shade=vec3(a,b,normal.z*.5+.5);
      strength=smoothstep(.0,.11,loc.y)*life;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(loc+delta,1.);
    }`,
		fragment: `
      uniform vec3 tint,white;
      varying vec3 shade;varying float strength;
      void main(){
        vec3 glass=mix(tint*.16,mix(tint,white,.48),shade.z);
        gl_FragColor=vec4(glass*(.62+1.41*shade.y),strength);
      }`
	});
	const chips = new T.Mesh(g, fragments);
	chips.name = "Ejected prisms";
	chips.frustumCulled = false;
	chips.renderOrder = 8;
	group.add(chips);
	return (t) => {
		uniforms.tick.value = t;
		chips.visible = t >= shots[0].hit && t < shots.at(-1).hit + 1;
		let flash = 0;
		for (const p of shots) {
			const age = t - p.hit;
			if (age > .71) continue;
			if (age < 0) break;
			flash += chart[p.i].gain * Math.exp(-age * 5.7);
		}
		uniforms.flare.value = Math.min(1, flash);
	};
}
const minDensity = (d) => Math.max(.5, Math.min(1.7, d ?? 1));
//#endregion
//#region src/effects/collections/volleyShaders.js
const common = `
    uniform vec3 c0,c1,c2;
    uniform vec2 wind;
    uniform float clock,start,gap,duration,number,formation,chaos,variant,seed;
    const float tau=6.28318530718;
    ${hash11_volley}
    ${polar}
    varying vec2 coord;
    varying vec3 vLocal,vEye,vNormal;
    varying vec4 vState;
    varying float vis,age0;
  `;
function volleyShaders(r, { guide, gates, film }) {
	const [cvA, cvB, cvC] = flightCurve(r).map((n) => n.toFixed(5));
	const paths = `
    attribute vec4 originData,bendA,bendB,endData;
    #ifdef ACTION_ENDPOINTS
      attribute vec4 actorOrigin,actorTarget;
    #else
      const vec4 actorOrigin=vec4(0.), actorTarget=vec4(0.);
    #endif
    attribute float index0;
    attribute vec4 glyph;
    float dt,phase,seq=0.,angle=0.,bias=0.,norm,unit,charge,life,impact,archetype;
    vec3 authored(float t){
      float curve=4.*t*(1.-t);
${guide ? `
      float extra=max(0.,t-1.);t=min(1.,t);curve=max(.0,curve);
      float g=1.-t;
      vec3 p=originData.xyz*(g*g*g)+bendA.xyz*(3.*g*g*t)+bendB.xyz*(3.*g*t*t)+endData.xyz*(t*t*t);
      p+=normalize(endData.xyz-bendB.xyz)*extra*8.;
      float phi=angle+tau*t*bendB.w;
      p.x+=.019*wind.x*curve;
      p.y+=curve*(sin(phi)*bendA.w+.047*chaos*sin(8.7*t+seq*13.));
      p.z+=curve*(cos(phi)*bendA.w+.027*wind.y);
    ` : `
      float lift=.88+.16*mod(variant,5.);
      vec3 p;
      // Casting hand on the left. The camera sees the entire ballistic arc.
      if(formation<.5){
        p=vec3(mix(-3.17,3.01,t)-.21*abs(bias)*t,
          1.77+lift*curve+(1.46*t+.26)*bias,
          (.24+.86*t)*sin(angle));
      }else if(formation<1.5){
        p=vec3(mix(-3.21,3.08,t),mix(1.84,.39,t)+lift*curve,0.);
        p.y+=bias*(.97-.48*t);
        p.z+=sin(angle)*.52;
      }else if(formation<2.5){
        float a=angle+t*tau*(1.15+.16*mod(variant,4.));
        vec2 loop=polar(a)*(.6+.49*curve);
        p=vec3(mix(-3.13,3.11,t),1.87+.64*curve+loop.y,loop.x);
      }else if(formation<3.5){
        p=vec3(2.94*bias-1.42*(1.-t)+.67*curve,
          5.38*(1.-t)+.19+.26*curve,
          .99*sin(angle)+.48*cos(angle+2.2*t)*curve);
        p.x=clamp(p.x,-3.84,3.84);
      }else if(formation<4.5){
        float a=angle+t*5.7;
        p=vec3(mix(-3.01,2.93,t)+.45*sin(a*1.63)*curve,
           mix(2.36,1.39,t)+.7*curve+sin(a)*(1.-t)*1.62,
           cos(a)*1.62*(1.-t));
      }else{
        float a=angle-2.95*smoothstep(0.,.61,t);
        float radius=1.81*(1.-smoothstep(.22,1.,t));
        p=vec3(cos(a)*radius+mix(-.75,2.48,smoothstep(.13,1.,t)),
          mix(2.42,.84,smoothstep(.16,1.,t))+sin(a)*radius,
          sin(a+.83)*.72*curve+.4*bias);
      }
      ${gates ? `
        float totalCols=min(5.,number);
        float row=step(4.5,seq);
        float cols=row>.5?number-5.:totalCols;
        float offset=seq-row*5.-.5*(cols-1.);
        float pitch=offset/max(1.,.5*(cols-1.));
        float crown=number>5.?3.88-row*1.83:3.31;
        float span=offset*min(1.71,6.42/max(1.,cols-1.));
        vec3 portal=vec3(span,crown-.42*pitch*pitch,-1.58+.21*abs(pitch));
        vec3 target=vec3(-2.87+2.42*bias,.29+.57*abs(sin(angle)),1.71);
        if(formation<.5)target.x=2.73*bias-.83;
        else if(formation<1.5)target.x=-.41+1.36*bias;
        else if(formation<2.5)target=vec3(-1.32,.19,1.76);
        else if(formation<3.5)target.x=span-1.47;
        else if(formation<4.5)target.x=.34*bias;
        else target.x=-2.24*bias;
        p=mix(portal,target,t);
        vec2 swirl=polar(angle+t*tau*1.4);
        if(formation>1.5&&formation<2.5)p.xy+=swirl*curve*.54;
        if(formation>3.5)p.xz+=swirl*curve*.48;
        p.x-=curve*(.54+.19*cos(angle));
        p.y+=curve*.26;
      ` : ""}
      float speed=.014+.007*mod(variant,3.);
      float scatter=hash(seq+seed*3.47);
      p.yz+=(vec2(scatter,hash(14.1+seq))-.5)*curve*.73;
      if(variant==17.)p.yz+=polar(2.1*angle+t*8.7+seed)*curve*.64;
      if(variant==26.)p.y-=.72*curve*(.59+scatter);
      if(variant==20.)p.z+=curve*.54*sin(seq*3.74+seed+t*3.14159);
      p.xz+=wind*(speed*t*t+.029*curve);
      p.xz=clamp(p.xz,vec2(-3.92,-1.97),vec2(3.92,1.97));
      p.y+=chaos*.071*sin(8.7*t+seq*13.+variant)*curve;
    `}
      return p;
    }
    vec3 travel(float t){
      vec3 p=authored(t);
      if(actorTarget.w>.5){
        // Keep the formation's bend relative to its original chord. The two
        // new endpoints are the actual socket at release and torso at impact.
        vec3 a=${guide ? "originData.xyz" : "authored(0.)"};
        vec3 b=${guide ? "endData.xyz" : "authored(1.)"};
        vec3 offset=p-mix(a,b,t);
        float rise=4.*t*(1.-t);
        offset.y=max(.17*rise,offset.y+.41*rise);
        return mix(mix(a,actorOrigin.xyz,actorOrigin.w),actorTarget.xyz,t)+offset;
      }
      // Rejoin the authored formation gradually. The impact and ricochet stay fixed.
      return mix(p,actorOrigin.xyz,actorOrigin.w*(1.-smoothstep(0.,.54,t)));
    }
    float progress(float u){
      ${guide ? "if(u>1.&&endData.w>.5)return 1.+(u-1.)*1.41;" : ""}
      float h=sat(u);
      return h*(${cvA}+h*(${cvB}+h*${cvC}));
    }
    vec3 forward(float at){
      vec3 delta=travel(${guide ? "endData.w>.5?at+.002:min(at+.002,1.)" : "min(at+.002,1.)"})-travel(max(at-.002,0.));
      if(dot(delta.xy,delta.xy)<1e-12)delta.x=.00001;
      return normalize(delta);
    }
    void schedule(){
      seq=index0;
      bias=number>1.?2.*index0/(number-1.)-1.:0.;
      angle=index0*tau/number+.16*variant;
      norm=max(.12,duration-start-gap*(number-1.));
      dt=(clock-start-originData.w)/norm;
      phase=progress((dt-.184)/.515);
      charge=smoothstep(.0,.158,dt)*(1.-smoothstep(.18,.263,dt));
      impact=sat((dt-.699)/.301);
      life=smoothstep(.016,.14,dt)*(1.-smoothstep(.699,.756,dt));
      ${gates ? `
        float castTime=(clock-start)/norm;
        life=smoothstep(.013,.16,castTime-seq*.004)*(1.-smoothstep(.699,.756,dt));
        charge*=.24;
      ` : ""}
      ${guide ? "if(endData.w>.5){impact=0.;life=smoothstep(.016,.14,dt)*(1.-smoothstep(.88,.993,dt));}" : ""}
      unit=max(.515,1.12-.41*sqrt((number-1.)/9.));
      archetype=hash(seq+variant);
      vState=vec4(phase,charge,impact,archetype);
      age0=dt;
      coord=uv;
      vis=1.;
      vLocal=position;vNormal=normal;vEye=position;
    }
  `;
	const shade = `
    ${frostHash21}
    ${frostNoise}
    ${frostCloud}
    vec3 heat(float v){
      ${r.style === "toon" ? "v=floor(v*4.)*.25;" : ""}
      vec3 ramp=mix(c0,c1,smoothstep(.05,.56,v));
      ramp=mix(ramp,c2,smoothstep(.51,1.02,v));
      ramp=mix(ramp,vec3(1.),smoothstep(.87,1.5,v)*.41);
      return ramp*(.46+smoothstep(.06,.68,v)*.69+${film ? "3.71" : "1.1"}*smoothstep(.71,1.74,v));
    }
  `;
	return {
		common,
		paths,
		shade
	};
}
//#endregion
//#region src/effects/collections/volleyBatch.js
function volleyBatch(group, params, { guide, gates, chart, flight }, { common, paths, shade }) {
	const pack = (make) => Float32Array.from(flight.flatMap(make));
	const controls = {
		originData: pack((p) => [...p.p0, p.delay]),
		glyph: pack((p) => [
			chart[p.i].gain,
			+chart[p.i].breach,
			chart[p.i].rest,
			p.hit
		])
	};
	if (guide) {
		controls.bendA = pack((p) => [...p.p1, p.wave]);
		controls.bendB = pack((p) => [...p.p2, p.spin]);
		controls.endData = pack((p) => [...p.end, +p.passes]);
	}
	const layers = [];
	function endpointSetter(key) {
		let data;
		return (points) => {
			if (!points && !data) return;
			const attach = !data;
			data ??= new Float32Array(flight.length * 4);
			let first = data.length, last = 0;
			for (let i = 0; i < flight.length; i++) {
				const point = points?.[i], k = i * 4;
				const x = point ? Math.fround(point.x) : 0, y = point ? Math.fround(point.y) : 0, z = point ? Math.fround(point.z) : 0, w = point ? 1 : 0;
				if (data[k] === x && data[k + 1] === y && data[k + 2] === z && data[k + 3] === w) continue;
				data[k] = x;
				data[k + 1] = y;
				data[k + 2] = z;
				data[k + 3] = w;
				first = Math.min(first, k);
				last = k + 4;
			}
			if (!last && !attach) return;
			for (const [mesh, per] of layers) {
				const { geometry, material } = mesh;
				if (!geometry.attributes.actorOrigin) {
					if (!points) continue;
					for (const name of ["actorOrigin", "actorTarget"]) geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(flight.length * 4), 4, false, per));
					material.defines = {
						...material.defines,
						ACTION_ENDPOINTS: 1
					};
					material.needsUpdate = true;
				}
				if (!last) continue;
				const attr = geometry.attributes[key];
				for (let j = first; j < last; j++) attr.array[j] = data[j];
				const pending = attr.updateRanges[0];
				if (pending) {
					const end = Math.max(last, pending.start + pending.count);
					pending.start = Math.min(first, pending.start);
					pending.count = end - pending.start;
				} else attr.addUpdateRange(first, last - first);
				attr.needsUpdate = true;
			}
		};
	}
	group.userData.setVolleyOrigins = endpointSetter("actorOrigin");
	group.userData.setVolleyTargets = endpointSetter("actorTarget");
	function part(geometry, per, vertex, fragment, { order = 4, additive = false, attribs = "" } = {}) {
		const geo = instancedFromOwned(geometry);
		const keys = new Float32Array(per * flight.length), order0 = new Float32Array(per * flight.length);
		for (let i = 0; i < keys.length; i++) {
			keys[i] = Math.floor(i / per);
			order0[i] = i % per;
		}
		geo.setAttribute("index0", new T.InstancedBufferAttribute(keys, 1));
		geo.setAttribute("order0", new T.InstancedBufferAttribute(order0, 1));
		for (const [name, data] of Object.entries(controls)) {
			if (name === "glyph" && !vertex.includes("glyph.")) continue;
			geo.setAttribute(name, new T.InstancedBufferAttribute(data.slice(), 4, false, per));
		}
		geo.instanceCount = per;
		const mat = fxMaterial({
			uniforms: params,
			transparent: true,
			side: T.DoubleSide,
			depthWrite: order === 5,
			forceSinglePass: true,
			toneMapped: false,
			blending: additive ? T.AdditiveBlending : T.NormalBlending,
			chunks: ["sat"],
			vertex: common + paths + "attribute float order0;" + attribs + "\nvoid main(){schedule();if(dt>1.||" + (gates ? "clock<start" : "dt<0.") + "){vis=0.;gl_Position=vec4(3.,3.,3.,1.);return;}" + vertex + "}",
			fragment: common + shade + `
        void main(){
          if(vis<.002) discard;
          vec3 col=c1;
          float alpha=1.;
          vec2 p=coord*2.-1.;
          float d=length(p);
          ${fragment}
          float opacity0=sat(alpha*vis);
          if(opacity0<.003) discard;
          gl_FragColor=vec4(col,opacity0);
        }`
		});
		const mesh = new T.Mesh(geo, mat);
		mesh.frustumCulled = false;
		mesh.renderOrder = order;
		group.add(mesh);
		layers.push([mesh, per]);
		return mesh;
	}
	return {
		layers,
		part
	};
}
//#endregion
//#region src/effects/ballistics/arrows.js
function fletch(profile, lod, { tri, bar }) {
	const { sin, cos, PI } = Math;
	const fine = lod < 2, coarse = lod === 3, n = [
		14,
		12,
		8,
		6
	][lod] || 12;
	const bolt = profile === "bolt", width = bolt ? .058 : .036, end = bolt ? -.73 : -1.17;
	const head = {
		hawk: [
			[.17, .063],
			[.07, .166],
			[.44, .102],
			[.75, .001]
		],
		broadhead: [
			[.16, .077],
			[.004, .197],
			[.42, .162],
			[.75, .001]
		],
		piercer: [
			[.17, .063],
			[.29, .073],
			[.65, .035],
			[.75, .001]
		],
		leaf: [
			[.17, .05],
			[.21, .117],
			[.34, .174],
			[.47, .149],
			[.61, .083],
			[.75, .001]
		],
		bolt: [
			[.17, .126],
			[.32, .145],
			[.49, .129],
			[.75, .001]
		],
		moon: [
			[.16, .087],
			[.01, .22],
			[.36, .157],
			[.59, .07],
			[.75, .001]
		],
		thorn: [
			[.18, .081],
			[.06, .158],
			[.39, .082],
			[.28, .157],
			[.55, .09],
			[.75, .001]
		],
		crystal: [
			[.16, .056],
			[.31, .155],
			[.62, .08],
			[.75, .001]
		]
	}[profile] || [
		[.17, .061],
		[.3, .14],
		[.75, .001]
	];
	bar({
		ax: end,
		bx: .17,
		ay: width,
		by: width * .92,
		az: width,
		bz: width * .92,
		sides: n,
		material: .24
	});
	bar({
		ax: .032,
		bx: .19,
		ay: width * 1.25,
		by: width * 1.73,
		az: width * 1.25,
		bz: width * 1.73,
		sides: n,
		material: .86
	});
	bar({
		ax: end - .071,
		bx: end,
		ay: .021,
		by: width * 1.23,
		az: .021,
		bz: width * 1.22,
		sides: n,
		material: .68
	});
	for (const x of [
		end + .014,
		end + .103,
		-.026,
		.108
	]) {
		const r = width * 1.44;
		bar({
			ax: x,
			bx: x + .025,
			ay: r,
			by: r,
			az: r,
			bz: r,
			sides: n,
			material: .95
		});
	}
	if (fine) for (let i = 0; i < 7; i++) {
		const x = .023 * i - .25;
		bar({
			ax: x,
			bx: x + .012,
			ay: width * 1.11,
			by: width * 1.09,
			az: width * 1.11,
			bz: width * 1.09,
			sides: 7,
			material: .64
		});
	}
	function face(start, edge, tip, corner, material) {
		tri(start, edge, tip, material);
		tri(edge, corner, tip, material);
	}
	const fins = profile === "piercer" || profile === "crystal" ? 4 : profile === "bolt" ? 3 : 2;
	for (let j = 0; j < fins; j++) {
		const a = PI * 2 * j / fins;
		const c = cos(a), s = sin(a);
		const p = (x, r, h) => [
			x,
			r * c - h * s,
			r * s + h * c
		];
		function profileAt([x, y]) {
			const w = Math.min(.073, Math.abs(.75 - x) * .29);
			return {
				back: p(x, 0, -w),
				lower: p(x, y * .7, -.35 * w),
				edge: p(x, y, 0),
				upper: p(x, y * .7, .35 * w),
				front: p(x, 0, w)
			};
		}
		let left = profileAt(head[0]);
		for (let k = 1; k < head.length; k++) {
			const right = profileAt(head[k]);
			face(left.back, left.lower, right.back, right.lower, .42);
			face(left.lower, left.edge, right.lower, right.edge, .96);
			face(left.front, left.upper, right.front, right.upper, .66);
			face(left.upper, left.edge, right.upper, right.edge, .96);
			left = right;
		}
	}
	bar({
		ax: .19,
		bx: .75,
		ay: .045,
		by: .001,
		az: .045,
		bz: .001,
		sides: 5,
		material: .82
	});
	for (let j = 0; j < 3; j++) {
		const a = j * PI * 2 / 3 + .21;
		const p = (x, h, t) => [
			x,
			(width + h) * cos(a + t),
			(width + h) * sin(a + t)
		];
		const m = coarse ? 3 : fine ? 15 : 7, len = bolt ? .292 : .482;
		const root = (q) => p(end + .137 + len * q, 0, .24 * q);
		const vane = (q) => p(end + .067 + len * q, .123 * (1 - q ** 1.72) + .021 * sin(PI * q), .24 * q);
		let stem = root(0), edge = vane(0);
		for (let i = 0; i < m; i++) {
			const v = (i + 1) / m, nextEdge = vane(v), nextStem = root(v);
			tri(stem, edge, nextEdge, i % 4 ? .64 : .84);
			tri(stem, nextEdge, nextStem, i % 4 ? .54 : .88);
			if (fine) tri(stem, edge, vane(i / m + .016), .98);
			stem = nextStem;
			edge = nextEdge;
		}
	}
}
//#endregion
//#region src/effects/collections/volleyBody.js
function swordBody({ variant, detail, r, tri, bar }) {
	const dawn = variant === 12, royal = variant === 20;
	const lod = Math.min(3, Math.max(0, Math.floor(r.lod || 0)));
	const fine = detail && lod < 2, sides = lod > 1 ? 6 : fine ? 10 : 8;
	const blade = dawn ? 1.57 : royal ? 1.44 : 1.75;
	const rings = (dawn ? [
		[
			-.21,
			.117,
			.069
		],
		[
			-.046,
			.204,
			.085
		],
		[
			.059,
			.146,
			.067
		],
		[
			.177,
			.194,
			.073
		],
		[
			.26,
			.139,
			.064
		],
		[
			.63,
			.151,
			.055
		],
		[
			.79,
			.139,
			.043
		],
		[
			.93,
			.051,
			.022
		],
		[
			1,
			0,
			0
		]
	] : royal ? [
		[
			-.21,
			.123,
			.064
		],
		[
			-.045,
			.24,
			.093
		],
		[
			.08,
			.226,
			.083
		],
		[
			.129,
			.161,
			.071
		],
		[
			.19,
			.197,
			.073
		],
		[
			.69,
			.176,
			.059
		],
		[
			.82,
			.158,
			.053
		],
		[
			.89,
			.083,
			.027
		],
		[
			1,
			0,
			0
		]
	] : [
		[
			-.21,
			.113,
			.067
		],
		[
			.01,
			.159,
			.077
		],
		[
			.16,
			.101,
			.056
		],
		[
			.58,
			.079,
			.047
		],
		[
			.64,
			.162,
			.065
		],
		[
			.68,
			.125,
			.061
		],
		[
			.72,
			.143,
			.057
		],
		[
			.92,
			.059,
			.028
		],
		[
			1,
			0,
			0
		]
	]).map(([x, w, h]) => [
		x < 0 ? x : x * blade,
		w,
		h
	]);
	const seams = [
		[0, .59],
		[.069, .6],
		[.164, .61],
		[.287, 1],
		[.704, .72],
		[1, .008]
	];
	const quad = (a, b, c, d, mat) => {
		tri(a, b, c, mat);
		tri(c, b, d, mat);
	};
	for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
		const face = ([x, w, h], j) => [
			x,
			w * sy * seams[j][0],
			h * sz * seams[j][1]
		];
		for (let i = 1; i < rings.length; i++) for (let j = 0; j < seams.length - 1; j++) {
			const a = rings[i - 1], b = rings[i], m = [
				2,
				1,
				3,
				4,
				5
			][j];
			const p = face(a, j), q = face(a, j + 1), u = face(b, j), v = face(b, j + 1);
			tri(p, q, u, m);
			if (b[1]) tri(u, q, v, m);
		}
	}
	function quillon(points, side, metal = 6) {
		const loops = points.map(([x, y, w, z], i) => {
			const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
			const l = Math.hypot(b[1] - a[1], b[0] - a[0]);
			const dx = w * (b[1] - a[1]) / l, dy = w * (a[0] - b[0]) / l;
			return [
				[
					x - dx,
					(y - dy) * side,
					0
				],
				[
					x - .2 * dx,
					(y - .2 * dy) * side,
					z
				],
				[
					x + dx,
					(y + dy) * side,
					0
				],
				[
					x - .2 * dx,
					(y - .2 * dy) * side,
					-z
				]
			];
		});
		for (let i = 1; i < loops.length; i++) for (let j = 0; j < 4; j++) {
			const a = loops[i - 1], b = loops[i], k = (j + 1) % 4, m = j === 0 || j === 3 ? metal : metal === 6 ? 7 : 6;
			tri(a[j], a[k], b[j], m);
			if (points[i][2]) tri(b[j], a[k], b[k], m);
		}
	}
	for (const s of [-1, 1]) {
		quillon(dawn ? [
			[
				-.222,
				0,
				.079,
				.085
			],
			[
				-.228,
				.16,
				.098,
				.091
			],
			[
				-.188,
				.31,
				.063,
				.065
			],
			[
				-.058,
				.465,
				.05,
				.044
			],
			[
				.139,
				.575,
				0,
				0
			]
		] : royal ? [
			[
				-.22,
				0,
				.12,
				.113
			],
			[
				-.24,
				.19,
				.102,
				.094
			],
			[
				-.272,
				.32,
				.073,
				.079
			],
			[
				-.238,
				.452,
				.089,
				.057
			],
			[
				-.078,
				.552,
				0,
				0
			]
		] : [
			[
				-.206,
				0,
				.101,
				.083
			],
			[
				-.191,
				.157,
				.068,
				.071
			],
			[
				-.232,
				.26,
				.061,
				.061
			],
			[
				-.356,
				.402,
				.043,
				.039
			],
			[
				-.56,
				.511,
				0,
				0
			]
		], s);
		quillon([
			[
				-.193,
				.046,
				.069,
				.096
			],
			[
				-.112,
				.187,
				.055,
				.079
			],
			[
				.027,
				.255,
				.047,
				.063
			],
			[
				dawn ? .281 : royal ? .212 : .362,
				dawn ? .411 : royal ? .336 : .263,
				0,
				0
			]
		], s, 7);
		quillon([
			[
				-.23,
				.09,
				.059,
				.071
			],
			[
				-.347,
				.175,
				.057,
				.058
			],
			[
				-.407,
				.25,
				.04,
				.034
			],
			[
				dawn ? -.392 : royal ? -.541 : -.661,
				dawn ? .413 : .322,
				0,
				0
			]
		], s);
		if (lod < 3) for (const z of [-1, 1]) {
			const leaf = (x, y, h) => [
				x,
				y * s,
				h * z
			];
			const P = leaf(-.182, .03, .111), A = leaf(.044, .144, .078), B = leaf(.104, .091, .092);
			const C = leaf(.347, .037, .074), D = leaf(.104, .068, .089), E = leaf(.023, .096, .088);
			quad(P, A, E, B, 6);
			quad(E, B, D, C, 10);
			if (fine) {
				tri(leaf(.14, .059, .088), leaf(.238, .015, .066), leaf(.447, .015, .064), 10);
				tri(leaf(-.054, .16, .071), leaf(.071, .169, .054), leaf(.213, .13, .057), 7);
			}
		}
	}
	function jewel(center, width, height, depth, facets = 6) {
		for (const s of [-1, 1]) {
			const ring = (i, a, b) => [
				center + width * a * Math.cos(i * 2 * Math.PI / facets),
				height * a * Math.sin(i * 2 * Math.PI / facets),
				s * depth * b
			];
			for (let j = 0; j < facets; j++) {
				quad(ring(j, 1, .38), ring(j + 1, 1, .38), ring(j, .73, .77), ring(j + 1, .73, .77), j % 2 ? 7 : 6);
				quad(ring(j, .73, .77), ring(j + 1, .73, .77), ring(j, .57, .81), ring(j + 1, .57, .81), 10);
				tri(ring(j, .57, .81), ring(j + 1, .57, .81), [
					center,
					0,
					s * depth
				], 8);
			}
		}
	}
	bar({
		ax: -.866,
		bx: -.328,
		ay: .057,
		by: .074,
		az: .054,
		bz: .071,
		sides,
		material: 9
	});
	bar({
		ax: -.39,
		bx: -.349,
		ay: .075,
		by: .088,
		az: .073,
		bz: .083,
		sides,
		material: 6
	});
	bar({
		ax: -.348,
		bx: -.289,
		ay: .085,
		by: .133,
		az: .085,
		bz: .119,
		sides,
		material: 7
	});
	bar({
		ax: -.289,
		bx: -.108,
		ay: .133,
		by: .111,
		az: .117,
		bz: .093,
		sides,
		material: 6
	});
	bar({
		ax: -.9,
		bx: -.831,
		ay: .085,
		by: .061,
		az: .078,
		bz: .061,
		sides,
		material: 7
	});
	const turns = dawn ? 8 : royal ? 7 : 10;
	const grip = (a, x) => {
		const rad = .062 + (x + .842) * .032;
		return [
			x,
			rad * Math.cos(a),
			rad * Math.sin(a)
		];
	};
	const steps = turns * (fine ? 10 : 6);
	for (let j = 0; j < steps; j++) {
		const a = j * 2 * Math.PI * turns / steps, b = (j + 1) * 2 * Math.PI * turns / steps;
		const x = -.839 + .432 * j / steps, y = x + .432 / steps;
		quad(grip(a, x), grip(a, x + .023), grip(b, y), grip(b, y + .023), 10);
	}
	jewel(-.213, .199, .171, .172, royal ? 8 : 6);
	jewel(-.902, .108, .122, .115, 4);
	bar({
		ax: -1.073,
		bx: -.95,
		ay: .002,
		by: .066,
		az: .002,
		bz: .067,
		sides: 6,
		material: 6
	});
	if (fine && royal) for (const s of [-1, 1]) for (const z of [-1, 1]) for (let j = 0; j < 4; j++) {
		const x = .41 + j * .13, h = z * (.071 - j * .002);
		tri([
			x,
			.049 * s,
			h
		], [
			x + .084,
			.066 * s,
			h
		], [
			x + .018,
			.079 * s,
			h
		], 10);
	}
}
function buildBody({ r, variant, body, shape, sword, ice, knife, detail, spin, round, stone, arrow }) {
	const pos = [], uvs = [];
	function tri(a, b, c, material) {
		pos.push(...a, ...b, ...c);
		uvs.push(material, 0, material, .5, material, 1);
	}
	function bar({ ax, bx, ay, by, az, bz, sides = 6, material = .65 }) {
		const offset = spin ? 0 : Math.PI / sides;
		const ring = (x, ry, rz, i) => {
			const a = i * Math.PI * 2 / sides + offset;
			return [
				x,
				Math.cos(a) * ry,
				Math.sin(a) * rz
			];
		};
		for (let i = 0; i < sides; i++) {
			const a = ring(ax, ay, az, i), b = ring(ax, ay, az, i + 1), c = ring(bx, by, bz, i), d = ring(bx, by, bz, i + 1);
			tri(a, b, c, material);
			tri(c, b, d, material);
			tri([
				ax,
				0,
				0
			], b, a, material * .46);
			tri([
				bx,
				0,
				0
			], c, d, material * .72);
		}
	}
	function petal(from, point, far, wide, intensity) {
		const a = [...from, -wide], b = [...point, 0], c = [...far, 0], d = [...from, wide];
		tri(a, b, c, intensity);
		tri(d, c, b, intensity);
		tri(d, b, a, intensity * .67);
		tri(a, c, d, intensity * .78);
	}
	if (sword) swordBody({
		variant,
		detail,
		r,
		tri,
		bar
	});
	else if (round) {
		const body = stone ? new T.IcosahedronGeometry(.348, detail ? 5 : 1) : new T.SphereGeometry(.31, detail ? 32 : 14, detail ? 22 : 9);
		const p = body.attributes.position;
		for (let i = 0; i < p.count; i++) {
			const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
			let s = stone ? 1 + .16 * Math.cos(17.27 * x + 3.1 * variant) * Math.sin(29 * y - 7 * z) + .091 * Math.cos(27 * z + 19 * x) : 1;
			if (shape === "drop") s = .9 + x * .91;
			p.setXYZ(i, x * (shape === "drop" ? 1.65 : 1), y * s, z * s);
		}
		body.computeVertexNormals();
		return body;
	} else if (spin) if (shape === "crescent") for (let i = 0; i < 20; i++) {
		const a = (i / 20 - .5) * Math.PI * 1.35, b = ((i + 1) / 20 - .5) * Math.PI * 1.35;
		const inner = (t) => [
			(Math.cos(t) - .42) * .28 - .073,
			Math.sin(t) * .43,
			0
		];
		const outer = (t) => [
			(Math.cos(t) - .42) * .54,
			Math.sin(t) * .54,
			0
		];
		tri(outer(a), outer(b), inner(a), .97);
		tri(inner(a), outer(b), inner(b), .82);
	}
	else {
		const n = shape === "star" ? body.variant === 13 ? 5 : body.variant === 28 ? 7 : 9 : 18;
		const tip = shape === "star" ? .57 : .44;
		const edge = (i, d, z = 0) => [
			Math.cos(i * Math.PI * 2 / n) * d,
			Math.sin(i * Math.PI * 2 / n) * d,
			z
		];
		for (let i = 0; i < n; ++i) {
			const a = edge(i, .18), b = edge(i + .5, tip), c = edge(i + 1, .18), d = edge(i + .64, .18, .116), e = edge(i + .64, .18, -.116);
			tri(a, b, d, .91);
			tri(a, e, b, .91);
			tri(c, d, b, .63);
			tri(c, b, e, .63);
			tri(a, c, d, .43);
			tri(a, e, c, .43);
		}
	}
	else if (arrow) fletch(body.head ?? (body.variant === 17 ? "bolt" : "hawk"), r.lod ?? 0, {
		tri,
		bar
	});
	else if (knife) {
		bar({
			ax: -.68,
			bx: -.24,
			ay: .058,
			by: .068,
			az: .058,
			bz: .068,
			sides: 8,
			material: .16
		});
		bar({
			ax: -.72,
			bx: -.63,
			ay: .092,
			by: .092,
			az: .092,
			bz: .092,
			sides: 8,
			material: .78
		});
		bar({
			ax: -.27,
			bx: -.18,
			ay: .27,
			by: .25,
			az: .081,
			bz: .055,
			sides: 8,
			material: .82
		});
		bar({
			ax: -.18,
			bx: .12,
			ay: .13,
			by: .162,
			az: .051,
			bz: .041,
			sides: 4,
			material: .63
		});
		bar({
			ax: .12,
			bx: .77,
			ay: .162,
			by: .001,
			az: .041,
			bz: .001,
			sides: 4,
			material: .88
		});
	} else if (ice) {
		bar({
			ax: -.68,
			bx: -.31,
			ay: .055,
			by: .23,
			az: .04,
			bz: .18,
			sides: 6,
			material: .47
		});
		bar({
			ax: -.31,
			bx: .94,
			ay: .23,
			by: .001,
			az: .18,
			bz: .001,
			sides: 6,
			material: .83
		});
		for (const sign of [-1, 1]) {
			petal([-.31, 0], [-.61, sign * .29], [.16, 0], .115, .62);
			petal([-.18, 0], [-.29, sign * .21], [.59, 0], .072, .96);
		}
	} else {
		const pale = shape === "dagger" || shape === "needle";
		const spike = shape === "spike" || shape === "shard" || shape === "thorn";
		const w = spike ? .256 : shape === "needle" ? .045 : pale ? .123 : .161;
		const len = pale ? .51 : spike ? .55 : .84;
		bar({
			ax: -len,
			bx: -.16,
			ay: .025,
			by: w,
			az: .025,
			bz: w * .7,
			sides: spike ? 6 : 4,
			material: .49
		});
		bar({
			ax: -.16,
			bx: len,
			ay: w,
			by: .002,
			az: w * .7,
			bz: .002,
			sides: spike ? 6 : 4,
			material: .76
		});
		if (!spike && shape !== "needle") {
			bar({
				ax: -.38,
				bx: -.24,
				ay: .069,
				by: .081,
				az: .069,
				bz: .081,
				sides: 8,
				material: .12
			});
			for (const sign of [-1, 1]) petal([-.18, 0], [-.34, sign * .29], [.2, 0], .079, .8);
		}
		if (shape === "thorn" || shape === "spike") for (let i = 0; i < 4; i++) {
			const sign = i % 2 ? 1 : -1;
			petal([-.29 + .085 * i, 0], [-.39 + .08 * i, sign * (.26 + .032 * i)], [.18, 0], .087, .86);
		}
	}
	const geo = new T.BufferGeometry();
	geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
	geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
	geo.computeVertexNormals();
	return geo;
}
//#endregion
//#region src/effects/collections/volleyMissile.js
function drawMissile(ctx) {
	const { r, variant, guide, body, shape, gates, sword, ice, knife, film, detail, spin, round, stone, arrow, point, part, toon, paint, natural } = ctx;
	const tip = sword ? variant === 12 ? 1.57 : variant === 20 ? 1.44 : 1.75 : arrow ? .75 : ice ? .94 : knife ? .77 : shape === "spear" || shape === "lance" ? .84 : .535;
	const missile = buildBody(ctx);
	if (point) missile.computeBoundingBox();
	const socketTip = point ? missile.boundingBox.max.x * (toon && !guide ? 1.13 : 1) : 0;
	part(missile, 1, `
    vec3 loc=travel(phase),dir=forward(phase);
    vec3 side=normalize(cross(dir,vec3(.0,.0,1.)));
    vec3 up=cross(side,dir);
    ${gates ? `
      vec3 launch=${guide ? "dir" : "actorTarget.w>.5?dir:normalize(vec3(-.69+.14*cos(angle),-.54,.67))"};
      float depart=smoothstep(.001,.27,phase);
      dir=normalize(mix(launch,dir,depart));
      loc+=launch*unit*.61*(1.-depart)*(1.-actorTarget.w);
      side=normalize(cross(dir,vec3(.0,.0,1.)));
      up=cross(side,dir);
    ` : ""}
    float tilt=clock*${spin ? "13.5" : stone ? "4.2" : point ? ".69" : "1.4"}+seq;
    ${sword ? "tilt=.12*sin(seq+clock*2.9);" : ""}
    float c=cos(tilt),s=sin(tilt);
    mat3 turn=${spin ? "mat3(vec3(c,s,0.),vec3(-s,c,0.),vec3(0.,0.,1.))" : "mat3(vec3(1.,0.,0.),vec3(0.,c,s),vec3(0.,-s,c))"};
    mat3 basis=mat3(dir,-side,up)*turn;
    float factor=unit*life*(1.+.19*charge)*${toon ? "1.25" : paint ? "1.12" : natural ? ".86" : "1."};
    ${gates ? "factor*=1.32;" : ""}
    vec3 local=position;
    ${arrow && body.variant === 17 ? "local.yz*=1.46;local.y+=.063*sin(9.*local.x+clock*5.)*(1.-actorTarget.w*smoothstep(.57,.75,local.x));" : ""}
    ${toon && !guide ? "local.xy*=vec2(1.13,1.);" : ""}
    ${point ? `
      if(actorTarget.w>.5){
        local.x-=${socketTip.toFixed(5)};
        factor*=.52+.48*smoothstep(.0,.32,phase);
      }${guide ? `else local.x-=${tip.toFixed(3)}*smoothstep(.15,.83,phase);` : ""}` : ""}
    vec3 P=loc+basis*local*factor;
    vLocal=position;vNormal=normalMatrix*basis*normal;
    vec4 mv=modelViewMatrix*vec4(P,1.);
    vEye=-mv.xyz;
    vis=life;
    ${point ? "if(actorTarget.w>.5&&dt<.18399)vis=0.;" : ""}
    gl_Position=projectionMatrix*mv;
  `, `
    vec3 V=normalize(vEye);
    vec3 N=normalize(vNormal);
    float facing=abs(dot(N,V));
    float spec=pow(max(0.,dot(N,normalize(vec3(-.25,.36,.91)))),28.);
    float edge=pow(1.-facing,2.);
    vec2 grid=(vLocal.xy+vec2(.4,.51)*vLocal.z)*6.1+variant;
    float light=dot(N,normalize(vec3(-.21,.71,.67)))*.5+.5;
    float ore=${detail ? "cloud(grid+clock*.31)" : "grain(grid)"};
    float grain2=${film ? "cloud(grid*5.+ore*1.7)" : paint ? "grain(vec2(grid.x,grid.y*5.))" : "grain(grid*3.)"};
    float line=exp(-abs(ore-.51)*34.);
    float intensity=.31+.44*light+.28*edge;
    ${round ? `
      float spinNoise=cloud(grid*.69+vec2(1.,.51)*clock+grain2*1.26);
      intensity=.28+.64*spinNoise+.28*line+.31*edge;
      ${stone ? "intensity=.03+.24*light+.54*line+.28*grain2+.31*edge;" : ""}
      ${shape === "shadow" ? "intensity=.084+.81*edge+.23*line;" : ""}
    ` : `intensity=.83*coord.x+.26*light+.33*edge+.23*grain2-.18;`}
    ${toon ? "intensity=mix(.18,.84,step(.49,light))+.11*step(.81,light);intensity=mix(intensity,.017,step(.79,edge));" : ""}
    ${paint ? "intensity=.76*intensity+.37*smoothstep(.35,.76,grain2);" : ""}
    col=heat(intensity+spec*.36)+c2*(spec*.42+edge*.25);
    ${ice ? `
      vec3 frostColor=mix(vec3(.012,.13,.52),vec3(.53,.87,1.),sat(light*.64+spec+line*.29));
      col=frostColor*(.26+coord.x*.79)+vec3(.17,.43,.84)*edge+col*.038;
    ` : ""}
    ${knife ? `
      vec3 metal=mix(vec3(.065,.13,.21),vec3(.87,.94,1.),light*light);
      col=vLocal.x<-.18?col*.49:metal+c2*(.11+.65*spec)+edge*.29;
    ` : ""}
    ${r.payload === "rock" ? `
      float fissure=smoothstep(.46,.93,line)*(.5+grain2);
      col=vec3(.031,.024,.021)+vec3(.14,.11,.08)*light+col*.12+c1*(fissure+.16*edge);
    ` : ""}
    ${sword ? `
      // The planes of the fuller, spine and cutting edge each reflect a
      // different band of a virtual studio sky. Use two-sided face normals
      // since the mirrored sections have opposite winding.
      vec3 n=dot(N,V)<0.?-N:N;
      vec3 R=reflect(-V,n);
      float mat=coord.x;
      float sunBand=pow(max(0.,dot(R,normalize(vec3(-.2,.53,.73)))),17.);
      float stripe=pow(.5+.5*cos(R.y*8.4+R.z*2.7+vLocal.x*1.1),5.);
      float brushed=grain(vec2(vLocal.x*19.,vLocal.y*361.+vLocal.z*46.));
      float sheen=sat(.21+.53*R.y+.27*R.z+.17*stripe+.36*sunBand+.09*brushed);
      float fire=pow(.5+.5*sin(vLocal.x*7.1-clock*6.8+vState.w*3.1),7.);
      float ridge=step(.0,vLocal.y);
      vec3 shade=mix(vec3(.016,.022,.038),vec3(.22,.31,.43),sheen);
      vec3 ivory=mix(vec3(.22,.26,.36),vec3(.81,.89,1.),sheen);
      vec3 yellow=mix(c1,c2,.19);
      vec3 gold=mix(c0*.33,yellow,.29+.57*sheen)+c2*(.22*stripe+.43*sunBand);
      vec3 gem=variant<15.?vec3(.17,.007,.5):variant<25.?vec3(.0,.28,.36):vec3(.59,.006,.052);
      if(mat<1.5)col=shade*.31;
      else if(mat<2.5)col=yellow*(1.16+.86*fire)+c2*.21;
      else if(mat<3.5)col=mix(gold*.66,shade,.43);
      else if(mat<4.5){
        col=mix(shade,ivory,.19+.52*ridge+.19*sheen);
        if(variant>25.)col=mix(shade*.72,col,.29);
        if(variant<15.)col=mix(col,gold,.19);
        col+=vec3(.11,.15,.22)*stripe+c2*sunBand*.38;
      }
      else if(mat<5.5)col=ivory*(.87+.28*(1.-ridge))+c2*(.14+.27*fire);
      else if(mat<6.5)col=gold*1.18;
      else if(mat<7.5)col=mix(c0*.28,gold,.32+.27*stripe);
      else if(mat<8.5)col=gem*(.26+2.42*sheen+1.6*fire)+vec3(.42,.63,1.)*pow(stripe,4.)*.52;
      else if(mat<9.5)col=mix(vec3(.012,.008,.013),c0*.27,brushed);
      else col=gold*.91+c2*(.11+.18*sheen);
      col+=c2*.17*pow(1.-facing,3.);
      ${toon ? "col=mix(vec3(.045,.018,.006),floor(col*5.+.42)*.2,step(.18,facing));" : ""}
      ${paint ? "col*=.73+.54*step(.48,sheen);" : ""}
    ` : ""}
    ${arrow ? `
      vec3 nn=faceforward(N,-V,N);
      vec3 reflection=reflect(-V,nn);
      float polish=pow(sat(.5+.5*reflection.y),6.)+.27*pow(sat(.5+.5*reflection.x),4.);
      float fibre=grain(vec2(vLocal.x*4.,vLocal.y*245.+vLocal.z*103.));
      vec3 shaft=mix(c0*.33,vec3(.19,.084,.036),fibre)*(.5+light);
      vec3 steel=mix(vec3(.048,.09,.16),vec3(.76,.87,.94),sat(light*.79+polish));
      steel+=c2*(.22+spec)*coord.x+edge*c1*.7;
      float gold=step(.73,coord.x);
      float feathers=1.-step(-.4,vLocal.x);
      col=mix(shaft,mix(steel,mix(c1,c2,.4)*(.74+light),feathers),step(.29,coord.x));
      col=mix(col,mix(c1,c2,.24+.46*light)*(1.+polish),gold);
      col+=c2*step(.91,coord.x)*(.23+.62*spec);
      ${body.variant === 17 ? "col=mix(c0*.28,c1,.23+edge*.69)+c2*(line+pow(facing,6.)*.92);" : ""}
    ` : ""}
    ${natural ? "col=mix(col,vec3(dot(col,vec3(.24,.68,.08))),.24)*.73;" : ""}
  `, { order: 5 });
}
//#endregion
//#region src/effects/collections/volleyTrails.js
function drawGates({ gates, part, toon, paint, natural }) {
	if (gates) part(new T.PlaneGeometry(1, 1), 1, `
      vec3 center=travel(0.);
      float load=(clock-start)/norm-.009*seq;
      float open=smoothstep(.0,.118,load)*(1.-smoothstep(.192,.416,dt));
      float radius=(1.34+.033*sin(clock*4.+seq))*unit*open;
      vec4 mv=modelViewMatrix*vec4(center,1.);
      mv.xy+=position.xy*2.*radius*length(modelViewMatrix[0].xyz);
      vis=open;
      gl_Position=projectionMatrix*mv;
    `, `
      float a=atan(p.y,p.x+.0001);
      float u=a/tau+.5;
      float s0=clock*1.31+vState.w*7.;
      vec2 m=vec2(cos(a+s0),sin(a+s0));
      float vort=cloud(m*4.+d*4.5+s0*.72);
      float volume=cloud(m*9.1+s0*1.62+vort*1.47+d*14.);
      float edge=d-.69+.042*(vort-.51);
      float field=1.-smoothstep(.54,.727,d);
      float rim=exp(-abs(edge)*93.);
      float flare=exp(-abs(edge)*13.);
      float rail=exp(-abs(d-.56)*145.)+exp(-abs(d-.77)*162.);
      float ticks=step(.84,fract(u*84.+s0*.74))*smoothstep(.57,.61,d)*(1.-smoothstep(.64,.67,d));
      float tooth=abs(fract(u*12.+s0*.13)-.5);
      float diamond=exp(-abs(.26*tooth+abs(d-.766)-.069)*133.);
      float swirl=exp(-abs(volume-.53)*18.)*field*smoothstep(.29,.64,d);
      float glyph=ticks*.34+rail*.45+.69*diamond;
      float heat0=rim+flare*vort*.87+glyph+swirl*.38;
      col=mix(vec3(.011,.003,.001),c0*.27,volume)+heat(.14+heat0)*heat0;
      alpha=sat(.87*field+flare*.55+glyph+.86*rim);
      ${toon ? `
        float rays=abs(fract(u*8.+s0*.16)-.5);
        float prism=step(abs(d-.83+.33*rays),.041);
        float edgeInk=step(abs(d-.57),.048);
        alpha=step(d,.612)+prism;
        col=heat(.068+prism*.76+edgeInk*.72+.11*step(.25,fract(6.*d+s0)));
      ` : paint ? `
        float brush=grain(vec2(u*19.,d*48.+s0))*.59+vort*.41;
        float sweep=step(abs(d-.64),.034+.18*brush);
        alpha=.74*field+.83*sweep;
        col=heat(.18+.19*vort+sweep*(.29+brush*.59));
      ` : natural ? `
        alpha=sat(.21*field+.71*flare+.42*swirl);
        col=heat(.21+.21*vort+.36*swirl+.47*flare);
      ` : ""}
    `, { order: 1 });
}
function drawTrail({ r, gates, film, detail, electric, arrow, point, density, part, toon, paint, natural }) {
	const trailCount = toon ? 2 : natural ? 2 : paint ? 4 : Math.max(3, Math.round(4 * density));
	part(new T.PlaneGeometry(1, 1, r.lod >= 2 ? 28 : detail ? 86 : 46, 1), trailCount, `
    float knot=uv.x;
    float previous=(dt-.184)/.515-knot*${toon ? ".43" : natural ? ".34" : paint ? ".632" : ".52"};
    float z=progress(previous);
    vec3 loc=travel(z),dir=forward(z);
    ${arrow ? "loc-=dir*unit*(.42+.96*smoothstep(.15,.83,z))*(1.-smoothstep(.62,.724,dt));" : ""}
    float rad=order0>0.?(.14+.09*hash(order0+seq)):.0;
    float theta=tau*order0/${trailCount}.+clock*5.+knot*10.+variant;
    float reach=sin(knot*3.141592);
    vec3 offs=vec3(.04*sin(theta*1.23),cos(theta),sin(theta));
    if(variant==17.){
      float branch=mod(order0,2.)*2.-1.;
      float fracture=hash(floor(knot*27.)+floor(clock*19.)+seq)-.5;
      loc.yz+=vec2(branch,.66*cos(theta))*reach*(.32+.22*fracture);
    }else if(variant==26.||variant==14.){
      loc.y-=reach*(.47+.28*sin(theta+seq));
      loc.z+=reach*sin(theta*.51)*.39;
    }else if(variant==12.||variant==20.||variant==29.){
      loc.yz+=unit*reach*offs.yz*(.22+.12*sin(21.*knot+seed));
    }else if(variant==0.||variant==1.){
      loc.y+=reach*(.14+.26*hash(floor(19.*knot)+seq+order0));
    }
    loc+=rad*unit*reach*offs*(.93+.26*chaos*sin(knot*14.-clock*4.));
    loc.xz+=wind*.068*knot*knot;
    loc.y+=knot*knot*.33*chaos*sin(4.5*clock+seq);
    ${electric ? "loc+=reach*(hash(floor(knot*33.)+seq+floor(clock*13.))-.5)*vec3(.14,.29,.2);" : ""}
    vec4 mv=modelViewMatrix*vec4(loc,1.);
    vec2 side=(modelViewMatrix*vec4(dir,.0)).yx*vec2(-1.,1.);
    side/=max(.001,length(side));
    float size=unit*(order0<.5?${point ? ".172" : ".331"}:.061)*(1.-knot*.93);
    ${arrow ? "size*=.66;" : ""}
    if(variant==17.)size*=1.68;
    if(variant==0.||variant==1.)size*=2.38*(.81+.38*sin(theta));
    if(variant==14.||variant==26.)size*=1.8;
    ${gates ? "size*=1.55;" : ""}
    ${paint ? "size*=1.53;" : toon ? "size*=1.32;" : natural ? "size*=.76;" : ""}
    mv.xy+=side*(uv.y*2.-1.)*size*length(modelViewMatrix[0].xyz);
    vis=smoothstep(-.02,.054,previous)*(1.-smoothstep(.95,1.05,previous))
      *(1.-smoothstep(.684,.91,dt))*(1.-smoothstep(.33,1.,knot));
    ${arrow ? "vis*=.63;" : ""}
    vState.w=order0;
    gl_Position=projectionMatrix*mv;
  `, `
    float f=coord.x;
    float q=abs(p.y);
    float flame=exp(-q*6.);
    ${film ? `
      float scroll=cloud(vec2(f*6.41-clock*3.7,p.y*2.7+variant));
      float eddy=cloud(vec2(f*12.7-clock*4.1,p.y*6.3+scroll*2.21*chaos));
      float dist=abs(p.y+.48*(scroll-.5)*chaos);
      float tip=exp(-dist*26.);
      float trail=exp(-dist*(3.+1.86*f));
      float incandescence=smoothstep(.21,.76,eddy)*(1.-smoothstep(.11,.96,q));
      float vein=exp(-abs(eddy-.53)*24.)*trail;
      float core=.53*trail+.42*vein+.39*tip+.51*incandescence;
      col=heat(core+.21+tip*.61);
      alpha=(core+.19*trail+tip*.69)*(.88+.21*scroll);
      if(vState.w>.5)alpha*=.61;
      if(variant==17.){
        float prong=exp(-19.*abs(dist-.31));
        col=mix(c1,c2,sat(prong+tip));alpha=(prong*.94+tip+trail*.22)*(.63+.77*scroll);
      }else if(variant==14.||variant==26.){
        col=mix(c0*.22,c1,smoothstep(.12,.87,dist));
        col+=c2*exp(-abs(dist-.58)*19.);
        alpha=(1.-smoothstep(.48,.97,dist))*smoothstep(.12,.56,eddy);
      }else if(variant==0.||variant==1.){
        col=mix(c0*.38,c1*1.32,scroll)+c2*pow(max(0.,eddy),4.);
        alpha*=.4+1.3*smoothstep(.29,.64,eddy);
      }
    ` : paint ? `
      float plumes=grain(vec2(f*6.6-clock*2.21,p.y*18.+variant));
      float brush=abs(p.y+(grain(vec2(f*6.-clock,p.y*.31))-.5)*.49);
      float dry=step(brush,.53+.4*plumes);
      float hot=smoothstep(.32,.68,plumes)*dry;
      col=heat(.23+.61*hot+.39*flame+.25*coord.y);
      alpha=dry*(.23+.6*plumes)+flame*.16;
    ` : toon ? `
      float line=step(q,.74);
      col=heat(.21+.41*step(q,.49)+.39*step(q,.16));
      alpha=line;
    ` : `
      float s=cloud(vec2(f*7.-clock,p.y*2.4));
      alpha=pow(max(0.,1.-q),1.41)*s*.86;
      col=heat(.46+flame*.31+.21*s);
    `}
  `, { order: 3 });
}
function drawCharge({ flight, guide, guard, film, detail, density, part, toon, paint, natural }) {
	part(new T.PlaneGeometry(1, 1), 3, `
    vec3 pos=travel(order0<.5?0.:order0<1.5?phase:1.);
    float radius=order0<.5?.71+charge:order0<1.5?.86:1.04+impact*1.95;
    radius*=unit*${natural ? ".71" : toon ? ".64" : "1."};
    vis=order0<.5?charge:order0<1.5?life*.71:step(.699,dt)*pow(1.-impact,2.1);
    ${guide ? "if(endData.w>.5&&order0>1.5)vis=0.;" : ""}
    vec4 mv=modelViewMatrix*vec4(pos,1.);
    mv.xy+=position.xy*2.*radius*length(modelViewMatrix[0].xyz);
    ${guard ? "if(order0>1.5)vis*=.54;" : ""}
    vState.x=order0;
    gl_Position=projectionMatrix*mv;
  `, `
    float halo=pow(max(.0,1.-d),3.);
    float rim=exp(-abs(d-.56)*135.);
    float flare=exp(-abs(p.y)*93.-abs(p.x)*4.);
    float spark=exp(-abs(p.x)*94.-abs(p.y)*7.);
    float pulse=exp(-d*11.);
    float contact=step(1.5,vState.x);
    float castPulse=1.-step(.5,vState.x);
    ${toon ? `
      float flash=step(abs(p.x*p.y)*12.+d,.65);
      alpha=.17*halo+flash*.72+step(abs(d-.55),.026)*(contact+castPulse);
      col=heat(.87);
    ` : `
      float a=atan(p.y,p.x+.00001);
      float rays=pow(grain(vec2(67.*sin(a),71.*cos(a))),5.)*contact*halo;
      float seal=rim*(.57+.39*sin(a*29.+clock*8.))*castPulse;
      alpha=(pulse*.89+halo*.37+seal*.62+rays+(.51*flare+.19*spark)*(castPulse+contact))*(1.-smoothstep(.86,1.,d));
      col=heat(.47+pulse*.78+.31*flare+.48*seal+.15*halo);
    `}
  `, {
		order: 4,
		additive: !toon
	});
	part(new T.PlaneGeometry(1, 1), 1, `
    vec3 center=travel(1.);
    float rad=unit*(.06+sqrt(impact)*1.61);
    vec4 mv=modelViewMatrix*vec4(center,1.);
    if(actorTarget.w<.5&&(${guide ? "false" : "formation>2.5&&formation<3.5||formation>.5&&formation<1.5"})){
      center.y=.088;
      center.xz+=position.xy*rad*2.;
      mv=modelViewMatrix*vec4(center,1.);
    }else{
      mv.xy+=position.xy*rad*2.*length(modelViewMatrix[0].xyz);
    }
    vis=smoothstep(.0,.08,impact)*(1.-smoothstep(.28,1.,impact));
    ${guard ? "vis*=.25;" : ""}
    gl_Position=projectionMatrix*mv;
  `, `
    float grain1=${detail ? "cloud(p*7.+variant+clock*.7)" : "grain(p*6.+clock)"};
    float off=abs(d-.77+(grain1-.5)*${toon ? ".012" : ".187"});
    float light=exp(-off*29.);
    col=heat(.29+.81*light+.31*grain1);
    alpha=${toon ? "step(off,.04)" : "(.62*light+smoothstep(.39,.73,grain1)*.34)*(1.-smoothstep(.71,.95,d))"};
  `, { order: 4 });
	const particleCount = Math.max(12, Math.round((film ? 126 : paint ? 64 : natural ? 76 : 32) * density * Math.min(1, 13 / flight.length)));
	part(new T.PlaneGeometry(1, 1), particleCount, `
    float k=seq*211.+order0;
    float a=hash(k+17.);
    float b=hash(k+7.);
    float c=hash(k+2.);
    float d=hash(k+47.);
    float yaw=tau*a;
    vec3 axis=normalize(vec3(cos(yaw),2.*b-1.,sin(yaw)));
    vec3 source;
    vec3 velocity;
    float size=.028+.044*pow(c,2.);
    if(order0<${(particleCount * .36).toFixed(2)}){
      float f=impact;
      velocity=axis*(.84+2.35*d);
      velocity.y+=.91;
      source=travel(1.)+unit*f*velocity;
      source.y-=unit*f*f*.98;
      source.xz+=.057*f*f*wind;
      vis=step(.699,dt)*(1.-smoothstep(.0,.97,f));
      ${guide ? "if(endData.w>.5)vis=0.;" : ""}
      size*=1.33;
    }else if(order0<${(particleCount * .5).toFixed(2)}){
      float f=sat((.227-dt)*4.);
      source=travel(0.)+unit*axis*f*(.4+1.23*d);
      velocity=-axis;
      vis=charge;
    }else{
      float trailAge=(.061+.43*a);
      float past=(dt-.184)/.515-trailAge;
      float prior=progress(past);
      source=travel(prior);
      velocity=source-travel(prior+.01);
      velocity=normalize(velocity+axis*.02);
      source+=unit*axis*(.09+trailAge*(.42+.7*d));
      source.xz+=.18*wind*trailAge;
      source.y+=trailAge*(1.27*d-.36);
      vis=smoothstep(-.025,.068,past)*(1.-smoothstep(.95,1.07,past))*(1.-smoothstep(.67,.92,dt));
      vis*=1.-trailAge*1.48;
    }
    vec4 mv=modelViewMatrix*vec4(source,1.);
    vec2 heading=(modelViewMatrix*vec4(velocity,0.)).xy;
    heading/=max(.01,length(heading));
    vec2 side=vec2(-heading.y,heading.x);
    float elongate=${toon ? "1." : paint ? "1.25+d*2.3" : "1.+d*d*3.61"};
    mv.xy+=(position.x*side+position.y*heading*elongate)*size*unit*length(modelViewMatrix[0].xyz)*${toon ? "1.63" : "1."};
    vState.x=c;
    gl_Position=projectionMatrix*mv;
  `, `
    float core=${toon ? "step(abs(p.x)+abs(p.y),.82)" : "exp(-4.51*p.x*p.x-3.1*p.y*p.y)"};
    alpha=core*1.19;
    col=heat(.51+.36*vState.x+.5*core);
  `, {
		order: 7,
		additive: !toon
	});
}
//#endregion
//#region src/effects/collections/volley.js
function volley(group, r) {
	const variant = Math.max(0, Math.min(29, Math.trunc(r.variant ?? 0)));
	const flight = shotPlan(r), guide = guided(r), guard = hasTarget(r);
	const chart = impulseChart(r, flight);
	const guardTick = guard ? makeField(group, r, chart) : null;
	const body = volleyBody(r), { shape } = body;
	const gates = blades(r), sword = gates && body.native, ice = r.payload === "icicle", knife = r.payload === "dagger";
	const film = r.style === "cinematic", detail = film || r.style === "natural";
	const spin = [
		"disk",
		"star",
		"crescent"
	].includes(shape), round = [
		"orb",
		"drop",
		"stone",
		"lava",
		"shadow"
	].includes(shape);
	const stone = shape === "stone" || shape === "lava", electric = variant === 10 || variant === 11;
	const arrow = !sword && (shape === "arrow" || shape === "bolt"), point = !spin && !round;
	const density = r.density ?? 1;
	const item = (u) => ({ value: u });
	const color = r.colors || [
		"#992300",
		"#ff901c",
		"#fff0ad"
	];
	const params = {
		clock: item(0),
		wind: item(new T.Vector2()),
		start: item(0),
		gap: item(0),
		number: item(1),
		formation: item(1),
		duration: item(3),
		chaos: item(r.turbulence ?? 1),
		variant: item(variant),
		seed: item((r.seed || r.id || 1001) * .61803 % 29),
		c0: item(new T.Color(color[0])),
		c1: item(new T.Color(color[1])),
		c2: item(new T.Color(color[2]))
	};
	const toon = r.style === "toon", paint = r.style === "stylized", natural = r.style === "natural";
	const shaders = volleyShaders(r, {
		guide,
		gates,
		film
	});
	const { layers, part } = volleyBatch(group, params, {
		guide,
		gates,
		chart,
		flight
	}, shaders);
	const ctx = {
		r,
		variant,
		guide,
		body,
		shape,
		gates,
		sword,
		ice,
		knife,
		film,
		detail,
		spin,
		round,
		stone,
		arrow,
		point,
		part,
		toon,
		paint,
		natural,
		electric,
		density,
		flight,
		guard
	};
	drawMissile(ctx);
	drawGates(ctx);
	drawTrail(ctx);
	drawCharge(ctx);
	compression(part, r, {
		guard,
		gates
	});
	const patterns = [
		"fan",
		"line",
		"helix",
		"rain",
		"swarm",
		"orbit"
	];
	return (time, wx = 0, wz = 0) => {
		const n = Math.max(1, Math.min(24, Math.round(r.count || 1)));
		const length = Math.max(.16, r.duration || 3);
		const interval = Math.min(.25, Math.max(0, r.interval || 0));
		guardTick?.(time);
		params.number.value = n;
		params.gap.value = interval;
		params.clock.value = time;
		params.duration.value = length;
		params.formation.value = Math.max(0, patterns.indexOf(r.pattern));
		params.wind.value.set(wx, wz);
		for (const [mesh, per] of layers) {
			mesh.visible = time >= 0 && time < length && (!mesh.userData.afterContact || time >= flight[0].hit);
			mesh.geometry.instanceCount = n * per;
		}
	};
}
//#endregion
export { volley };
