// Icons of code-built weapons: each is drawn once on a small off-screen canvas and kept as a data URL.
// One renderer serves every icon and is released when the queue has been empty for a while, so the
// character window does not hold a second WebGL context open. Loaded on demand by ui/icons.js.
import { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Box3, Vector3, SRGBColorSpace, ACESFilmicToneMapping } from 'three';
import { buildProceduralWeapon, tickForge } from './index.js';
import { weaponEntry } from './contract.js';

const SIZE = 128, done = new Map();
let stage = null, idle = 0;
function open() {
  clearTimeout(idle);
  if (stage) return stage;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false); renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping;
  const scene = new Scene(); scene.add(new HemisphereLight('#dfe9ff', '#3a3228', 1.6));
  const key = new DirectionalLight('#fff2d8', 2.6); key.position.set(-1.5, 2, 3); scene.add(key);
  return stage = { renderer, scene, camera: new PerspectiveCamera(24, 1, .05, 30), canvas };
}
function close() { idle = setTimeout(() => { stage?.renderer.dispose(); stage?.renderer.forceContextLoss?.(); stage = null; }, 4000); }

/** Data URL (PNG, transparent) of a code-built weapon at a rarity, or null when the key is not one or WebGL fails. */
export function forgeIcon(key, rarity = 0) {
  const id = `${key}:${rarity}`;
  if (done.has(id)) return done.get(id);
  const entry = weaponEntry(key);
  let url = null;
  if (entry?.build) try {
    const { renderer, scene, camera, canvas } = open();
    const weapon = buildProceduralWeapon(entry, { lod: 2, rarity });
    // Lie the piece across the tile on its diagonal, as the forged previews do.
    weapon.rotation.z = -Math.PI / 4; scene.add(weapon); weapon.updateMatrixWorld(true);
    const box = new Box3().setFromObject(weapon), centre = box.getCenter(new Vector3()), size = box.getSize(new Vector3());
    const reach = Math.max(size.x, size.y) * .5 / Math.tan(camera.fov * Math.PI / 360) * 1.08 + size.z;
    camera.position.set(centre.x + reach * .18, centre.y + reach * .08, centre.z + reach); camera.lookAt(centre);
    tickForge(0, 1.7); renderer.render(scene, camera);
    url = canvas.toDataURL('image/png');
    weapon.userData.dispose();
  } catch (error) { console.warn('[forge] Icon unavailable', key, error); }
  close();
  done.set(id, url);
  return url;
}
