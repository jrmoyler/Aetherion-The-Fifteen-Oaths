import {
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshStandardMaterial,
  Object3D,
  Vector2,
  Float32BufferAttribute
} from 'three';
import { installSurfaceFinish } from './SurfaceFinish.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYER } from '../../../core/Layers.js';

const pose = new Object3D();
const tint = new Color();
const white = new Color(0xffffff);

/** Bake locally oriented, individually coloured surfaces into one draw geometry. */
export function surface(source, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const geometry = source.index ? source.toNonIndexed() : source;
  if (geometry !== source) source.dispose();
  geometry.deleteAttribute('uv');
  geometry.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
  tint.set(color);
  const values = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < values.length; i += 3) tint.toArray(values, i);
  geometry.setAttribute('color', new Float32BufferAttribute(values, 3));
  return geometry;
}

export const turned = (profile, sides = 24) =>
  new LatheGeometry(
    profile.map(([radius, y]) => new Vector2(radius, y)),
    sides
  );

export function sculpture(parts, count, animate) {
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  const material = new MeshStandardMaterial({ vertexColors: true });
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.layers.set(LAYER.WORLD);
  mesh.receiveShadow = true;
  mesh.visible = false;
  mesh.frustumCulled = false;
  let finishInstalled = false;
  const local = new Matrix4();
  const scale = new Matrix4();
  return {
    mesh,
    update(cast, st, c, g) {
      mesh.visible = st.fade * c.heroOpacity * g.opacity > 0.015 && cast.isActive;
      if (!mesh.visible) return;
      if (!finishInstalled) {
        installSurfaceFinish(material, cast.element);
        finishInstalled = true;
      }
      // Former energy rigs have no PBR controls in existing presets.
      material.roughness = c.heroRough ?? 0.48;
      material.metalness = c.heroMetal ?? 0.42;
      material.color.set(c.colorHeroA).lerp(white, 0.75);
      material.emissive.set(c.colorHeroB);
      material.emissiveIntensity = 0.028 * c.heroGlow * g.glow;
      mesh.castShadow = (c.heroShadow ?? 1) >= 0.5;
      mesh.position.copy(cast.origin);
      mesh.rotation.y = Math.atan2(cast.direction.x, cast.direction.z);
      const emergence = Math.min(1, cast.age * 10);
      const size =
        Math.min(c.heroSize, c.heroMaxHeight) *
        emergence *
        Math.min(1, st.fade * 3) *
        Math.min(1, c.heroOpacity * g.opacity) *
        g.shaderIntensity;
      scale.makeScale(size, size, size);
      for (let i = 0; i < count; i++) {
        pose.position.set(0, 0, 0);
        pose.rotation.set(0, 0, 0, 'XYZ');
        pose.scale.set(1, 1, 1);
        animate(pose, i, count, cast, st, c);
        pose.updateMatrix();
        local.multiplyMatrices(pose.matrix, scale);
        mesh.setMatrixAt(i, local);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    }
  };
}

/** Attach an independently moving set of instances in the lead mesh's cast frame. */
export function assembly(lead, moving) {
  lead.mesh.add(moving.mesh);
  return {
    mesh: lead.mesh,
    update(cast, state, config, globals) {
      lead.update(cast, state, config, globals);
      moving.update(cast, state, config, globals);
      moving.mesh.position.set(0, 0, 0);
      moving.mesh.rotation.set(0, 0, 0);
    },
    dispose() {
      moving.dispose();
      lead.dispose();
    }
  };
}
