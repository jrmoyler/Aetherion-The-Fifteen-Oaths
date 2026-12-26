/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import { c as defineRuntime, s as definePackRuntime } from "./registry.js";
import { n as psycheScore, t as psycheCatalog } from "./catalog10.js";
import { n as instancedFromOwned } from "./instanced.js";
import { t as frontier } from "./frontier.js";
import * as T from "three";
//#region src/packs/psyche/index.js
function psyche(group, r) {
	const typhoon = Boolean(r.typhoon) || r.variant === 72;
	const step = frontier(group, r, (idx, tools) => psycheScore(typhoon ? "j4 K13 c49" : r.script || psycheCatalog()[idx].script, tools), { psy: true });
	if (!typhoon) return step;
	const uniform = {
		p: { value: 0 },
		gust: { value: new T.Vector2() },
		tint: { value: new T.Color(r.colors[1]) },
		rim: { value: new T.Color(r.colors[2]) },
		mode: { value: [
			"cinematic",
			"natural",
			"stylized",
			"toon"
		].indexOf(r.style) }
	};
	const lod = Math.min(3, r.lod | 0);
	function batch(g, n, vert, frag, solid) {
		const geometry = instancedFromOwned(g, n, { layer: [Float32Array.from({ length: n }, (_, i) => i), 1] });
		const base = `
      uniform vec3 tint,rim;
      uniform float p,mode;
      uniform vec2 gust;
      varying vec4 v;
    `;
		const mesh = new T.Mesh(geometry, fxMaterial({
			uniforms: uniform,
			transparent: true,
			side: T.DoubleSide,
			forceSinglePass: true,
			depthWrite: solid,
			blending: solid ? T.NormalBlending : T.AdditiveBlending,
			chunks: ["hash11_psyche"],
			vertex: base + "attribute float layer;" + vert,
			fragment: base + frag.replace("DONE", "")
		}));
		mesh.frustumCulled = false;
		mesh.renderOrder = solid ? 6 : 9;
		group.add(mesh);
	}
	batch(new T.PlaneGeometry(2, 2, [
		92,
		68,
		46,
		26
	][lod], 1), [
		43,
		31,
		24,
		16
	][lod], `
    void main(){
      float f=uv.x,k=hash(layer),s=position.y;
      float grow=smoothstep(.04,.44,p)*(1.-smoothstep(.65,.94,p));
      float a=layer*2.39+f*10.51-17.*p;
      float height=fract(layer*.163+p*.27);
      float y=(.11+3.1*height+1.86*f+.24*sin(a*2.+layer))*grow;
      float r=(.57+.56*k+1.61*pow(y*.19,2.1))*grow;
      float bend=.28*sin(y*1.41+p*4.)+.022*y*gust.x;
      vec3 q=vec3(r*cos(a)+bend,.12+y,r*sin(a));
      q.y+=s*(.035+.31*k*k)*sin(f*3.14159);
      q.xz+=gust*.021*y;
      v=vec4(f,s,k, grow*sin(height*3.14159));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
    }`, `
    void main(){
      float edge=abs(v.y);
      float noise=.51+.49*sin(52.*v.x+sin(11.*v.x+12.*p)*8.+v.z*38.);
      float stripe=exp(-19.*abs(edge-.63));
      float a=(.21-.2*edge+stripe*.59)*v.w*sin(v.x*3.14159);
      if(mode==3.)a=step(.16,a)*.57;
      vec3 c=mix(tint,rim,.15+stripe*.47);
      gl_FragColor=vec4(c,a*(.54+.51*noise));DONE
    }`, false);
	batch(new T.OctahedronGeometry(1, 0), [
		135,
		95,
		64,
		34
	][lod], `
    void main(){
      float age=fract(layer*.457+p*1.61);
      float a=layer*2.39+11.*age-22.*p;
      float grow=smoothstep(.11,.36,p)*(1.-smoothstep(.67,.96,p));
      float y=4.8*age*grow;
      float radius=(.81+1.3*hash(layer)+.91*age)*grow;
      vec3 q=vec3(radius*cos(a),y+.09,radius*sin(a));
      q.xz+=gust*.17*age;
      float size=(.039+.142*pow(hash(layer+.25),4.))*sin(age*3.14)*grow;
      vec3 rock=position*vec3(1.,.51,1.96)*size;
      rock.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*rock.xz;
      q+=rock;
      v=vec4((modelViewMatrix*vec4(q,1.)).xyz,grow);
      gl_Position=projectionMatrix*vec4(v.xyz,1.);
    }`, `
    void main(){
      vec3 n=normalize(cross(dFdx(v.xyz),dFdy(v.xyz)));
      float gleam=max(0.,dot(n,normalize(vec3(-.6,.8,.2))));
      gl_FragColor=vec4(vec3(.021,.036,.048)+tint*.19*gleam+rim*pow(gleam,5.),v.w);DONE
    }`, true);
	return (time, wx = 0, wz = 0) => {
		step(time, wx, wz);
		uniform.p.value = time / r.duration;
		uniform.gust.value.set(wx, wz);
	};
}
//#endregion
//#region src/packs/psyche/runtime.js
var runtime_default = definePackRuntime({
	key: "psyche",
	kinds: [defineRuntime({
		kind: "psyche",
		render: psyche,
		camera: { rig: "force" }
	})]
});
//#endregion
export { runtime_default as default };
