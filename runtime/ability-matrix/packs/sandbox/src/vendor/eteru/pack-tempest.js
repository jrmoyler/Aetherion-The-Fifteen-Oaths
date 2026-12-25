/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { t as biome } from "./biome.js";
import * as T from "three";
//#region src/packs/tempest/index.js
function tempest(group, r) {
	const step = biome(group, r, { mode: 1 }), angle = (r.tilt || 0) * Math.PI / 180;
	const uniforms = {
		seconds: { value: 0 },
		phase: { value: 0 },
		hold: { value: r.loop ? 1 : 0 },
		wind: { value: new T.Vector2() },
		course: { value: new T.Vector2(Math.cos(angle), Math.sin(angle)) },
		dye: { value: new T.Color(r.colors[1]) },
		hot: { value: new T.Color(r.colors[2]) },
		grain: { value: (r.seed ?? r.id) % 139 * .034 },
		style: { value: [
			"cinematic",
			"natural",
			"stylized",
			"toon"
		].indexOf(r.style) }
	};
	const material = fxMaterial({
		uniforms,
		transparent: true,
		depthWrite: false,
		blending: r.style === "toon" ? T.NormalBlending : T.AdditiveBlending,
		fragmentChunks: ["hash21_b"],
		vertex: `
      uniform vec2 wind,course;
      uniform float phase,seconds,hold;
      varying vec2 q;
      varying float heat,power;
      void main(){
        float p=hold>.5?.34+.087*sin(phase*6.283185):phase;
        power=smoothstep(.01,.32,p)*(1.-smoothstep(.48,.75,p));
        heat=smoothstep(.14,.43,p);
        float eject=smoothstep(.43,.71,p);
        float ignition=(p-.43)*21.;
        float radius=.17+power*(1.08+.093*sin(seconds*10.))+.98*exp(-ignition*ignition);
        vec3 point=vec3(course.x*2.7*eject,2.46+course.y*2.16*eject,.29);
        point.xz+=wind*(.022+.086*eject*eject);
        point.y+=.21*sin(eject*3.14159);
        vec4 mv=modelViewMatrix*vec4(point,1.);
        mv.xy+=position.xy*radius*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*mv;
        q=position.xy;
      }`,
		fragment: `
      varying vec2 q;
      varying float heat,power;
      uniform vec3 hot,dye;
      uniform float seconds,style,grain;
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){
        float d=length(q);
        if(d>1.||power<.003)discard;
        float t=seconds*1.86;
        float depth=sqrt(max(0.,1.-d*d));
        float spin=grain+.84*depth+.31*t;
        vec2 p=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*q*4.;
        p+=.26*depth*vec2(sin(t+grain),cos(t-grain));
        float a=n(p+vec2(t,-t*.21));
        float b=n(p*2.34+a*3.1-vec2(0.,t));
        float c=${(r.lod | 0) < 2 ? "n(p*5.31+b*-2.4+vec2(t,0.))" : ".5*a+.5*b"};
        float mist=1.-smoothstep(.19,.97,abs(.43-d)+.41*(1.-c));
        float curl=sin(41.*d+9.*a-3.1*t+4.*b);
        float f=d+.19*(a-.5)+.07*(b-.5)+.038*(c-.5);
        float glow=exp(-4.3*d)*(1.+a+b+c)*power;
        float rim=exp(-abs(f-.39+.14*heat)*36.);
        float core=(1.-smoothstep(.025,.24,f))*heat;
        float arc=pow(.5+.5*curl,9.)*mist*(1.-smoothstep(.2,.72,d));
        float halo=pow(max(0.,1.-abs(q.y)*22.),8.)*heat;
        vec3 color=dye*(glow*1.14+.24*mist)+hot*(rim*.91+.36*glow+arc*.49)+vec3(3.31*core+halo);
        if(style==1.)color*=.77;
        float opacity=(1.-smoothstep(.68,1.,d))*power;
        if(style>1.5){
          color=f>.32?dye*.62:f>.16?hot:vec3(1.);
          opacity*=1.-smoothstep(.39,.445,f);
        }
        gl_FragColor=vec4(color,opacity);
      }`
	});
	const core = new T.Mesh(new T.PlaneGeometry(2, 2), material);
	core.renderOrder = 8;
	core.frustumCulled = false;
	core.name = "Tempest · kernel";
	group.add(core);
	return (time, wx = 0, wz = 0) => {
		step(time, wx, wz);
		uniforms.wind.value.set(wx, wz);
		uniforms.phase.value = r.loop ? time / r.duration % 1 : time / r.duration;
		uniforms.seconds.value = time;
	};
}
//#endregion
//#region src/packs/tempest/runtime.js
var runtime_default = definePackRuntime({
	key: "tempest",
	kinds: [defineRuntime({
		kind: "tempest",
		render: tempest,
		camera: { rig: "elemental" }
	})]
});
//#endregion
export { runtime_default as default };
