import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { combatFloor } from './surface.js';
import { lineWindup, zoneWindup } from '../three/combat-trails.js';

test('warnings prefer a reachable bridge deck and float clear of open water beneath it', () => {
  const world = { groundAt: (x,z,y) => y >= 7 ? 7 : -8, waterLevelAt:()=>3.4 };
  assert.equal(combatFloor(world,0,0,7.2),7);
  assert.equal(combatFloor(world,0,0,2.3),3.53);
  const scene = new Scene();
  const line = lineWindup(scene,world,new Vector3(0,2.3,0),new Vector3(0,0,1),12,1,'red');
  const zone = zoneWindup(scene,world,new Vector3(0,3.53,5),3,'blue');
  scene.updateMatrixWorld();
  let vertices=0;
  scene.traverse(mesh=>{
    const attr=mesh.geometry?.attributes?.position;
    if (!attr) return;
    for (let i=0;i<attr.count;i++) {
      const point=new Vector3().fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld);
      assert.ok(point.y>3.53);
      vertices++;
    }
  });
  assert.ok(vertices>100);
  line.dispose(); zone.dispose();
});
