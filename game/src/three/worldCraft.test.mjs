import test from 'node:test';
import assert from 'node:assert/strict';
import { bakeScan, packScan, detailSurface } from './surfaceScans.js';
import { Builder, Frame, pack } from './architecture/builder.js';
import { getProtos, treeProto, planterProto, vineProto } from './architecture/kit.js';

test('mineral detail leaves other soil layers, height and contact shade intact', () => {
  const base = [144,104,48,255];
  const scan = packScan(base,[195,65,200,255],[127,64,0,255]);
  assert.deepEqual([...scan],[96,195,65,64]);
  const colour = new Uint8Array([...base,...base,...base]);
  const relief = new Uint8Array(12).fill(128);
  bakeScan(scan,colour,relief,null,1,4);
  assert.deepEqual([...colour],[...base,108,78,36,255,...base]);
  assert.deepEqual([...relief],[128,128,128,128,195,65,128,64,128,128,128,128]);
});

test('architecture conserves tint ratios and tangent normal length with scanned roughness', () => {
  const albedo = new Uint8Array([100,150,200,255]);
  const normal = new Uint8Array([128,128,255,255]);
  const roughness = new Uint8Array([154,154,154,255]);
  bakeScan([128,255,0,64],albedo,normal,roughness,.7);
  assert.deepEqual([...albedo],[100,150,200,255]);
  assert.deepEqual([...roughness],[91,91,91,255]);
  const length = Math.hypot(...[...normal].slice(0,3).map(v=>v/127.5-1));
  assert.ok(Math.abs(length-1) < .01);
  assert.ok(normal[0]>128 && normal[1]<128 && normal[2]>128);
  // Headless scene generation needs neither a DOM nor network access.
  detailSurface('bank', {}, {}, null, 1);
});

test('a hanging standard has an anchored top, folded hem and unit-length normals', () => {
  const b = new Builder(new Frame());
  b.cloth('flag',0,5,0,2,3,0,8,6);
  const {p, n, u, e} = pack(b.buckets.get('flag'));
  for (let i = 0; i < p.length/3; i++) {
    const loose = e[4*i+1];
    assert.ok(Math.abs(Math.hypot(...n.slice(3*i,3*i+3))-1) < 1e-6);
    assert.ok(Math.abs(loose-1+u[2*i+1]) < 1e-6);
    if (i < 9) assert.ok(loose === 0 && p[3*i+2] === 0);
    else assert.ok(p[3*i+2] < 0);
  }
});

test('all town foliage stays within two instanced materials and a bounded triangle count', () => {
  const names = ['broad','pine','cypress','palm'].map(kind=>treeProto(kind,'bark','leaves'));
  names.push(planterProto('stone','leaves'),vineProto('stem','leaves'));
  for (const name of names) {
    const parts = getProtos()[name].parts();
    assert.equal(parts.length,2);
    assert.equal(parts,getProtos()[name].parts());
    const leaf = parts.find(p=>p.mat==='leaves').geometry;
    assert.ok(leaf.index.count/3 <= 600);
    for (const attr of Object.values(leaf.attributes)) assert.ok(attr.array.every(Number.isFinite));
  }
});
