// The fifteen sanctuary floors. Each plaza and the streets around it are laid in one shader pass over the plain
// paving slab: panels in the realm's own bond, each with its own cut of the stone tile (so no 4 m repeat shows),
// analytic joints, metal inlay, wear, wet, and what the realm blows into its corners.
//
// Inlay used to be geometry 14-50 cm wide. Past forty metres that is thinner than a pixel and broke into dashes.
// Here every ring and strip is drawn by its exact coverage of the pixel (`cov`), so it fades instead.
import * as THREE from 'three';
import { PLANS } from './plazaLayout.js';
import { PIECES } from './plaza-pieces.js';

const f = (v) => { const s = (+v).toFixed(4); return s.includes('.') ? s : s + '.'; };
const rgb = (hex) => { const c = new THREE.Color(hex); return `vec3(${f(c.r)},${f(c.g)},${f(c.b)})`; };

/**
 * lay: bond of the panels. ashlar (staggered), grid, lozenge (grid at 45 degrees), radial (courses round the centre),
 *      crazy (irregular cells). size: panel [along, across] in metres. joint: half width in metres.
 * zoom: scale of the stone tile inside a panel. tone: how far panels differ. two: second panel colour, laid in checks.
 * wet: share of the floor under standing water. drift: what gathers at the edge, on `lee` of it. stain: worn-in dirt.
 */
export const FLOORS = {
  'oath-01': { pave: { lay: 'ashlar', size: [3.4, 2.2], joint: .022, zoom: 1.5, tone: .34, rough: .9, ember: '#ff5a14' }, ground: { lay: 'ashlar', size: [2.6, 1.7], joint: .03, tone: .3 }, drift: ['#2b2624', .62], stain: '#241a16', wet: 0 },
  'oath-02': { pave: { lay: 'ashlar', size: [5.6, 3.6], joint: .03, zoom: 2.1, tone: .26, rough: .62 }, ground: { lay: 'ashlar', size: [4.2, 2.6], joint: .035, zoom: 1.6, tone: .22 }, drift: ['#c9d6df', .9], stain: '#46566a', wet: .5 },
  'oath-03': { pave: { lay: 'grid', size: [4.4, 4.4], joint: .028, zoom: 1.7, tone: .3, rough: .66 }, ground: { lay: 'ashlar', size: [3.4, 2.2], joint: .035, tone: .26 }, drift: ['#585c5a', .4], stain: '#1f252e', wet: .55 },
  'oath-04': { pave: { lay: 'radial', size: [3.6, 3.1], joint: .02, zoom: 1.6, tone: .17, rough: .86 }, ground: { lay: 'ashlar', size: [3.2, 2.1], joint: .028, tone: .18 }, drift: ['#c4ae84', .78], stain: '#877a62', wet: .16 },
  'oath-05': { pave: { lay: 'ashlar', size: [5.2, 4.1], joint: .035, zoom: 2.4, tone: .24, rough: .95, crack: .8 }, ground: { lay: 'crazy', size: [2.7, 2.7], joint: .05, tone: .22 }, drift: ['#b98d58', .95], stain: '#7a5634', wet: 0 },
  'oath-06': { pave: { lay: 'radial', size: [2.7, 2.2], joint: .018, zoom: 1.3, tone: .2, rough: .9 }, ground: { lay: 'crazy', size: [2.3, 2.3], joint: .05, tone: .2, green: '#75784a' }, drift: ['#a59c6c', .6], stain: '#8e7a58', wet: 0 },
  'oath-07': { pave: { lay: 'crazy', size: [3.3, 3.3], joint: .075, zoom: 1.2, tone: .3, rough: .95, green: '#4f6128' }, ground: { lay: 'crazy', size: [2.4, 2.4], joint: .11, tone: .3, green: '#4a5a26' }, drift: ['#5b6430', 1.05], stain: '#5a452a', wet: .05 },
  'oath-08': { pave: { lay: 'lozenge', size: [3.7, 3.7], joint: .022, zoom: 1.5, tone: .3, rough: .82, green: '#5b6636' }, ground: { lay: 'ashlar', size: [2.8, 1.8], joint: .035, tone: .3, green: '#4f5a30' }, drift: ['#4b5030', .55], stain: '#35331f', wet: .3 },
  'oath-09': { pave: { lay: 'lozenge', size: [4.4, 4.4], joint: .012, zoom: 2.2, tone: .1, rough: .6, two: '#c8b894' }, ground: { lay: 'grid', size: [4.2, 4.2], joint: .018, zoom: 1.6, tone: .13 }, drift: ['#cbb98e', .34], stain: '#a3957c', wet: .05 },
  'oath-10': { pave: { lay: 'radial', size: [4.5, 3.4], joint: .024, zoom: 1.9, tone: .34, rough: .6, two: '#33364a' }, ground: { lay: 'radial', size: [4.2, 3.4], joint: .03, zoom: 1.5, tone: .3 }, drift: ['#6d7080', .3], stain: '#20222f', wet: .4 },
  'oath-11': { pave: { lay: 'ashlar', size: [4.6, 3.1], joint: .035, zoom: 2.0, tone: .36, rough: .95, crack: 1, gaps: .09 }, ground: { lay: 'ashlar', size: [3.3, 2.2], joint: .05, tone: .34, crack: .5, gaps: .14 }, drift: ['#77736d', .8], stain: '#4f4a48', wet: 0 },
  'oath-12': { pave: { lay: 'lozenge', size: [3.1, 3.1], joint: .02, zoom: 1.5, tone: .3, rough: .7, two: '#5c3530' }, ground: { lay: 'ashlar', size: [3, 2], joint: .03, tone: .26 }, drift: ['#8a5640', .6], stain: '#2b1312', wet: .2 },
  'oath-13': { pave: { lay: 'grid', size: [5.2, 5.2], joint: .014, zoom: 2, tone: .12, rough: .74, two: '#7e8298' }, ground: { lay: 'grid', size: [3.8, 3.8], joint: .02, zoom: 1.4, tone: .16 }, drift: ['#b9ab98', .3], stain: '#8b8078', wet: 0 },
  'oath-14': { pave: { lay: 'radial', size: [3.4, 2.5], joint: .024, zoom: 1.4, tone: .32, rough: .86 }, ground: { lay: 'ashlar', size: [3, 1.9], joint: .03, tone: .28 }, drift: ['#7d7462', .6], stain: '#34302b', wet: .1 },
  'oath-15': { pave: { lay: 'grid', size: [6.1, 6.1], joint: .03, zoom: 1.6, tone: .22, rough: .84 }, ground: { lay: 'grid', size: [5, 5], joint: .04, zoom: 1.4, tone: .24 }, drift: ['#4d463e', .6], stain: '#1f1c19', wet: .22 },
};

const LAMPLIGHT = 1.9;
const N = 192, SPAN = 88; // contact map: 88 m of floor in 46 cm cells, softened by the filter
/** Dirt that props collect round their feet (r), the lanes feet have kept clean (g), and lamplight after dark (b). */
export function contactMap(floor) {
  const data = new Uint8Array(N * N * 4), cell = SPAN / N, at = (v) => (v + SPAN / 2) / cell - .5;
  const splat = (x, z, r, ch, amount) => {
    const reach = r + 1.5;
    for (let j = Math.max(0, Math.ceil(at(z - reach))); j <= Math.min(N - 1, at(z + reach)); j++) for (let i = Math.max(0, Math.ceil(at(x - reach))); i <= Math.min(N - 1, at(x + reach)); i++) {
      const d = Math.hypot((i + .5) * cell - SPAN / 2 - x, (j + .5) * cell - SPAN / 2 - z), k = (j * N + i) * 4 + ch;
      data[k] = Math.max(data[k], 255 * amount * Math.min(1, Math.max(0, (reach - d) / 1.5)));
    }
  };
  for (const [x, z, r] of floor.splats) splat(x, z, r, 0, 1);
  // The fourth channel was unused. Bake a compact penumbra following the
  // actual orientation of each base, independent of sun shadows and grime.
  for (const [x, z, radius, , piece] of floor.splats) {
    if (!piece) continue;
    const [kind, width, , depth] = PIECES[floor.id][piece.name];
    const c = Math.cos(piece.ry), s = Math.sin(piece.ry), reach = radius + 1.2;
    const weight = piece.name === 'seat' ? .50 : .85;
    for (let j = Math.max(1, Math.ceil(at(z - reach))); j <= Math.min(N - 2, at(z + reach)); j++) {
      for (let i = Math.max(1, Math.ceil(at(x - reach))); i <= Math.min(N - 2, at(x + reach)); i++) {
        const dx = (i + .5) * cell - SPAN / 2 - x, dz = (j + .5) * cell - SPAN / 2 - z;
        const d = kind === 'round' ? Math.hypot(dx, dz) - width :
          Math.hypot(Math.max(0, Math.abs(dx*c - dz*s) - width/2), Math.max(0, Math.abs(dx*s + dz*c) - depth/2));
        const k = (j * N + i) * 4 + 3;
        data[k] = Math.max(data[k], 255 * weight * Math.max(0, 1 - Math.max(0, d) / 1.2) ** 3);
      }
    }
  }
  for (const [x0, z0, x1, z1, w] of floor.lanes) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0)); for (let k = 0; k <= n; k++) splat(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n, w, 1, 1); }
  // Lamplight falls off with distance and adds up where two lamps meet; the outermost cells stay dark, for they repeat outwards.
  const lamps = floor.splats.filter((s) => s[3]);
  const sum = new Float64Array(N * N);
  for (const [lx, lz, r, power] of lamps) {
    const reach = 12 + r * .6;
    for (let j = Math.max(1, Math.ceil(at(lz - reach))); j <= Math.min(N - 2, at(lz + reach)); j++) for (let i = Math.max(1, Math.ceil(at(lx - reach))); i <= Math.min(N - 2, at(lx + reach)); i++) {
      const x = (i + .5) * cell - SPAN / 2 - lx, z = (j + .5) * cell - SPAN / 2 - lz, d = Math.max(0, Math.sqrt(x * x + z * z) - r * .6);
      if (d < 12) sum[j * N + i] += power * (1 - d / 12) ** 2 / (1 + d * d / 14);
    }
  }
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) data[(j * N + i) * 4 + 2] = 255 * Math.min(1, sum[j * N + i] * .62) * Math.min(1, Math.min(i, j, N - 1 - i, N - 1 - j) / 12);
  const map = new THREE.DataTexture(data, N, N); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  return map;
}

/** Records strips and rings laid in `inlay` or `trim`; anything else still becomes geometry on `builder`. */
export function inlayRecorder(floor, builder, inks) {
  const ink = (mat) => inks.indexOf(mat);
  return new Proxy(builder, { get(target, key) {
    if (key === 'ring') return (mat, x, y, z, r0, r1, th, seg, o = {}) => ink(mat) < 0 ? target.ring(mat, x, y, z, r0, r1, th, seg, o) : void floor.rings.push({ x, z, r: (r0 + r1) / 2, h: (r1 - r0) / 2, a0: o.a0, arc: o.arc, ink: ink(mat) });
    if (key === 'box') return (mat, x, y, z, w, h, d, o = {}) => ink(mat) < 0 ? target.box(mat, x, y, z, w, h, d, o) : void floor.strips.push({ x, z, w: w / 2, d: d / 2, ry: o.ry || 0, ink: ink(mat) });
    const v = target[key]; return typeof v === 'function' ? v.bind(target) : v;
  } });
}

function inlayCode({ rings, strips }) {
  const out = [], centres = new Map();
  for (const g of rings) {
    const key = `${f(g.x)},${f(g.z)}`;
    if (!centres.has(key)) { const n = centres.size; centres.set(key, n); out.push(`vec2 c${n}=p-vec2(${key}); float r${n}=length(c${n}), w${n}=fwidth(r${n});`); }
    const n = centres.get(key);
    let mask = '';
    if (g.arc) { const mid = g.a0 + g.arc / 2; mask = `*smoothstep(0.,.35,(${f(g.arc / 2)}-acos(clamp(dot(c${n}/max(r${n},.01),vec2(${f(Math.sin(mid))},${f(Math.cos(mid))})),-1.,1.)))*r${n})`; }
    out.push(`lay(r${n}-${f(g.r)},${f(g.h)},w${n},${g.ink}${mask ? `,1.${mask}` : ',1.'});`);
  }
  for (const s of strips) {
    const c = Math.cos(s.ry), n = Math.sin(s.ry), long = s.d >= s.w;
    // Across the strip first: that is the side that gets thin.
    out.push(`{ vec2 q=p-vec2(${f(s.x)},${f(s.z)}); q=vec2(q.x*${f(c)}-q.y*${f(n)},q.x*${f(n)}+q.y*${f(c)}); ${long ? '' : 'q=q.yx;'} vec2 w=fwidth(q); lay(q.x,${f(long ? s.w : s.d)},w.x,${s.ink},cov(q.y,${f(long ? s.d : s.w)},w.y)); }`);
  }
  return out.join('\n');
}

const LAYS = {
  ashlar: (a, b) => `vec2 q=p/vec2(${a},${b}); float row=floor(q.y); q.x+=.5*mod(row,2.)+.17*floorHash(vec2(row,3.)); vec2 id=floor(q); vec2 e=(abs(fract(q-.5)-.5))*vec2(${a},${b}); vec2 ew=fwidth(p); float check=mod(id.x+id.y,2.);`,
  grid: (a, b) => `vec2 q=p/vec2(${a},${b})+.5; vec2 id=floor(q); vec2 e=(abs(fract(q-.5)-.5))*vec2(${a},${b}); vec2 ew=fwidth(p); float check=mod(id.x+id.y,2.);`,
  lozenge: (a, b) => `vec2 k=vec2(p.x+p.y,p.y-p.x)*.70711; ax=mat2(.70711,-.70711,.70711,.70711); vec2 q=k/vec2(${a},${b})+.5; vec2 id=floor(q); vec2 e=(abs(fract(q-.5)-.5))*vec2(${a},${b}); vec2 ew=fwidth(k); float check=mod(id.x+id.y,2.);`,
  radial: (a, b) => `float r=length(p); float ring=floor(r/${b}); float n=max(6.,floor(6.2832*(ring+.5)*${b}/${a}/2.)*2.); float th=(atan(p.x,p.y)/6.2832+.5)*n+.5*mod(ring,2.); vec2 id=vec2(floor(th),ring); id.x=mod(id.x,n);
      float turnC=((floor(th)+.5-.5*mod(ring,2.))/n-.5)*6.2832; vec2 mc=vec2(sin(turnC),cos(turnC)); ax=mat2(mc.y,mc.x,-mc.x,mc.y); float arc=6.2832*r/n; vec2 e=vec2(abs(fract(th-.5)-.5)*arc,abs(fract(r/${b}-.5)-.5)*${b}); vec2 u=p/max(r,.01); vec2 ew=vec2(abs(dot(dFdx(p),vec2(u.y,-u.x)))+abs(dot(dFdy(p),vec2(u.y,-u.x))),fwidth(r)); float check=mod(id.x+id.y,2.);
      if(ring<1.){e=vec2(9.);id=vec2(0.);}`,
  crazy: (a) => `vec2 q=p/${a}; vec2 base=floor(q), fr=fract(q), id=base; float d1=9., d2=9.;
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 o=g+.12+.76*vec2(floorHash(base+g),floorHash(base+g+19.7))-fr; float d=dot(o,o); if(d<d1){d2=d1;d1=d;id=base+g;}else if(d<d2)d2=d; }
      vec2 e=vec2((sqrt(d2)-sqrt(d1))*.5*${a},9.); vec2 ew=vec2(max(length(dFdx(p)),length(dFdy(p)))); float check=mod(id.x+id.y,2.);`,
};

const HEAD = `
  varying vec2 vFloor; varying vec3 vFloorX, vFloorZ; varying float vTop;
  uniform sampler2D uContact; uniform float uDusk;
  float floorHash(vec2 p){ p=fract(p*vec2(.1031,.1130)+.37); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
  float floorNoise(vec2 p){ vec2 i=floor(p),k=fract(p); k=k*k*(3.-2.*k); return mix(mix(floorHash(i),floorHash(i+vec2(1,0)),k.x),mix(floorHash(i+vec2(0,1)),floorHash(i+vec2(1)),k.x),k.y); }
  // Share of a pixel \`w\` metres wide that a strip of half width h covers, d metres from its centre line.
  float cov(float d,float h,float w){ w=max(w,.0008); return clamp((h-d)/w+.5,0.,1.)-clamp((-h-d)/w+.5,0.,1.); }
  float inkMetal, inkTrim, inkEdge, floorRough, floorMetal, floorPool, floorSheen; vec3 floorNormal;
  void lay(float d,float h,float w,int ink,float mask){
    float c=cov(d,h,w)*mask; if(ink==0) inkMetal=max(inkMetal,c); else inkTrim=max(inkTrim,c);
    inkEdge=max(inkEdge,cov(d,h+.035,w)*mask);
  }`;

/** Turns an architectureMaterial into a laid floor. `floor` is what `plaza()` recorded for this sanctuary. */
export function layFloor(mat, floor, part, low, dusk = { value: 0 }) {
  const plan = FLOORS[floor.id], o = plan[part], [a, b] = o.size.map(f), square = floor.square;
  const tile = 1 / mat.map.repeat.x * (o.zoom ?? 1), pave = part === 'pave';
  const inks = floor.inks.map(rgb), previous = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  const contact = { value: null };
  mat.addEventListener('dispose', () => contact.value?.dispose());
  mat.customProgramCacheKey = () => `${key}:floor-8:${floor.id}:${part}:${low}`;
  mat.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    shader.uniforms.uContact = contact; shader.uniforms.uDusk = dusk; contact.value ??= contactMap(floor);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFloor; varying vec3 vFloorX, vFloorZ; varying float vTop;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor=position.xz; vTop=step(.9,normal.y); vFloorX=normalMatrix*vec3(1.,0.,0.); vFloorZ=normalMatrix*vec3(0.,0.,1.);');
    const drift = plan.drift;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <map_fragment>', `
      vec2 p=vFloor; mat2 ax=mat2(1.);
      ${LAYS[o.lay](a, b)}
      float idh=floorHash(id+.5), idk=floorHash(id*1.7+31.);
      // Every panel is its own cut of the stone, turned a quarter turn at random; gradients stay those of the plain floor.
      vec2 turn=idk<.5?vec2(1.,0.):vec2(0.,1.); mat2 cut=mat2(turn.x,-turn.y,turn.y,turn.x)*ax;
      vec2 st=cut*p/${f(tile)}+vec2(idh,idk)*7.; vec2 gx=cut*dFdx(p)/${f(tile)}, gy=cut*dFdy(p)/${f(tile)};
      vec3 stone=textureGrad(map,st,gx,gy).rgb;
      floorRough=textureGrad(roughnessMap,st,gx,gy).g*${f(o.rough ?? .9)};
      ${low ? 'floorNormal=vec3(0.,0.,1.);' : `floorNormal=textureGrad(normalMap,st,gx,gy).xyz*2.-1.; floorNormal.xy=floorNormal.xy*cut;`}
      vec4 near=texture2D(uContact,p/${f(SPAN)}+.5);
      float big=floorNoise(p*.11+3.), mid=floorNoise(p*.47), fine=floorNoise(p*2.7);
      ${o.two ? `diffuseColor.rgb=mix(diffuseColor.rgb,${rgb(o.two)},check);` : ''}
      diffuseColor.rgb*=stone*(1.+${f(o.tone)}*(idh-.5)*1.7);
      // Joints, and the soft dark lip of worn edges beside them.
      float seam=max(cov(e.x,${f(o.joint)},ew.x),cov(e.y,${f(o.joint)},ew.y)), rub=max(cov(e.x,${f(o.joint * 4)},ew.x),cov(e.y,${f(o.joint * 4)},ew.y));
      float seamTone=${o.green ? '.62' : '.42'}, shade=mix(1.,.86,rub);
      vec3 seamInk=${o.green ? `mix(diffuseColor.rgb*.45,${rgb(o.green)},smoothstep(.25,.7,mid+.35*big))` : 'diffuseColor.rgb*.4'};
      ${o.gaps ? `float gone=step(idk*idh,${f(o.gaps * .32)})*step(.02,idh); diffuseColor.rgb=mix(diffuseColor.rgb,${rgb(drift[0])}*(.5+.4*fine),gone*.85); shade*=1.-.35*gone*rub;` : ''}
      ${o.crack ? `float vein=abs(floorNoise(p*.62+idh*40.)+.35*floorNoise(p*2.1)-.67), vw=fwidth(vein); shade*=1.-${f(.5 * o.crack)}*cov(vein,.006,vw)*step(.42,idh);` : ''}
      // Dirt ground into the open floor in broad patches; the lanes people walk are cleaner and smoother.
      float foot=near.g; float grime=smoothstep(.42,.86,big*.72+mid*.38)*(1.-.75*foot);
      diffuseColor.rgb=mix(diffuseColor.rgb,${rgb(plan.stain)},grime*.34);
      ${floor.id === 'oath-15' && pave ? 'float oil=smoothstep(.74,.8,floorNoise(p*.23+11.)+.12*fine); diffuseColor.rgb*=1.-.55*oil; floorRough=mix(floorRough,.34,oil*.8);' : ''}
      inkMetal=inkTrim=inkEdge=0.; floorMetal=0.; floorSheen=0.; floorPool=0.;
      ${pave ? inlayCode(floor) : ''}
      diffuseColor.rgb=mix(diffuseColor.rgb,seamInk,seam*(1.-inkEdge)*seamTone*1.5)*mix(shade,1.,inkEdge);
      // What the realm gathers in its corners: thick at the rim, tongues across the floor, round the feet of things.
      float rim=${pave ? (square ? '38.-max(abs(p.x),abs(p.y))' : '40.-length(p)') : 'min(abs(length(p)-42.),82.-length(p))+1.5'};
      float lee=exp(-max(rim,0.)*.21)*1.15+near.r*.55+(big-.5)*.55+(mid-.5)*.4+(fine-.5)*.16-foot*.5;
      float drift=smoothstep(.62,1.02,lee*${f(drift[1])}+.12*rub)*${f(Math.min(1, .55 + drift[1] * .4))};
      vec3 driftInk=${rgb(drift[0])}*(.82+.3*fine);
      float inkGroove=0.;
      ${pave ? `
      float ink=clamp(inkMetal+inkTrim,0.,1.); inkGroove=clamp(inkEdge-ink,0.,1.);
      diffuseColor.rgb*=1.-.52*inkGroove;
      // Foot-burnished metal inlays gleam along walked lanes; unwalked crevices gather matte oxide patina.
      float burnish=smoothstep(.12,.85,foot);
      float patina=smoothstep(.42,.88,fine*.55+big*.45)*(1.-.82*burnish);
      vec3 metal=mix(${inks[0]},${inks[1]},inkTrim/max(ink,.001))*(.82+.32*mid);
      vec3 tarnish=mix(metal*.54,metal*vec3(.42,.64,.58),.32);
      metal=mix(metal*(.88+.24*burnish),tarnish,patina*.75);
      // Cast in lengths that end where the slabs do, each a little darker or paler than the next; tarnished in blotches,
      // and scratched bright by boots. It is as old as the stone it lies in.
      float near_=1.-smoothstep(.01,.05,max(ew.x,ew.y)), blotch=smoothstep(.36,.62,floorNoise(p*1.6+21.)*.62+floorNoise(p*6.3+4.)*.38);
      float scuff=smoothstep(.66,.9,floorNoise(vec2(p.x+p.y*.4,p.y-p.x*.4)*vec2(34.,5.)))*near_;
      metal*=(.8+.36*idh)*(1.-.55*seam)*(1.-.12*near_*floorNoise(p*47.)); metal=mix(metal,vec3(dot(metal,vec3(.3,.55,.15))),.22)*.86;
      metal=mix(metal,metal*vec3(.36,.38,.38),blotch*(.8-.3*foot)); metal*=1.+.45*scuff;
      // Where most feet have passed the stone shows through.
      metal=mix(metal,diffuseColor.rgb,.75*smoothstep(.5,.74,floorNoise(p*2.9+9.)*.55+floorNoise(p*11.)*.45));
      diffuseColor.rgb=mix(diffuseColor.rgb,metal,ink);
      floorRough=mix(floorRough,mix(.60+.20*fine,.30+.10*fine,burnish)+.14*blotch-.10*scuff,ink);
      floorMetal=clamp(inkMetal*mix(.38,.72,burnish)+inkTrim*mix(.18,.42,burnish),0.,.72)*(1.-patina*.45)*(1.-.5*blotch);
      floorNormal=mix(floorNormal,vec3(0.,0.,1.),ink*.55);
      floorSheen=ink*(.35+.65*burnish)*(1.-patina*.5)*(1.-.6*blotch);` : ''}
      ${low ? '' : `
      // Analytic/derivative bevel & carved inlay-groove normal perturbation.
      {
        // Only the groove round the metal: the slabs have their bevel in the normal map, and a hairline seam taken by
        // differences between pixels comes out as a dotted stair.
        float bevelH=-inkGroove*.72;
        vec2 dpx=dFdx(p), dpy=dFdy(p);
        float det=dpx.x*dpy.y-dpx.y*dpy.x;
        if(abs(det)>1.e-7){
          float dhx=dFdx(bevelH), dhy=dFdy(bevelH);
          vec2 grad=vec2(dhx*dpy.y-dhy*dpx.y,dhy*dpx.x-dhx*dpy.x)/det;
          float fade=1.-smoothstep(.006,.016,max(length(dpx),length(dpy)));
          grad=grad/max(1.,length(grad)*.45)*fade;
          floorNormal.xy-=grad*.34;
        }
      }`}
      diffuseColor.rgb=mix(diffuseColor.rgb,driftInk,drift); floorRough=mix(floorRough,.95,drift); floorMetal*=1.-drift; floorSheen*=1.-drift; floorNormal=mix(floorNormal,vec3(0.,0.,1.),drift*.6);
      diffuseColor.rgb*=(1.-.34*near.r*(1.-drift*.5))*(1.-.62*near.a);
      // Standing water lies in the low, open parts with a damp capillary meniscus ring and subtle wind ripples.
      float pool=0., meniscus=0.;
      ${plan.wet ? `
      float wetH=floorNoise(p*.19+8.)*.75+mid*.25+seam*.12;
      float wetCut=${f(.86 - plan.wet * .42)};
      pool=smoothstep(wetCut,wetCut+.15,wetH)*(1.-drift);
      meniscus=smoothstep(wetCut-.14,wetCut+.04,wetH)*(1.-pool*.85)*(1.-drift);` : ''}
      floorPool=pool;
      diffuseColor.rgb*=(1.-.22*meniscus)*(1.-.42*pool);
      floorRough=mix(floorRough,.44,meniscus*.55);
      floorRough=mix(floorRough,.13,pool*.90);
      ${low ? 'floorNormal=mix(floorNormal,vec3(0.,0.,1.),pool*.85);' : `
      if(pool>.01){
        vec2 rip=vec2(
          sin(p.x*7.4+p.y*4.1+uSurfaceTime*2.1)*cos(p.y*6.2-uSurfaceTime*1.4),
          cos(p.x*5.7-p.y*7.0+uSurfaceTime*1.8)*sin(p.x*6.8+uSurfaceTime*1.3)
        )*.06*pool;
        floorNormal=mix(floorNormal,normalize(vec3(rip,1.)),pool*.88);
      }`}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(floorRough,.12,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=floorMetal;')
      // A low sun lays a path across the stone; it may glitter, but it must never burn out what stands in it.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directSpecular/=1.+max(max(reflectedLight.directSpecular.r,reflectedLight.directSpecular.g),reflectedLight.directSpecular.b)/.3;`)
      .replace('#include <normal_fragment_maps>', low ? '' : `if(vTop>.5){ float tilt=1.-smoothstep(25.,90.,vViewPosition.z)*.7; normal=normalize(normal+(vFloorX*floorNormal.x+vFloorZ*floorNormal.y)*normalScale.x*tilt); }`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        float graze=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
        float lampMask=near.b*(1.-.8*near.a)*uDusk;
        vec3 lampBase=sqrt(diffuseColor.rgb+.004)*.5*${rgb(PLANS[floor.id].light)}*lampMask*${f(LAMPLIGHT)};
        vec3 lampGlint=${rgb(PLANS[floor.id].light)}*lampMask*graze*(floorPool*.85+floorSheen*.48+.12);
        totalEmissiveRadiance+=min(lampBase+lampGlint,vec3(1.5));
      }`);
    if (o.ember) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float heat=seam*smoothstep(9.,0.,rim)*smoothstep(.35,.75,mid+.25*big)*(1.-inkEdge); totalEmissiveRadiance=min(totalEmissiveRadiance+${rgb(o.ember)}*heat*1.35,vec3(1.80)); }`);
  };
  return mat;
}
