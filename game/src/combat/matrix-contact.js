// Confirmed reactions get two interlocking colours. Mutations have a separate
// silhouette so a simultaneous reaction and mutation can both be read.
import { Color, DynamicDrawUsage, InstancedMesh, MeshBasicMaterial, Object3D, OctahedronGeometry } from 'three';
import { MATRIX_ROWS } from '../../../shared/matrix.generated.js';

const motion = {
  damage:'burst', shield:'shell', status:'coil', interruption:'break', displacement:'push',
  'delivery-metamorphosis':'burst', morphogenesis:'coil', 'recursive-manifestation':'echo',
  bifurcation:'split', 'adaptive-persistence':'shell', absorption:'draw', reversal:'draw',
  'kinetic-adaptation':'push', 'phase-shift':'echo', transmutation:'coil', fusion:'draw',
  degradation:'sink', 'resonant-evolution':'echo', 'targeting-adaptation':'split', ascension:'rise',
};
const colors = new Map(MATRIX_ROWS.map(([id,tint])=>[id,new Color(tint)]));
const styles = new Map();
for (const [school,,,,contacts,mutations] of MATRIX_ROWS) {
  for (const [other,,family] of [...contacts,...mutations]) {
    const primary = colors.get(school);
    styles.set(school+'/'+other, {
      kind:motion[family], primary,
      secondary:colors.get(other) ?? primary.clone().lerp(new Color('#fff3cf'),.75),
    });
  }
}

export function createContacts(ctx) {
  const limit = ctx.quality?.name === 'low' ? 8 : 16;
  const live = [], pose = new Object3D();
  let mesh;
  function emit(event, x, y, z) {
    if (!Number.isFinite(x+y+z)) return;
    for (const id of [event.catalyst,event.mutation]) {
      const style = styles.get(id);
      if (!style) continue;
      if (live.length === limit) live.shift();
      live.push({style,x,y,z,t:0,mutated:id === event.mutation});
    }
  }
  function update(dt) {
    if (!live.length) return;
    if (!mesh) {
      mesh = new InstancedMesh(new OctahedronGeometry(1),
        new MeshBasicMaterial({toneMapped:false}), limit * 12);
      mesh.name = 'Matrix contact';
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      ctx.scene.add(mesh);
    }
    const reduced = ctx.actors?.orbit?.reducedMotion;
    let n = 0;
    for (let j=live.length-1; j>=0; j--) {
      const hit = live[j], {style,mutated} = hit;
      hit.t += dt / (mutated ? .69 : .5);
      const t = hit.t;
      if (t>=1) { live.splice(j,1); continue; }
      const phase = reduced ? .48 : t;
      const ring = 1 - (1-phase)**3;
      const count = reduced ? 6 : mutated ? 8 : 12;
      const size = (1 - t**3) * (reduced ? .76 : 1);
      for (let i=0;i<count;i++) {
        const sign = i%2 ? 1 : -1;
        let a = i * 2 * Math.PI / count, r = .38 + ring*.79;
        let h = .07 * sign, pitch = Math.PI/2, length = .2;
        switch (style.kind) {
          case 'burst': h += sign * ring*.29; pitch += sign*.38; break;
          case 'shell': r=.77; h+=sign*.24; pitch=.2; length=.31; break;
          case 'coil': a+=phase*2; r=.79; h+=.1*i-.42; pitch=1.12; break;
          case 'break': pitch=.2; h+=.84*ring; length=.32; break;
          case 'push': r+=ring*.5; length=.38; break;
          case 'echo': r+=sign*phase*.4; a+=sign*phase; pitch=0; break;
          case 'split': a=sign*Math.PI/2+.1*i-.35; h+=.13*i-.46; break;
          case 'draw': r=1.45-ring; h+=.28*(1-phase); break;
          case 'sink': h+=.38-phase; pitch=0; break;
          case 'rise': h+=ring; pitch=0; a+=ring; break;
        }
        pose.position.set(hit.x+Math.sin(a)*r,hit.y+h+(mutated ? .35 : 0),hit.z+Math.cos(a)*r);
        pose.rotation.set(pitch,a,0,'YXZ');
        pose.scale.set(.054*size,length*size,.054*size);
        pose.updateMatrix();
        mesh.setMatrixAt(n,pose.matrix);
        mesh.setColorAt(n++,sign>0 ? style.primary : style.secondary);
      }
    }
    mesh.count = n; mesh.visible = n > 0;
    if (n) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  }
  function dispose() {
    live.length = 0;
    if (!mesh) return;
    mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose();
    mesh = null;
  }
  return {emit,update,dispose};
}
