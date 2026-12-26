/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import * as T from "three";
//#region src/shared/sculpt.js
const noise = `
  float hash3(vec3 p){
    p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float rock(vec3 p){
    vec3 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    vec3 d=vec3(1.,0.,0.);
    return mix(mix(mix(hash3(a),hash3(a+d.xyy),f.x),mix(hash3(a+d.yxy),hash3(a+d.xxy),f.x),f.y),
               mix(mix(hash3(a+d.yyx),hash3(a+d.xyx),f.x),mix(hash3(a+d.yxx),hash3(a+1.),f.x),f.y),f.z);
  }
`;
function sculpt(root, r) {
	const [low, mid, hot] = r.colors.map((x) => new T.Color(x));
	const fine = r.lod < 2 && r.quality !== "eco";
	const state = {
		time: { value: 0 },
		fade: { value: 1 },
		low: { value: low },
		mid: { value: mid },
		hot: { value: hot },
		grain: { value: r.turbulence ?? 1 },
		salt: { value: r.seed % 127 * .123 }
	};
	const finishes = /* @__PURE__ */ new Map();
	function material(type) {
		if (finishes.has(type)) return finishes.get(type);
		const glow = type === "glow", shadow = type === "shadow", plane = glow || shadow;
		const mat = fxMaterial({
			uniforms: state,
			transparent: true,
			side: T.DoubleSide,
			forceSinglePass: true,
			depthWrite: !plane,
			blending: glow ? T.AdditiveBlending : T.NormalBlending,
			vertex: `
      varying vec3 pos,norm,eye;
      void main(){
        vec3 n=normal;
        vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          mat3 m=mat3(instanceMatrix);
          n=m*(n/max(vec3(.0000001),vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
          p=instanceMatrix*p;
        #endif
        vec4 v=modelViewMatrix*p;
        pos=position;norm=normalMatrix*n;eye=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
			fragment: `
      varying vec3 pos,norm,eye;
      uniform float time,fade,grain,salt;
      uniform vec3 low,mid,hot;
      ${noise}
      void main(){
        vec3 p=pos*3.1+salt;
        float a=fade;
        vec3 col;
        ${plane ? `
          float d=length(pos.xy)*2.;
          float v=smoothstep(0.,1.,1.-d);
          ${shadow ? "col=vec3(.002,.003,.006);a*=v*.86;" : "col=mix(mid,hot,v*v*v);a*=v*v*.68;"}
        ` : `
          vec3 n=normalize(norm)*(gl_FrontFacing?1.:-1.),v=normalize(eye);
          float broad=rock(p*2.);
          float grit=${fine ? "rock(p*18.)" : "broad"};
          n=normalize(n+vec3(broad-.5,grit-.5,broad-grit)*grain*.136);
          vec3 l=normalize(vec3(-.51,.79,.43));
          float diffuse=max(0.,dot(n,l));
          float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
          float spec=pow(max(0.,dot(n,normalize(l+v))),34.);
          float stripe=reflect(-v,n).y;
          float env=exp(-abs(stripe-.29)*9.)+.52*exp(-abs(stripe+.54)*19.);
          float ao=.74+.25*broad+.13*grit;
          ${type === "bronze" || type === "dark" ? `
            vec3 alloy=mix(vec3(.64,.28,.062),mid,.24);
            col=(alloy*(.048+.74*diffuse+env*.86)+hot*(spec*1.52+.22*rim))*ao;
            ${type === "dark" ? "col*=vec3(.21,.32,.49);" : ""}
          ` : type === "light" ? `
            col=mix(mid,hot,.31+.57*diffuse+.1*grit)*(.91+rim*.65+spec);
          ` : type === "jewel" ? `
            col=low*.46+mid*(.14+diffuse*.39+env*.58)+hot*(rim*.67+spec*1.7);
          ` : `
            float f=rock(p*1.31+grain*(broad-.5)+time*.14)+.13*(grit-.5);
            float seam=1.-smoothstep(.004,.068,abs(f-.51));
            float heat=${type === "plasma" ? "smoothstep(.21,.81,f)*.8+seam*.55" : "seam*seam*.87"};
            col=mix(vec3(.015,.011,.019),low,.35)*(.44+diffuse*1.5)*ao;
            col+=mid*(heat+.27*rim+.1*diffuse)+hot*(spec*.42+heat*heat*.49+.21*rim);
          `}
        `}
        if(a<.003)discard;
        gl_FragColor=vec4(col,a);
      }`
		});
		finishes.set(type, mat);
		return mat;
	}
	function put(parent, obj, type) {
		obj.renderOrder = type === "shadow" ? 0 : type === "glow" ? 8 : 2;
		parent.add(obj);
		return obj;
	}
	function mesh(parent, geo, type, y = 0) {
		const obj = put(parent, new T.Mesh(geo, material(type)), type);
		obj.position.y = y;
		return obj;
	}
	function batch(geo, type, count, parent = root) {
		const o = put(parent, new T.InstancedMesh(geo, material(type), count), type);
		o.frustumCulled = false;
		const position = new T.Vector3(), scale = new T.Vector3(), angles = new T.Euler();
		const rotation = new T.Quaternion(), matrix = new T.Matrix4();
		const range = {
			start: 0,
			count: 0
		};
		o.instanceMatrix.setUsage(T.DynamicDrawUsage);
		return {
			begin() {
				o.count = 0;
				range.count = 0;
				o.instanceMatrix.clearUpdateRanges();
			},
			add(x, y, z, w, h = w, d = w, rx = 0, ry = 0, rz = 0) {
				if (w <= 1e-5 || h <= 1e-5 || d <= 1e-5 || o.count >= count) return;
				if (!o.count) {
					o.instanceMatrix.updateRanges.push(range);
					o.instanceMatrix.needsUpdate = true;
				}
				position.set(x, y, z);
				scale.set(w, h, d);
				rotation.setFromEuler(angles.set(rx, ry, rz));
				o.setMatrixAt(o.count++, matrix.compose(position, rotation, scale));
				range.count = 16 * o.count;
			}
		};
	}
	const shade = batch(new T.PlaneGeometry(), "shadow", 18);
	const glow = batch(new T.PlaneGeometry(), "glow", 24);
	function start(t, p) {
		state.time.value = t;
		state.fade.value = r.loop ? 1 : T.MathUtils.smoothstep(p, 0, .064) * (1 - T.MathUtils.smoothstep(p, .84, 1));
		shade.begin();
		glow.begin();
	}
	return {
		mesh,
		batch,
		fine,
		start,
		shade,
		glow
	};
}
const icosahedra = /* @__PURE__ */ new Map([
	[1, null],
	[2, null],
	[5, null],
	[6, null]
]);
function bodyGeometry(detail) {
	if (!icosahedra.has(detail)) return new T.IcosahedronGeometry(1, detail);
	let base = icosahedra.get(detail);
	if (!base) {
		base = new T.IcosahedronGeometry(1, detail);
		icosahedra.set(detail, base);
	}
	return base.clone();
}
function roughBody(detail, seed, strength = .16) {
	const g = bodyGeometry(detail), v = g.attributes.position;
	for (let i = 0; i < v.count; i++) {
		const x = v.getX(i), y = v.getY(i), z = v.getZ(i);
		const a = 1 + strength * (Math.sin(x * 5.2 + seed + z * 2) * Math.cos(y * 7.7 - seed) + .54 * Math.cos(z * 9 + x * 3 + seed) + .24 * Math.sin(x * 23 + y * 19));
		v.setXYZ(i, x * a, y * a, z * a);
	}
	g.computeVertexNormals();
	return g;
}
//#endregion
export { sculpt as n, roughBody as t };
