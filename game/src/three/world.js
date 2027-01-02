import { streamWards } from './wardStream.js';
import { createLean } from './lean.js';
import { approachWeight } from '../../../shared/road-approaches.js';
import { streamRoads } from './roadDistricts.js';
import { streamEstates } from './estates.js';
import { cleared as cultivated } from '@shared/home-ground.js';
import { openField } from '@shared/estates.js';
import * as THREE from 'three';
import {planningOutcrops,createOutcrops} from './ground/outcrops.js';
import {heightAt,normalAt,sampleTerrain,lavaAt,SEA_LEVEL,waterLevelAt,noise2} from '@shared/terrain.js';
import {regionAt,HALL_X} from '@shared/oaths.js';
import {terrainMaterial,realmWater} from './worldMaterials.js';
import {paintGround,updateRealmGround} from './realmGround.js';
import {buildSanctuaries} from './worldArchitecture.js';
import {REED,createRealmFlora,realmRock} from './realmFlora.js';
import {terrainResolution,addTerrainSkirt,terrainSkirtDepth} from './terrain-detail.js';
import {createBiomeDetails} from './biomeDetails.js';
import {createRealmLandmarks} from './realmLandmarks.js';
import {createRealmCreatures} from './realmCreatures.js';
import {createDeferredCover,detailRanges,rockShadows} from './world-detail.js';
import {createTrunkGrid} from './trunk-grid.js';
import {createRoadside} from './roadside.js';
import {createGroundAtlas} from './ground/ground-atlas.js';
import {initWeathering} from './weathering.js';
import {growthAt} from './ground/growth.js';
import {createGrass} from './ground/grass.js';
const TILE=160;
// Height above which each cold realm's ground is snow-covered.
const SNOW_LINE={glacial:34,alpine:150,highland:104};
// Share of candidate spots that grow a tree in each realm.
const DENSITY={forest:1,marsh:.9,meadow:.6,coast:.7,cliffs:.75,glacial:.55,alpine:.6,highland:.45,crimson:.7,terraces:.55,canyon:.3,plateau:.3,badlands:.22,volcanic:.14,industrial:.16};
const colors={volcanic:0x45413b,glacial:0xc5d1cd,alpine:0x727d6a,coast:0x9c9a72,canyon:0x9a805a,cliffs:0x78866b,forest:0x4a6840,marsh:0x526a45,meadow:0x6e8150,highland:0x7a7966,badlands:0x74695b,crimson:0x76504a,terraces:0x77755e,plateau:0x817b60,industrial:0x6a6a5a};
const seed=(x,z)=>{let v=Math.imul(x|0,374761393)^Math.imul(z|0,668265263);v=Math.imul(v^(v>>>13),1274126177);return((v^(v>>>16))>>>0)/4294967296;};
/** Ground does not move: place it once instead of composing its matrices every frame. */
function still(root){root.updateMatrixWorld(true);root.traverse(o=>{o.matrixAutoUpdate=false;});}
export async function initWorld(ctx){
  const districts=streamEstates(ctx);
  // Settlements and cities are drawn at the detail their distance deserves.
  const lean=createLean(ctx.quality);
  const roads=streamRoads(ctx,undefined,lean);
  const wards=streamWards(ctx,undefined,lean);
  const scene=ctx.scene, tier=ctx.quality?.name, low=tier==='low', medium=tier==='medium';
  const chunks=new Map(), jobs=[], trunks=createTrunkGrid();
  let focusX=0, focusZ=0, cell='', disposed=false;
  let viewX=0, viewZ=0, ranges=detailRanges(tier,ctx.camera);
  const details=createBiomeDetails(ctx);
  const landmarks=createRealmLandmarks(ctx,{lean,frugal:low||!!ctx.quality?.handheld,...(ctx.quality?.handheld?{buildRange:950,showRange:1100}:null)});
  const terrainMat=terrainMaterial(ctx.quality?.name);
  const wind={time:{value:0},coverRange:{value:ranges.cover}};
  const flora=createRealmFlora(ctx,wind);
  const canvas=typeof document!=='undefined', atlas=createGroundAtlas(), weathering=initWeathering(ctx.quality,canvas?atlas:null), grass=canvas?createGrass(ctx,atlas,wind):null;
  scene.fog=new THREE.FogExp2('#b5c7c4',.00165);scene.background=new THREE.Color('#b5c7c4');
  const rocks=new Map(),rockOf=biome=>{if(!rocks.has(biome))rocks.set(biome,realmRock(biome));return rocks.get(biome);},snowColour=new THREE.Color('#e6ecee');
  // Bare rock as the terrain paints it on a face, for the buttresses that stand in one.
  const PAINTED={canyon:.18,badlands:.2,crimson:.6,volcanic:.3};
  const roadside=createRoadside(ctx,trunks,rockOf);
  const outcrops=createOutcrops(tier,(c,spot)=>{
    const {biome}=spot,region=regionAt(spot.x,spot.z),own=rockOf(biome);
    if(biome==='coast'){c.set('#d6cebd');return;}
    if(PAINTED[biome]&&paintGround(c,region,spot.x,spot.z,Math.max(spot.ground,1),.3,0,facePaint).painted)c.lerp(own,1-PAINTED[biome]);else c.copy(own);
    c.multiplyScalar((biome==='volcanic'?1.9:1)*(.9+.25*seed(spot.x*7,spot.z*7)));
    const bright=c.r*.21+c.g*.72+c.b*.07;if(bright<.085)c.multiplyScalar(.085/Math.max(bright,.02));
  });
  const facePaint={};
  // Pause work only between complete rows. The scene retains the old surface
  // and collision until a fully populated replacement is ready to publish.
  function* terrain(x,z,size,res){
    const g=new THREE.PlaneGeometry(size,size,res,res);g.rotateX(-Math.PI/2);
    const p=g.attributes.position, col=new Float32Array(p.count*3), masks=new Float32Array(p.count*3), kinds=new Float32Array(p.count), realms=new Float32Array(p.count), turf=new Float32Array(p.count), blades=new Float32Array(p.count), c=new THREE.Color(), dust=new THREE.Color('#a69b81'), painted={};
    // A 2.5 m central difference lands exactly on neighbouring high/ultra
    // vertices. Cache full-precision heights, never the rounded GPU attribute.
    const stride = res + 1;
    const offset = 2.5 * res / size;
    const grid = Number.isInteger(offset) ? new Float64Array(p.count) : null;
    const sample = {};
    const fields = grid && new Float64Array(p.count * 3);
    if (grid) {
      for (let i = 0; i < p.count; i++) {
        const v = sampleTerrain(x+p.getX(i), z+p.getZ(i), sample);
        grid[i] = v.h;
        fields[3*i] = v.road;
        fields[3*i+1] = v.plaza;
        fields[3*i+2] = v.lava;
        if (i % stride === res) yield;
      }
    }
    for(let i=0;i<p.count;i++){
      const wx=x+p.getX(i),wz=z+p.getZ(i),o=regionAt(wx,wz);
      let up;
      if (grid) {
        sample.h = grid[i]; sample.road = fields[i*3]; sample.plaza = fields[i*3+1]; sample.lava = fields[i*3+2];
        const u = i % stride, v = Math.floor(i / stride);
        const hx = (u+offset <= res ? grid[i+offset] : heightAt(wx+2.5,wz))
                 - (u >= offset ? grid[i-offset] : heightAt(wx-2.5,wz));
        const hz = (v+offset <= res ? grid[i+stride*offset] : heightAt(wx,wz+2.5))
                 - (v >= offset ? grid[i-stride*offset] : heightAt(wx,wz-2.5));
        up = 5 / Math.hypot(-hx,5,-hz);
      } else {
        sampleTerrain(wx,wz,sample);
        up = normalAt(wx,wz,2.5)[1];
      }
      const s=sample;
      let y=s.h;
      // The distant underlay is coarse: keep each of its vertices under the real ground around it so it never
      // rises through the detailed tiles in a hollow.
      if(size!==TILE){const e=size/res*.5;y=Math.min(y,heightAt(wx-e,wz),heightAt(wx+e,wz),heightAt(wx,wz-e),heightAt(wx,wz+e),heightAt(wx-e,wz-e),heightAt(wx+e,wz+e),heightAt(wx-e,wz+e),heightAt(wx+e,wz-e))-2;}
      // The land is levelled far to either side of a road, but only the road itself is trodden. The mask falls off
      // evenly with the distance, so it survives coarse tiles; the shader finds the worn edge in it.
      let lane=s.road<18?1-s.road/18:0;if(size===TILE){const w=approachWeight(wx,wz);if(w>0)lane=Math.max(lane,.5+.5*w);}
      s.roadW=THREE.MathUtils.smoothstep(lane,.58,.84);
      p.setY(i,y);masks.set([lane,s.plaza,s.lava],i*3);
      // Steep ground shows the bedrock of the realm's Biome Triad world; cold realms carry snow on what is not too steep.
      // The realm's Biome Triad world colours its own ground (shore, strata, ice, snow) against these heights and slopes.
      paintGround(c,o,wx,wz,s.h,up,s.lava,painted);kinds[i]=painted.kind;realms[i]=painted.index;
      if(!painted.painted){
        // A world without a colour function keeps the realm's own colour, bedrock on its slopes and snow above its snow line.
        c.setHex(colors[o.biome]||0x727b60);c.lerp(rockOf(o.biome),(1-THREE.MathUtils.smoothstep(up,.72,.9))*.92);
        const line=SNOW_LINE[o.biome];if(line!=null)c.lerp(snowColour,THREE.MathUtils.smoothstep(s.h,line,line+26)*THREE.MathUtils.smoothstep(up,.6,.82)*.88);
        c.multiplyScalar(.9+noise2(wx*.12,wz*.12)*.23);
      }
      const grown=growthAt(o.biome,wx,wz,s.h-waterLevelAt(wx,wz),up,s,c);turf[i]=grown.density;blades[i]=grown.height;c.lerp(grown.rgb,grown.density*.78);
      c.lerp(dust,Math.min(.8,s.roadW*.8+s.plaza*.35));c.toArray(col,i*3);
      if (i % stride === res) yield;
    }
    g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setAttribute('terrainMask',new THREE.BufferAttribute(masks,3));g.setAttribute('kind',new THREE.BufferAttribute(kinds,1));g.setAttribute('btRealm',new THREE.BufferAttribute(realms,1));g.setAttribute('turf',new THREE.BufferAttribute(turf,1));
    if(canvas){const heights=new Float32Array(p.count);for(let i=0;i<p.count;i++)heights[i]=p.getY(i);if(size===TILE)atlas.write(Math.round(x/TILE-.5),Math.round(z/TILE-.5),res,heights,turf,blades,col);else atlas.setFar(heights,res,size);}
    g.computeVertexNormals();if(size===TILE)addTerrainSkirt(g,res,terrainSkirtDepth(x,z,size,ctx.quality?.name,heightAt));
    const m=new THREE.Mesh(g,terrainMat);m.position.set(x,0,z);m.receiveShadow=true;return m;
  }
  // While the game runs, meadows are laid out a little per frame.
  let playing = false, sampling = false, coverEnd = 0;
  function updateTileDetail(tile) {
    if (medium) {
      const cast = rockShadows(viewX, viewZ, tile.bounds, tile.castingRocks);
      if (cast !== tile.castingRocks) {
        tile.castingRocks = cast;
        for (const mesh of tile.boulders.children) mesh.castShadow = cast;
      }
    }
    const cells = tile.updateCover(viewX, viewZ, ranges.cover, playing ? Math.max(.2, coverEnd - performance.now()) : Infinity);
    if (cells < 0) sampling = true;
    tile.visibleCoverCells = Math.max(0, cells);
  }
  function* build({ix, iz, resolution}) {
    const key=ix+','+iz, existing=chunks.get(key);
    const x=(ix+.5)*TILE, z=(iz+.5)*TILE;
    if (existing) {
      const replacement=yield* terrain(x,z,TILE,resolution);
      existing.group.remove(existing.surface);
      existing.group.add(replacement);
      still(replacement);
      // Keep surface first for mesh inspection after crossing LOD boundaries.
      existing.group.children.unshift(existing.group.children.pop());
      existing.group.userData.resolution = resolution;
      existing.surface.geometry.dispose();
      existing.surface=replacement;
      existing.resolution=resolution;
      return;
    }
    const group=new THREE.Group(), surface=yield* terrain(x,z,TILE,resolution);
    group.add(surface);
    group.userData.resolution = resolution;
    const plants=[],rocks=[];
    // Every tier plants the same trees and boulders. Trunks are solid, so friends on different settings must meet the same ones.
    const count=150;
    for(let i=0;i<count;i++){
      const px=ix*TILE+seed(ix*971+i,iz*43)*TILE,pz=iz*TILE+seed(ix*103+i,iz*239)*TILE;
      const s=sampleTerrain(px,pz,{}),o=regionAt(px,pz),d=Math.hypot(px-o.center[0],pz-o.center[1]);
      if(s.h<Math.max(4,waterLevelAt(px,pz)+.4)||s.road<9||s.lava>.1||d<150||cultivated(px,pz)||openField(px,pz))continue;
      const r=seed(i+17,ix*357+iz),scale=.7+r*.9;
      if(normalAt(px,pz,2)[1]<.76)continue;   // nothing roots in, or rests on, a sheer face
      if(r<.20){const seat=Math.min(s.h,heightAt(px+scale,pz),heightAt(px-scale,pz),heightAt(px,pz+scale),heightAt(px,pz-scale));rocks.push({biome:o.biome,x:px,y:seat+scale*.12,z:pz,sx:scale*1.9,sy:scale*1.1,sz:scale*1.5,turn:r*9,shade:.8+seed(i+3,ix+iz*7)*.4});continue;}
      // How thickly each realm is wooded, as the share of candidate spots that grow a tree.
      if(r>.2+.8*(DENSITY[o.biome]??.2))continue;
      // A pillar in the sea holds scrub, not a full-grown tree.
      if([[13,0],[-13,0],[0,13],[0,-13]].some(([a,b])=>heightAt(px+a,pz+b)<Math.min(1,s.h-5)))continue;
      // Species and size come from the Biome Triad world this realm corresponds to.
      const pick=flora.choose(o.biome,seed(i+91,ix*77+iz*13));if(!pick)continue;
      const vary=seed(i+33,ix*19+iz*71);
      plants.push({key:pick.key,x:px,y:s.h-.12,z:pz,height:pick.height*(.72+vary*.56),turn:r*8,colour:flora.tint(o.biome,.86+vary*.28,pick.key)});
    }
    function* sampleCover() {
      const cover = [];
      const offLimits = (s,x,z) => s.h<=waterLevelAt(x,z)+.4||s.road<=6||s.plaza>=.1||s.lava>.1||cultivated(x,z)||openField(x,z);
      for(let i=0;i<(low?220:medium?500:900);i++){
        if (i % 40 === 39) yield;
        const px=ix*TILE+seed(i+892,iz+ix*39)*TILE,pz=iz*TILE+seed(i+352,ix+iz*61)*TILE;const s=sampleTerrain(px,pz,{}),o=regionAt(px,pz);
        if(offLimits(s,px,pz))continue;
        const r=seed(i,ix+iz),index=flora.chooseCover(o.biome,seed(i+5,ix*3+iz*11),seed(i+9,ix*13+iz*5));if(index==null)continue;
        if (index !== 'herb') {
          cover.push({biome:o.biome,index,x:px,y:s.h-.03,z:pz,scale:1.1+r*.9,turn:r*7});
          continue;
        }
        // Place rooted stands instead of isolated flowers. Each stem follows
        // its actual ground height and stays off the road and out of lava.
        cover.push({biome:o.biome,index:0,x:px,y:s.h-.03,z:pz,scale:.85+r*.48,turn:r*8});
        const stems = flora.standSize(o.biome, r);
        for (let j = 0; j < stems; j++) {
          const angle = 6.28*r + j*2.4, spread = .34*Math.sqrt(j);
          const x = px+Math.cos(angle)*spread, z = pz+Math.sin(angle)*spread;
          const soil = j ? sampleTerrain(x,z,{}) : s;
          if (j && (offLimits(soil,x,z) || Math.abs(soil.h-s.h)>.45)) continue;
          const shade = seed(313*i+j,ix-iz*11);
          cover.push({biome:o.biome,index,x,y:soil.h-.03,z,scale:.95+.55*shade,turn:angle,colour:flora.tint(o.biome,.88+.38*shade)});
        }
      }
      // Reeds hide the line where the marsh's banks go under.
      if(regionAt((ix+.5)*TILE,(iz+.5)*TILE).biome==='marsh')for(let i=0;i<(low?500:medium?1600:3200);i++){
        if (i % 80 === 79) yield;
        const px=(ix+seed(i+41,iz*7+ix*51))*TILE,pz=(iz+seed(i+613,ix*5+iz*29))*TILE,depth=waterLevelAt(px,pz)-heightAt(px,pz);
        if(depth>.75||depth<-.3||noise2(px*.06+3,pz*.06)<-.15+Math.abs(depth-.2)*.4)continue;
        const r=seed(i,ix-iz);cover.push({biome:'marsh',index:REED,x:px,y:waterLevelAt(px,pz)-depth-.03,z:pz,scale:.7+r*.55,turn:r*9});
      }
      return cover;
    }
    yield;
    const {crags,blocks}=yield* planningOutcrops(ix,iz,TILE,low?.55:1);
    yield;
    const stands=outcrops.build(crags);group.add(stands);rocks.push(...blocks);
    const boulders=flora.boulders(rocks);
    group.add(boulders);
    yield* flora.prepare(plants);
    const {trunks: footprints, remove: fell}=flora.plant(plants);
    group.userData.trunks=footprints;
    // Ferns, flowers and pebbles are only worth drawing within a stone's throw.
    const litter=details.build(ix,iz,TILE,group);
    group.updateMatrixWorld(true);
    const leave=[lean.add(litter,{keep:.2}),lean.add(stands.children,{slack:1.8})],clear=()=>{for(const done of leave)done();};
    const tile={
      ix, iz, group, surface, resolution, fell, clear, boulders, solid:[...rocks.map((b)=>[b.x,b.z,Math.max(b.sx,b.sz)]),...plants.map((b)=>[b.x,b.z,.6]),...crags.map((b)=>[b.x,b.z,b.wide])],
      bounds:[ix*TILE,iz*TILE,(ix+1)*TILE,(iz+1)*TILE],
      updateCover:createDeferredCover(ix*TILE, iz*TILE, TILE, group, sampleCover, flora.cover),
      removeTrunks:trunks.add(footprints),
    };
    updateTileDetail(tile);
    group.name='Terrain '+key;
    scene.add(group);
    still(group);
    chunks.set(key,tile);
  }
  function drain(work) {
    let step;
    do { step = work.next(); } while (!step.done);
    return step.value;
  }
  function stream() {
    const job = jobs[0];
    if (!job) return;
    job.work ??= build(job);
    // Never defer missing ground directly beneath a teleported player.
    const urgent = job.distance === 0 && !chunks.has(job.ix + ',' + job.iz);
    const end = performance.now() + 3;
    do {
      if (job.work.next().done) { jobs.shift(); break; }
    } while (urgent || performance.now() < end);
  }
  function unload(tile) {
    tile.removeTrunks();
    tile.clear();
    tile.fell();
    scene.remove(tile.group);
    tile.surface.geometry.dispose();
    tile.group.traverse(mesh=>{if(mesh.isInstancedMesh)mesh.dispose();});
  }
  function focus(x,z) {
    if(disposed||!Number.isFinite(x)||!Number.isFinite(z)||x>HALL_X)return; // in a dungeon the ground outside waits as it was
    focusX=x; focusZ=z;
    const ix=Math.floor(x/TILE), iz=Math.floor(z/TILE), next=ix+','+iz;
    if(next===cell)return;
    cell=next;
    jobs.length=0;
    const radius=low||medium?2:3;
    for(let dz=-radius;dz<=radius;dz++){
      for(let dx=-radius;dx<=radius;dx++){
        const tx=ix+dx, tz=iz+dz, old=chunks.get(tx+','+tz);
        const band=Math.max(Math.abs(dx),Math.abs(dz));
        const resolution=terrainResolution(tier,band);
        if(old?.resolution===resolution)continue;
        // Fill missing ground and restore near detail before reducing resident meshes.
        const phase=band<=1 && (!old || old.resolution<resolution) ? 0 : old ? 2 : 1;
        jobs.push({ix:tx,iz:tz,resolution,phase,distance:dx*dx+dz*dz});
      }
    }
    jobs.sort((a,b)=>a.phase-b.phase||a.distance-b.distance);
    for(const [key,tile] of chunks){
      if(Math.abs(tile.ix-ix)>radius+1||Math.abs(tile.iz-iz)>radius+1){
        unload(tile);
        chunks.delete(key);
      }
    }
  }
  function updateView(x,z) {
    if(!Number.isFinite(x)||!Number.isFinite(z))return;
    const next=detailRanges(tier,ctx.camera);
    if(viewX===x&&viewZ===z&&next.cover===ranges.cover&&!sampling)return;
    sampling=false; coverEnd=performance.now()+2.5;
    viewX=x; viewZ=z; ranges=next;
    wind.coverRange.value=ranges.cover;
    for(const tile of chunks.values())updateTileDetail(tile);
  }
  // Ocean extends beyond the entire continent; land clips the surface naturally.
  // Sea and marsh pool are Biome Triad water; the sea takes the look of the realm the player stands in.
  const water=realmWater(ctx,{atlas:canvas?atlas:null,hidden:grass?[grass.group]:[]});
  const architecture=buildSanctuaries(ctx, { stream: true, lean });
  // Coarse continent underlay closes the horizon while near tiles stream in.
  const horizon=drain(terrain(0,0,5800,low?64:medium?96:128));horizon.position.y=-1.8;horizon.name='Continuous distant continent';scene.add(horizon);
  // Each realm's ambient wildlife, from its Biome Triad world (scenery only: no collision, no targeting, no simulation).
  const creatures=createRealmCreatures(ctx);
  let t=0;
  function update(dt) {
    if(disposed)return;
    architecture.update(dt);
    t+=Math.min(dt,.1);
    wind.time.value=t;
    updateRealmGround(ctx,t);
    details.update(t);
    const player=ctx.actors?.player ?? ctx.player;
    const playerPosition=player?.position ?? player?.root?.position;
    const cameraPosition=ctx.camera?.position;
    const target=playerPosition ?? cameraPosition;
    flora.update(playerPosition,ctx.actors?.orbit?.reducedMotion,ctx.camera,ctx.render);
    if(playerPosition||(!cell&&target))focus(target.x,target.z);
    playing=true;
    updateView(cameraPosition?.x ?? focusX,cameraPosition?.z ?? focusZ);
    grass?.update(ctx.camera,wind.now,ctx.actors?.orbit?.reducedMotion);
    // Reconcile focus first so a teleport cannot spend a frame building an obsolete tile.
    stream();
    playing=false;
    weathering.update(dt,focusX,focusZ);
    landmarks.update(dt,focusX,focusZ);
    water.update(Math.min(dt,.1),regionAt(focusX,focusZ).biome,target);
    districts.update(dt,target);
    roads.update(dt,target);
    wards.update(dt,target);
    roadside.update(dt,target);
    creatures.update(dt,target);
    lean.update(cameraPosition??target);
  }
  async function ready(x=focusX,z=focusZ,{nearOnly=false}={}) {
    if(disposed)return false;
    focus(x,z);
    updateView(focusX,focusZ);
    const requestedCell=cell;
    const arrival=Promise.all([districts.ready(x,z),roads.ready(x,z),wards.ready(x,z)]);
    for(let n=0;n<9&&jobs.length&&cell===requestedCell&&!disposed;n++){
      if (nearOnly && jobs[0].phase !== 0) break;
      const job = jobs.shift();
      drain(job.work ?? build(job));
      if(n%2===1)await new Promise(resolve=>setTimeout(resolve,0));
    }
    await arrival;
    return !disposed&&cell===requestedCell;
  }
  const isWater=(x,z)=>heightAt(x,z)<waterLevelAt(x,z);
  const stopUpdate=ctx.addUpdate?.(update,40),stopRestore=ctx.bus?.on?.('render:restored',()=>flora.restore());
  function dispose(){
    if(disposed)return;
    disposed=true;
    stopUpdate?.();stopRestore?.();
    districts.dispose();
    roads.dispose();
    wards.dispose();
    roadside.dispose();
    lean.dispose();
    details.dispose();
    landmarks.dispose();
    for(const tile of chunks.values())unload(tile);
    chunks.clear();jobs.length=0;
    architecture.dispose();
    water.dispose();scene.remove(architecture,horizon);creatures.dispose();flora.dispose();outcrops.dispose();grass?.dispose();atlas.dispose();
    horizon.geometry.dispose();terrainMat.dispose();
    architecture.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();if(m.isInstancedMesh)m.dispose();}});
  }
  function stats() {
    let coverCells=0;
    for(const tile of chunks.values()){
      coverCells+=tile.visibleCoverCells;
    }
    return {terrainNodes:chunks.size,pending:jobs.length,trees:flora.stats(),coverCells,landmarks:landmarks.stats().pending,refining:lean.pending};
  }
  /** The nearest spot to (x, z), within `reach`, where nothing that grows or lies there stands in a circle of `r`. Undefined until that ground is built. */
  function room(x,z,r=1.3,reach=3.4) {
    const found=[]; for(const a of [-1,1])for(const b of [-1,1]){const t=chunks.get(Math.floor((x+a*6)/TILE)+','+Math.floor((z+b*6)/TILE));if(!t)return undefined;if(!found.includes(t))found.push(t);}
    const near=found.flatMap((t)=>t.solid).filter((s)=>Math.hypot(s[0]-x,s[1]-z)<s[2]+r+reach), gap=(px,pz)=>near.reduce((n,s)=>Math.min(n,Math.hypot(s[0]-px,s[1]-pz)-s[2]-r),9);
    let best=[x,z],most=gap(x,z); if(most>=0)return best;
    for(let d=.8;d<=reach;d+=.65)for(let k=0;k<10;k++){const px=x+Math.cos(k*.628)*d,pz=z+Math.sin(k*.628)*d,g=Math.abs(heightAt(px,pz)-heightAt(x,z))<.9?gap(px,pz):-9;if(g>=0)return [px,pz];if(g>most){most=g;best=[px,pz];}}
    return best;
  }
  return {dispose,room,wetness:districts.wetness,heightAt,normalAt,sampleTerrain,lavaAt,regionAt,groundAt:(x,z,y)=>ctx.collision?.groundAt(x,z,y)??heightAt(x,z),isWater,resolveTrunks:trunks.resolve,trunkHit:trunks.hit,waterLevel:SEA_LEVEL,waterLevelAt,focus,ready,update,architecture,water,stats,wind:{gust:0}};
}
export const init=initWorld;
