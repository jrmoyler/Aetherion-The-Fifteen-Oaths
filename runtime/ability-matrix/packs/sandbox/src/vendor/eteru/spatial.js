/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { N as unit, r as fxMaterial } from "./material.js";
import { a as lcgStep, n as jumpGenerator, r as lcg } from "./rng.js";
import { i as instancedPlane, n as instancedFromOwned } from "./instanced.js";
import "./geometry.js";
import * as T from "three";
//#region src/effects/volumeNoise.js
function volumeBytes(source) {
	const data = new Uint8Array(256 * 256 * 2);
	const nextByte = typeof source === "function" ? source : null;
	let state = nextByte ? 0 : source | 0;
	for (let y = 0; y < 256; y++) {
		const red = y * 512, green = (y - 17 & 255) * 512 + 1;
		for (let x = 0; x < 256; x++) {
			const byte = nextByte ? nextByte() : (state = lcgStep(state)) >>> 24;
			data[red + 2 * x] = data[green + 2 * (x - 37 & 255)] = byte;
		}
	}
	return data;
}
function volumeMap(data) {
	const map = new T.DataTexture(data, 256, 256, T.RGFormat);
	map.magFilter = map.minFilter = T.LinearFilter;
	map.wrapS = map.wrapT = T.RepeatWrapping;
	map.needsUpdate = true;
	return map;
}
function seededVolume(seed) {
	return {
		noise: volumeMap(volumeBytes(seed)),
		random: jumpGenerator(seed, 16)
	};
}
//#endregion
//#region src/effects/collections/spatial.js
function voxelNoise(random) {
	return volumeMap(volumeBytes(() => random() * 256));
}
const sampleVolume = `
  float slab(sampler2D source,vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec2 samplePair=texture2D(source,(i.xy+f.xy+i.z*vec2(37.,17.)+.5)/256.).rg;
    return mix(samplePair.x,samplePair.y,f.z);
  }
  float billow(sampler2D source,vec3 p){
    const mat3 shear=mat3(.00,.8,.60,-.8,.36,-.48,-.60,-.48,.64);
    vec3 tilted=shear*p*2.15+11.7;
    return .57*slab(source,p)+.29*slab(source,tilted)+.14*slab(source,shear*tilted*2.17);
  }
`;
function contactVolume(group, r, events, atlas, { cataclysm: cat = false } = {}) {
	if (!events.length) return;
	const lod = Math.max(0, Math.min(3, r.lod | 0));
	const taps = r.quality === "eco" || r.style === "toon" || r.style === "stylized" ? 5 : [
		13,
		10,
		7,
		5
	][lod];
	const hot = r.element === "Fire", chill = [
		"Ice",
		"Water",
		"Air"
	].includes(r.element);
	const voidCore = ["Shadow", "Cosmos"].includes(r.element);
	const dust = ["Metal", "Earth"].includes(r.element) && !cat;
	const geo = instancedFromOwned(new T.PlaneGeometry(2, 2));
	const attr = (name, fn) => geo.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(events.flatMap(fn)), 4));
	attr("eventAt", ({ point, at }) => [...point, at]);
	attr("pulse", ({ power, ground }, i) => [
		Math.sqrt(power),
		ground ? 1 : 0,
		((r.seed || r.id) + i * 31.7) % 73,
		cat ? .32 : ground ? .38 : .235
	]);
	geo.instanceCount = events.length;
	const slot = (value) => ({ value });
	const [ink, mid, tip] = r.colors.map((c) => slot(new T.Color(c)));
	const uniforms = {
		ink,
		mid,
		tip,
		atlas: slot(atlas),
		phase: slot(0),
		wind: slot(new T.Vector2()),
		curl: slot(r.turbulence ?? 1)
	};
	const base = `
    varying vec3 observer,through;
    varying vec4 state;
    uniform vec2 wind;
    uniform float phase,curl;
  `;
	const shader = fxMaterial({
		transparent: true,
		depthWrite: false,
		uniforms,
		vertex: base + `
      attribute vec4 eventAt,pulse;
      void main(){
        float age=(phase-eventAt.w)/pulse.w;
        if(age<=.0||age>=1.){
          gl_Position=vec4(3.,3.,1.,1.);
          return;
        }
        float travel=1.-exp(-4.2*age);
        float extent=pulse.x*(.12+travel)*${cat ? "4.46" : "2.82"};
        vec3 o=eventAt.xyz;
        o.xz+=wind*(.044+.19*age)*age*age;
        o.y+=extent*(.14*age+.11*pulse.y);
        vec4 mv=modelViewMatrix*vec4(o,1.);
        float scale=length(modelViewMatrix[0].xyz);
        vec3 offset=vec3(position.xy*extent*scale,0.);
        mat3 toLocal=transpose(mat3(modelViewMatrix))/scale;
        float compensation=min(1.59,1.+.82*pow(scale*extent/max(.01,length(mv.xyz)),2.));
        mv.xyz+=compensation*offset;
        observer=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        observer=(observer-o)/extent;
        through=toLocal*mv.xyz;
        state=vec4(age,pulse.y,pulse.z,o.y/extent);
        gl_Position=projectionMatrix*mv;
      }`,
		fragmentShader: base + sampleVolume + `
      uniform vec3 ink,mid,tip;
      uniform sampler2D atlas;
      ${unit}
      void main(){
        float age=state.x,earth=state.y;
        vec3 ray=normalize(through);
        // Intersect in characteristic radii. Avoid far-camera cancellation
        // by measuring the closest point instead of subtracting squared terms.
        vec3 radii=vec3(.99,mix(.92,.69+.26*age,earth),.99);
        vec3 ro=observer/radii,rd=normalize(ray/radii);
        float centre=-dot(ro,rd);
        vec3 closest=ro+rd*centre;
        float bound=1.-dot(closest,closest);
        if(bound<=0.)discard;
        float span=sqrt(bound);
        float first=max(-span,-centre);
        float last=span;
        float floorY=-state.w/radii.y;
        if(rd.y>.00001)first=max(first,(floorY-closest.y)/rd.y);
        if(rd.y<-.00001)last=min(last,(floorY-closest.y)/rd.y);
        if(last<=first)discard;
        float stepSize=(last-first)/float(${taps});
        float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        float t=first+stepSize*(.18+.64*dither);
        float fuel=exp(-age*${hot ? "3.15" : dust ? "6.5" : "4.25"});
        float flowScale=2.84+age*.82;
        vec3 shift=vec3(state.z,-age*2.96,age*.36);
        float shellPower=pow(max(.0,1.-age),3.);
        vec3 total=vec3(0.);
        float trans=1.;
        for(int i=0;i<${taps};i++,t+=stepSize){
          vec3 q=closest+rd*t;
          float d=length(q);
          vec3 advect=q*flowScale+shift;
          vec2 crossSection=vec2(length(q.xz)-.61,q.y-.077*earth);
          float toroid=length(crossSection);
          float f=slab(atlas,advect*.91);
          vec3 eddy=q*(f-.5)*curl;
          float high=${taps > 6 ? "billow(atlas,advect+eddy*2.72)" : "slab(atlas,advect*1.53+eddy*2.72)"};
          float n=.46*f+.54*high;
          float chips=slab(atlas,advect*2.19+.67*eddy);
          n+=.21*(chips-.5);
          float rim=.59+.89*(n-.5)-d;
          float front=.19+(n-.5)*.69-toroid;
          float mask=max(rim,mix(-.29,front,earth));
          float mass=smoothstep(-.116,.165,mask)*(1.-smoothstep(.73,1.,d));
          float fire=unit((1.04-.93*d+1.67*(n-.51))*fuel);
          float shell=exp(-abs(mask-.027)*26.)*unit(n+.14);
          float density=(.61+.82*chips)*mass*${dust ? "3.2" : "2.52"}+shell*.79;
          float alpha=1.-exp(-density*stepSize);
          float light=unit(.41-.41*q.x+.46*q.y+(n-.5)*.92);
          vec3 smoke=${dust ? "mix(vec3(.045,.033,.026),vec3(.334,.261,.181),light)" : chill ? "mix(mid*.31,tip*.67,light)" : "mix(ink*.28,mid*.31,light)"};
          vec3 scatter=smoke*(.46+.76*light)+tip*(.048+.34*shell)*light*light;
          vec3 burn=mix(mid,tip,smoothstep(.23,.66,fire))*fire*(1.12+3.6*fire+2.6*shell);
          burn+=mid*shell*shellPower*chips*2.7;
          ${voidCore ? "burn*=smoothstep(.19,.62,d);scatter*=.24+shell;" : ""}
          ${chill ? "burn+=tip*shell*.34;" : ""}
          total+=trans*alpha*(scatter+burn);
          trans*=1.-alpha;
        }
        float opacity=(1.-trans)*smoothstep(0.,.048,age)*(1.-smoothstep(.33,1.,age));
        if(opacity<.002)discard;
        vec3 col=total/max(.0001,1.-trans);
        ${r.style === "toon" ? "col=floor(col*5.+.45)/5.;" : ""}
        gl_FragColor=vec4(col,opacity*${r.style === "natural" ? ".59" : cat ? ".92" : ".82"});
      }`
	});
	const volume = new T.Mesh(geo, shader);
	volume.name = "Impact front · volume";
	volume.frustumCulled = false;
	volume.renderOrder = 5;
	group.add(volume);
	const debris = ejecta(group, r, events, uniforms, lod, cat);
	return (p, wx, wz) => {
		volume.visible = false;
		for (let i = 0; i < events.length; i++) {
			const { at, ground } = events[i];
			if (p > at && p < at + (cat ? .32 : ground ? .38 : .235)) {
				volume.visible = true;
				break;
			}
		}
		debris.visible = volume.visible;
		uniforms.phase.value = p;
		uniforms.wind.value.set(wx, wz);
	};
}
function ejecta(group, r, events, uniforms, lod, cat) {
	const n = Math.max(9, Math.round((cat ? 196 : 74) * Math.sqrt(r.density ?? 1) * (r.quality === "eco" ? .49 : 1)));
	const counts = events.map((e) => Math.ceil(n * (.43 + .4 * e.power)));
	const size = 4 * counts.reduce((sum, k) => sum + k, 0);
	const starts = new Float32Array(size), params = new Float32Array(size), random = new Float32Array(size);
	const rand = lcg(r.seed);
	let j = 0;
	for (let event = 0; event < events.length; event++) {
		const { point, at, power, ground } = events[event];
		const strength = Math.sqrt(power), span = cat ? .32 : ground ? .38 : .235;
		for (let i = 0; i < counts[event]; i++, j += 4) {
			starts[j] = point[0];
			starts[j + 1] = point[1];
			starts[j + 2] = point[2];
			starts[j + 3] = at;
			params[j] = strength;
			params[j + 1] = ground ? 1 : 0;
			params[j + 2] = span * (.61 + rand() * .39);
			params[j + 3] = i * 2.39996;
			random[j] = rand();
			random[j + 1] = rand();
			random[j + 2] = rand();
			random[j + 3] = rand();
		}
	}
	const geo = instancedPlane({
		segX: [
			18,
			13,
			9,
			5
		][lod],
		segY: 1,
		count: starts.length / 4,
		attributes: {
			eventAt: [starts, 4],
			pulse: [params, 4],
			scatter: [random, 4]
		}
	});
	const shader = fxMaterial({
		uniforms,
		transparent: true,
		side: T.DoubleSide,
		depthWrite: false,
		forceSinglePass: true,
		blending: T.AdditiveBlending,
		vertex: `
      attribute vec4 eventAt,pulse,scatter;
      uniform float phase,curl;
      uniform vec2 wind;
      varying vec4 traceData;
      void main(){
        float age=(phase-eventAt.w)/pulse.z-scatter.x*.094;
        if(age<.0||age>1.){
          gl_Position=vec4(3.,3.,1.,1.);
          return;
        }
        float tail=pow(scatter.z,4.);
        float d=max(.0,age-uv.x*(.031+.24*tail));
        float a=pulse.w+1.54*scatter.w;
        float slope=mix(-.83+1.77*scatter.y,.06+.93*scatter.y*scatter.y,pulse.y);
        vec3 axis=vec3(cos(a),0.,sin(a))*sqrt(max(.0,1.-slope*slope));
        axis.y=slope;
        float impulse=${cat ? "7.82" : "4.66"}*pulse.x*(.47+.61*scatter.x);
        float force=exp(-2.87*d);
        float drop=${cat ? "5.83" : "3.12"}*(.41+.76*scatter.x);
        vec3 p=eventAt.xyz+axis*impulse*(1.-force);
        p.y-=drop*d*d;
        p.xz+=wind*(.19+.52*scatter.y)*d*d;
        float wobble=sin(7.*d+scatter.w*13.);
        p.xz+=vec2(axis.z,-axis.x)*curl*.44*wobble*d;
        vec3 velocity=axis*(impulse*2.87*force);
        velocity.y-=2.*d*drop;
        vec2 screen=(mat3(modelViewMatrix)*velocity).xy;
        vec2 across=vec2(-screen.y,screen.x)/max(.0001,length(screen));
        float width=(.012+.033*scatter.w*scatter.w)*(1.-age*.71)*(1.12-.76*uv.x);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        mv.xy+=across*width*position.y*length(modelViewMatrix[0].xyz);
        float envelope=smoothstep(.01,.08,age)*(1.-smoothstep(.16,1.,age))*smoothstep(-.04,.077,p.y);
        traceData=vec4(position.y,uv.x,scatter.w,envelope);
        gl_Position=projectionMatrix*mv;
      }`,
		fragment: `
      uniform vec3 mid,tip;
      varying vec4 traceData;
      void main(){
        float s=traceData.y;
        float width=abs(traceData.x);
        float coverage=.21/(.21+.53*fwidth(width));
        float centre=exp(-width*width*11.);
        float core=(centre*.79+.21*exp(-width*width*3.))*coverage;
        float alpha=core*traceData.w*(1.-smoothstep(.0,.97,s));
        vec3 col=mix(mid,tip,smoothstep(.19,.89,traceData.z+.28*centre)*(1.-s));
        gl_FragColor=vec4(col*(.98+1.58*centre),alpha);
      }`
	});
	const mesh = new T.Mesh(geo, shader);
	mesh.name = "Odpryski · smugi balistyczne";
	mesh.frustumCulled = false;
	mesh.renderOrder = 9;
	group.add(mesh);
	return mesh;
}
//#endregion
export { volumeBytes as a, seededVolume as i, sampleVolume as n, volumeMap as o, voxelNoise as r, contactVolume as t };
