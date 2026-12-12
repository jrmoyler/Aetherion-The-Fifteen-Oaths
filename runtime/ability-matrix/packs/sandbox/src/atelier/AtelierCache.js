// Keep three elements' worth of recently selected Atelier effects on compact
// devices. An overlapping cast retains its lease until the manager retires it.
const retainedTypes = 15;

export function hasLimitedGraphicsMemory(device) {
  return device.deviceMemory == null ? device.maxTouchPoints > 0 : device.deviceMemory <= 2;
}

export class AtelierCache {
  constructor() {
    this.recent = new Set();
  }

  select(id, manager, warmed) {
    this.recent.delete(id);
    this.recent.add(id);
    for (const candidate of this.recent) {
      if (this.recent.size <= retainedTypes) break;
      const pool = manager.pools.get(candidate);
      if (candidate === id || pool?.activeCount) continue;
      pool?.dispose(ability => ability.dispose({ keepSharedGeometry: true }));
      this.recent.delete(candidate);
      warmed.delete('matrix-atelier/' + candidate);
    }
  }
}
