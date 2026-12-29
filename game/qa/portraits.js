import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AssetLibrary, BodyFactory } from '../src/three/models.js';
import { dressDenizen } from '../src/three/denizens.js';
import { castRole, dyesOf } from '../src/three/townsfolk/cast.js';
import { dyeCloth } from '../src/three/townsfolk/dye.js';
import { OATH_BY_ID } from '@shared/oaths.js';
import { CREATURES } from '@shared/creatures.js';
import { installAnimGraph } from '../src/three/anim-graph.js';
import { addContactShadow } from '../src/three/contactShadow.js';

const r = new T.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
r.setSize(512,560);
r.shadowMap.enabled=true;
r.shadowMap.type=T.PCFShadowMap;
r.toneMapping=T.ACESFilmicToneMapping;
const scene=new T.Scene(), camera=new T.OrthographicCamera();
scene.background=new T.Color('#202b3b');
scene.fog=new T.FogExp2('#202b3b',.018);
const pm=new T.PMREMGenerator(r), room=new RoomEnvironment();
scene.environment=pm.fromScene(room,.035).texture;
scene.environmentIntensity=.38;
room.dispose(); pm.dispose();
const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:0x424d5a,roughness:.84}));
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
const key=new T.DirectionalLight(0xffe1bc,3.15), rim=new T.DirectionalLight(0x99cfff,3.8);
key.position.set(-4,7,5); rim.position.set(2,3,-4);
key.castShadow=true;key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera,{left:-4,right:4,bottom:-4,top:4,near:.1,far:18});
key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.0003;key.shadow.normalBias=.009;
scene.add(floor,key,rim,new T.HemisphereLight(0xdbeaff,0x93735a,1.25));
const assets=new AssetLibrary({assetBase:'/assets/'}), factory=new BodyFactory({quality:{name:'high'}});
const kit=await assets.load('/assets/denizens.glb');
const roles=['warden','artisan','trainer','quartermaster','chronicler','oathkeeper'];
export const names=[...roles,...CREATURES.map(c=>c.id)];
// Keep just one off-scene body until its successor has rendered. Releasing the
// last material between samples would evict shared shader programs each time.
let previous;
export function release() {
  previous?.dispose();
  previous = null;
}

export async function render(id,frameCount=1){
  const creature=CREATURES.find(c=>c.id===id), role=roles.indexOf(id)>=0?id:null;
  const oath=creature?.oath??'oath-'+String([1,4,5,8,9,11][roles.indexOf(role)]??Number(id.slice(5,7))).padStart(2,'0');
  const cls=role?undefined:id.slice(8);
  const desc={kind:creature?'mob':role?'npc':'player',identity:id,role,model:creature?.id,oath,cls:creature?undefined:cls,noWeapon:!!role};
  const gltf=await assets.load(creature?await assets.creatureUrl(creature.archetype,oath,creature.role==='boss'?creature.id:null):role?assets.folkUrl(castRole(role,oath)):assets.characterUrl(oath+'-'+cls));
  const root=new T.Group();scene.add(root);
  const b=factory.createGltf(gltf,desc,root);
  if(creature)dressDenizen(b,desc,kit);
  if(role)dyeCloth(b.meshes.find(m=>m.isSkinnedMesh),...dyesOf(oath,castRole(role,oath),OATH_BY_ID[oath].palette));
  const graph=installAnimGraph(b,gltf,{kind:desc.kind,creature,role,quality:'high',ground:()=>0});
  const contact=addContactShadow({root,body:b,creature,visible:true},.55,true);
  for(let i=0;i<18;i++)graph.update(1/30);
  const yaw=['hound','boar','stag','raptor','drake','serpent'].includes(creature?.archetype)?1.03:.36;
  camera.position.set(Math.sin(yaw)*8,1.5,Math.cos(yaw)*8);
  camera.lookAt(0,0,0);camera.updateMatrixWorld();
  root.updateMatrixWorld(true);
  const bounds=new T.Box3(),v=new T.Vector3();
  root.traverseVisible(m=>{
    if(!m.isMesh)return;
    const p=m.geometry.attributes.position;
    for(let i=0;i<p.count;i++)bounds.expandByPoint(m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld).applyMatrix4(camera.matrixWorldInverse));
  });
  const size=bounds.getSize(v), h=Math.max(size.x*560/512,size.y)*(frameCount>1?.74:.56);
  if(!Number.isFinite(h)||h<=0)throw Error('Invalid pose '+id);
  const middle=bounds.getCenter(v);
  Object.assign(camera,{left:middle.x-h*512/560,right:middle.x+h*512/560,bottom:middle.y-h,top:middle.y+h,near:.05,far:70});
  camera.updateProjectionMatrix();
  const frames=[];
  for(let f=0;f<frameCount;f++){
    if(f===1)graph.playAnim(role?'interact':creature?'attack':'attack_1');
    if(f)for(let i=0;i<3;i++)graph.update(1/30);
    root.updateMatrixWorld(true);
    contact.update(()=>0,()=>-Infinity,f/10);
    r.render(scene,camera);
    frames.push(r.domElement.toDataURL('image/jpeg',.94).split(',')[1]);
  }
  contact.dispose();root.removeFromParent();
  release();previous=b;
  return frames;
}
