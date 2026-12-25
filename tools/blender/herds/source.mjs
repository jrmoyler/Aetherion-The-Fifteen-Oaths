// Bring the exact in-game surfaces, scale, pigment and gait landmarks into Blender.
import * as BT from '../../../game/src/three/biome-creatures.generated.js';
const stock = {};
function add(name, geo, measures) {
  const {position, color} = geo.attributes;
  stock[name] = { ...measures, p: [...position.array], c: [...color.array], i: [...geo.index.array] };
}
for (const [name, o] of Object.entries(BT.VIL_BEASTS)) if (name !== 'pig') add(name, BT.savannaBeastGeo(o), o);
for (const [name, o] of Object.entries(BT.savannaBeasts)) add(name, BT.savannaAnimalGeo(o), o);
for (const name of ['moose','caribou']) {
  const k = name === 'moose' ? 1 : .72;
  add(name, BT.taigaDeerGeo(k < 1), {k, r:.55*k, leg:1.24*k, body:2.24*k, head:.83*k});
}
process.stdout.write(JSON.stringify(stock));
