/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as fxMaterial } from "./material.js";
import * as T from "three";
//#region src/shared/ejecta.js
function impactSite(mesh, r) {
	const px = (r.impactX || 0) * 2, py = 2.73 + (r.impactY || 0) * 2;
	const p = new T.Vector3(px, py, Number.isFinite(r.impactZ) ? r.impactZ : 0);
	const n = new T.Vector3(0, 0, 1);
	if (!["impact", "break"].includes(r.shieldMode)) return {
		p,
		n
	};
	const hit = new T.Vector3(), tri = new T.Triangle(), v = mesh.attributes.position;
	const index = mesh.index.array, ray = new T.Ray(new T.Vector3(px, py, 11), new T.Vector3(0, 0, -1));
	const chosen = Number.isFinite(r.impactZ);
	let d = Infinity, z = -Infinity;
	const result = p.clone();
	for (let i = 0; i < index.length; i += 3) {
		tri.a.fromBufferAttribute(v, index[i]);
		tri.b.fromBufferAttribute(v, index[i + 1]);
		tri.c.fromBufferAttribute(v, index[i + 2]);
		if (!chosen && ray.intersectTriangle(tri.a, tri.b, tri.c, false, hit)) {
			if (hit.z > z) {
				result.copy(hit);
				z = hit.z;
				tri.getNormal(n);
			}
		} else if (z === -Infinity) {
			tri.closestPointToPoint(p, hit);
			const delta = hit.distanceToSquared(p);
			if (delta < d) {
				result.copy(hit);
				d = delta;
				tri.getNormal(n);
			}
		}
	}
	if (n.lengthSq() < .1) n.set(0, 0, 1);
	if (n.dot(new T.Vector3(result.x, result.y - 2.2, result.z * 1.8)) < 0) n.negate();
	if (!chosen && n.z < 0) n.negate();
	return {
		p: result,
		n
	};
}
const common = `
  uniform float seconds,span,reach,stamp;
  uniform vec3 ink,middle,pearl;
  uniform vec2 gust;
  varying vec4 settings;
  varying vec3 posView,localCoord;
  float noise1(float x){return fract(sin(x*1.39+stamp)*313.26);}
  float cap(float x){return clamp(x,0.,1.);}
  const float TAU=6.28318530718;
`;
const vertex = `
  attribute vec4 originTime,axisPower;
  attribute float order;
  vec3 axisX(vec3 n){
    return normalize(cross(abs(n.y)>.96?vec3(1.,0.,0.):vec3(0.,1.,0.),n));
  }
  void submit(vec3 world){
    posView=(modelViewMatrix*vec4(world,1.)).xyz;
    gl_Position=projectionMatrix*vec4(posView,1.);
  }
`;
const facetsVertex = common + vertex + `
  void main(){
    float t=seconds-originTime.w;
    float x=noise1(order),y=noise1(order+9.3),z=noise1(order*3.4+45.7);
    float power=axisPower.w,age=t-.124*y*y;
    float life=.5+.68*y+.28*min(1.59,power);
    if(age<0.||age>life){gl_Position=vec4(0.,0.,-2.,1.);return;}
    vec3 n=axisPower.xyz,u=axisX(n),v=cross(n,u);
    float turn=TAU*x;
    vec3 ray=u*cos(turn)+v*sin(turn);
    float arc=1.38*z-.46;
    vec3 direction=normalize(ray+n*arc);
    float force=(1.1+4.4*y)*pow(power,.69);
    vec3 speed=direction*force;
    speed.y+=.88;
    float flight=1.-exp(-2.16*age);
    vec3 center=originTime.xyz+speed*(flight*.76)*reach;
    center.xz+=gust*.077*age*age;
    center.y-=3.78*age*age;
    float opacity=smoothstep(.0,.034,age)*(1.-smoothstep(.41,1.,age/life));
    opacity*=smoothstep(.03,.24,center.y)*(1.-smoothstep(.936,1.,seconds/span));
    float size=(.016+.103*z*z)*(.59+.45*power)*sqrt(opacity);
    float a=turn+age*(z*8.-4.);
    vec3 W=normalize(direction+.38*cos(a*3.)*n);
    vec3 U=axisX(W),V=cross(W,U);
    vec2 foot=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*vec2(.91,.42);
    vec3 loc=W*(position.z*2.35)+U*foot.x+V*foot.y;
    localCoord=position;
    settings=vec4(opacity,age,x,y);
    submit(center+loc*size);
  }
`;
const facetsFragment = common + `
  void main(){
    vec3 n=normalize(cross(dFdx(posView),dFdy(posView))+vec3(.000001));
    vec3 eye=normalize(-posView);
    float fres=pow(max(0.,1.-abs(dot(n,eye))),2.);
    float shine=pow(abs(dot(normalize(eye+vec3(-.31,.86,.54)),n)),21.);
    float seam=exp(-19.*min(abs(localCoord.x),abs(localCoord.y)));
    float core=exp(-settings.y*4.6);
    vec3 base=mix(ink,middle,.16+.52*abs(n.y)+.24*settings.w);
    vec3 c=base*(.58+1.3*fres)+pearl*(core*.83+.27*seam+shine*2.81);
    gl_FragColor=vec4(c,settings.x*.92);
  }
`;
const plumeVertex = common + vertex + `
  void main(){
    float t=seconds-originTime.w;
    float power=axisPower.w;
    float u=cap(t/(.57+.32*power));
    if(u<=0.||u>=1.){gl_Position=vec4(-2.,-2.,0.,1.);return;}
    vec3 n=axisPower.xyz,U=axisX(n),V=cross(n,U);
    float a=(1.-exp(-u*3.8))*reach;
    float front=(.94+1.52*power)*a;
    float warp=sin(dot(position,vec3(4.,12.,7.))+order-4.*u);
    warp+=.57*sin(dot(position,vec3(12.,-7.,15.))+2.*u+order);
    warp+=.27*cos(29.*position.y+12.*position.z-3.*u);
    vec3 d=U*position.x+V*position.y+n*position.z*.69;
    vec3 at=originTime.xyz+(d*(1.+warp*.066*u)+n*.16)*front;
    at.xz+=gust*.046*u*u;
    localCoord=position;
    settings=vec4(u,power,warp,smoothstep(.0,.14,at.y));
    submit(at);
  }
`;
const plumeFragment = common + `
  void main(){
    float t=settings.x;
    vec3 n=normalize(cross(dFdx(posView),dFdy(posView))+vec3(.00001));
    float shell=1.-abs(dot(normalize(-posView),n));
    float thickness=smoothstep(.08,.99,shell);
    float folds=sin(18.*localCoord.z+settings.z*1.47+t*7.)*.5+.5;
    float lobe=exp(-abs(localCoord.z-.07-.055*settings.z)*13.);
    float spark=pow(folds,6.)*thickness;
    float scattering=.21*shell+.34*lobe+.43*thickness+spark*.55;
    float life=smoothstep(.0,.052,t)*(1.-smoothstep(.11,.96,t));
    float exposure=settings.y*life*settings.w*(1.-smoothstep(.936,1.,seconds/span));
    vec3 col=mix(ink,middle,.47+.41*folds)+pearl*(.32*spark+.76*lobe+.26*thickness);
    gl_FragColor=vec4(col,cap(scattering*exposure*.73));
  }
`;
function ejecta(group, r, hits, shared) {
	const detail = r.quality === "eco" ? 3 : r.lod | 0;
	if (!hits.length) return () => {};
	const count = T.MathUtils.clamp(r.spall ?? 1, 0, 2) * (r.density ?? 1) * [
		1,
		.74,
		.46,
		.24
	][detail];
	const u = (value) => ({ value });
	const [ink, middle, pearl] = r.colors.map((c) => u(new T.Color(c)));
	const uniforms = {
		...shared,
		seconds: u(0),
		stamp: u((r.seed ?? r.id) % 101 * .013),
		gust: u(new T.Vector2()),
		span: u(r.duration),
		reach: u(r.shockRadius ?? 1),
		ink,
		middle,
		pearl
	};
	const batches = [];
	function batch(name, geometry, vs, fs, isShell) {
		const anchors = [], normals = [], ids = [];
		let ix = 0;
		for (const { point, n, at, power } of hits) {
			const size = isShell ? 1 : Math.round((18 + 51 * power) * count);
			for (let j = 0; j < size; j++) {
				anchors.push(...point, at * r.duration);
				normals.push(...n, power);
				ids.push(ix++);
			}
		}
		const geo = new T.InstancedBufferGeometry().copy(geometry);
		geometry.dispose();
		geo.instanceCount = ids.length;
		for (const [key, data, width] of [
			[
				"originTime",
				anchors,
				4
			],
			[
				"axisPower",
				normals,
				4
			],
			[
				"order",
				ids,
				1
			]
		]) geo.setAttribute(key, new T.InstancedBufferAttribute(new Float32Array(data), width));
		const material = fxMaterial({
			uniforms,
			transparent: true,
			side: T.DoubleSide,
			forceSinglePass: true,
			depthWrite: false,
			blending: isShell ? T.AdditiveBlending : T.NormalBlending,
			vertex: vs,
			fragment: fs
		});
		const item = new T.Mesh(geo, material);
		item.frustumCulled = false;
		item.name = name;
		item.renderOrder = isShell ? 6 : 7;
		group.add(item);
		batches.push(item);
	}
	if (detail < 3) batch("Compression shell", new T.SphereGeometry(1, [
		48,
		32,
		20
	][detail], [
		28,
		20,
		12
	][detail]), plumeVertex, plumeFragment, true);
	if (count > 0) batch("Refractive spall", new T.OctahedronGeometry(1), facetsVertex, facetsFragment, false);
	return (time, x, z) => {
		const active = hits.some((h) => time >= h.at * r.duration && time < h.at * r.duration + 1.86);
		for (const item of batches) item.visible = active;
		uniforms.seconds.value = time;
		uniforms.gust.value.set(x, z);
	};
}
//#endregion
export { impactSite as n, ejecta as t };
