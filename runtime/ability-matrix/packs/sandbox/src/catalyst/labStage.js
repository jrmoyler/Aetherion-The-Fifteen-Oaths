import * as THREE from 'three';
import {LAYER} from '../core/Layers.js';
import { ReactionPresentation } from './presentation.js';

/** A WebGL context exists only while the lab is open. The arena keeps its own resources. */
export function createLabStage(host) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1420);
  scene.fog = new THREE.FogExp2(0x0b1420, 0.052);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 80);
  camera.layers.enable(LAYER.VFX);
  camera.position.set(4.1, 3.4, 5.1);
  camera.lookAt(0, 0.65, 0);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.domElement.dataset.catalystStage = '';
  renderer.domElement.setAttribute('aria-label', 'Isolated reaction stage. Reaction details appear in the timeline.');
  host.replaceChildren(renderer.domElement);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({color:0x243344, roughness:.82}));
  floor.rotation.x = -Math.PI / 2;
  const grid = new THREE.GridHelper(24, 48, 0x44586a, 0x344454);
  grid.position.y = .003;
  const light = new THREE.DirectionalLight(0xe3f0ff, 2.7);
  light.position.set(2, 7, 3);
  scene.add(floor, grid, light, new THREE.HemisphereLight(0xf0f5ff, 0x58728b, 1.7));
  const presentation = new ReactionPresentation(scene, {capacity: 8, reducedMotion: () => matchMedia('(prefers-reduced-motion: reduce)').matches});
  function draw(tick) {
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    if (renderer.domElement.clientWidth !== width || renderer.domElement.clientHeight !== height ||
        camera.aspect !== width / height) {
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    presentation.advance(tick);
    renderer.render(scene, camera);
  }
  function accept(record) {
    const def = record.resolution?.definition;
    if (!def?.role || !record.resolution.consequence?.activated) return;
    const x = record.regionId === 'west' ? -1.7 : record.regionId === 'east' ? 1.7 : 0;
    presentation.accept({
      key: record.eventId, eventId: record.eventId, parentId: record.parentId, id: def.id, form: def.presentation.form, element: def.element, role: def.role,
      x, y: .035, z: 0, intensity: record.intensity, tick: record.tick,
      durationTicks: def.durationTicks, directionX: x < 0 ? -1 : 1, directionZ: 0,
    });
  }
  return { draw, accept, reset: () => presentation.reset(), info: () => renderer.info.render,
    dispose() {
      presentation.dispose();
      floor.geometry.dispose(); floor.material.dispose();
      grid.geometry.dispose(); grid.material.dispose();
      renderer.dispose(); renderer.forceContextLoss(); host.replaceChildren();
    }
  };
}
