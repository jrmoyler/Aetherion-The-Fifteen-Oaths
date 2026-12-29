import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Box3, Matrix4, Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { craftKit } from './wardKit.js';
import { buildWard } from './wardArchitecture.js';
import { wards } from '../../../shared/ward-plan.js';
// The sculpts carry pictures, which only a browser can decode.
const pictures=()=>({name:'EXT_texture_webp',loadTexture:async()=>new Texture()});

async function read(name) {
  const bytes=readFileSync(new URL('../../public/districts/'+name+'.glb',import.meta.url));
  if(name==='Canopy')assert.ok(bytes.length<700*1024);
  const gltf=await new GLTFLoader().register(pictures).setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  return gltf.scene;
}
const [model,canopy]=await Promise.all(['Craft','Canopy'].map(read));

test('Blender arcade meshes load with UVs, colours and finite geometry',()=>{
  const kit=craftKit(model,{},canopy);
  for(const key of ['Arcade','Silk','SilkHem','Windrose','Pendant']){
    const geometry=kit.geo[key];
    assert.equal(geometry,canopy.getObjectByName(key).geometry);
    const {position}=geometry.attributes;
    for(const name of ['position','color','normal','uv']){
      const attr=geometry.attributes[name];
      assert.equal(attr.count,position.count);
      assert.ok(attr.array.every(Number.isFinite));
    }
    assert.ok(geometry.index.count>3 && geometry.index.array.every(i=>i<position.count));
  }
  kit.dispose();
});

test('all streets preserve the clear centre lane and the alternate mobile path',()=>{
  const regular=craftKit(model,{},canopy);
  const mobile=craftKit(model);
  const transform=new Matrix4();
  const bounds=new Box3();
  for(const ward of wards){
    for(const kit of [regular,mobile]){
      const work=buildWard(kit,ward);
      work.update(1,0,true);
      const arch=work.group.getObjectByName('Arcade · brass');
      if(kit===mobile){
        assert.equal(arch,undefined);
        assert.equal(work.group.getObjectByName('aureole · halo'),undefined);
      }else{
        assert.ok(arch.count>=2);
        for(const mesh of work.group.children){
          if(!/^(Arcade|Silk|SilkHem|Pendant) · /.test(mesh.name))continue;
          mesh.geometry.computeBoundingBox();
          for(let i=0;i<mesh.count;i++){
            mesh.getMatrixAt(i,transform);
            bounds.copy(mesh.geometry.boundingBox).applyMatrix4(transform);
            if(bounds.max.x>=-2 && bounds.min.x<=2)assert.ok(bounds.min.y>4,ward.site.id+' '+mesh.name);
          }
        }
      }
      work.dispose();
    }
  }
  regular.dispose();
  mobile.dispose();
});
