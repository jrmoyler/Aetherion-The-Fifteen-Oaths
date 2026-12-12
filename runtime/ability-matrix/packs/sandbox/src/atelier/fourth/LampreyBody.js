import {
  BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute,
  Mesh, MeshStandardMaterial
} from 'three';

const sides = 12;

// A single tapered skin follows the swimming vertebrae. Colour the body in
// anatomical coordinates so the pale flank stays connected through each bend.
export class LampreyBody {
  constructor(group, vertebrae) {
    this.vertebrae = vertebrae;
    const count = vertebrae.length;
    const positions = new Float32BufferAttribute(new Float32Array(count*sides*3),3);
    positions.setUsage(DynamicDrawUsage);
    const colors = [], indices = [];
    const dorsal = new Color('#491329'), flank = new Color('#bb3e47'), belly = new Color('#ee9d87');
    for (let row=0; row<count; row++) {
      for (let col=0; col<sides; col++) {
        const y = Math.sin(2*Math.PI*col/sides);
        const color = y > .45 ? dorsal : y < -.4 ? belly : flank;
        const scale = row % 3 === 1 ? .78 : 1;
        colors.push(color.r*scale,color.g*scale,color.b*scale);
        if (row === count-1) continue;
        const a = row*sides+col,b = row*sides+(col+1)%sides;
        indices.push(a,a+sides,b,b,a+sides,b+sides);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position',positions);
    geometry.setAttribute('normal',new Float32BufferAttribute(new Float32Array(count*sides*3),3).setUsage(DynamicDrawUsage));
    geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);
    const material = new MeshStandardMaterial({
      vertexColors:true, roughness:.26, metalness:.12, emissive:'#42131b', emissiveIntensity:.2
    });
    this.mesh = new Mesh(geometry,material);
    this.mesh.frustumCulled = false;
    group.add(this.mesh);
  }

  follow(scale) {
    this.mesh.visible = scale > .015;
    if (!this.mesh.visible) return;
    const { position: p, normal: n } = this.mesh.geometry.attributes;
    for (const [i,joint] of this.vertebrae.entries()) {
      const taper = 1 - i/(this.vertebrae.length-1);
      const r = joint.visible ? scale*(.035+.43*taper**.54) : 0;
      const yaw=joint.rotation.y, lateralX=Math.cos(yaw), lateralZ=-Math.sin(yaw);
      for(let k=0; k<sides; k++) {
        const angle=2*Math.PI*k/sides, nx=Math.cos(angle), ny=Math.sin(angle)/.78;
        const across=nx*r, length=Math.hypot(nx,ny);
        p.setXYZ(i*sides+k,joint.position.x+across*lateralX,
          joint.position.y+.78*r*Math.sin(angle),joint.position.z+across*lateralZ);
        n.setXYZ(i*sides+k,nx*lateralX/length,ny/length,nx*lateralZ/length);
      }
    }
    p.needsUpdate=true;
    n.needsUpdate=true;
  }
}
