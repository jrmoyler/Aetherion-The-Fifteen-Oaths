// Short, local contact details for the existing Matrix combo rigs. The native
// rig owns silhouette, exposure, duration and all combat. These never cast.
const accents = new Map([
  ['earth|fire', 431],    // Magma Geyser
  ['earth|water', 583],  // Mud Geyser
  ['fire|water', 612],   // Scalding Steam
  ['fire|frost', 458],   // Frozen Shatter
  ['frost|water', 466],  // Ice Fissure
  ['storm|water', 517],  // Water Conduction
  ['crystal|force', 345] // Crystal Shatter
]);

export class ReactionAccent {
  constructor(scene, prepare) {
    this.scene = scene;
    this.prepare = prepare;
    this.effect = null;
    this.ticket = 0;
  }

  sync(elements) {
    const id = accents.get(elements.join('|'));
    if (id === this.id) return;
    this.clear();
    if (!id) return;
    this.id = id;
    this.age = 0;
    const ticket = this.ticket;
    // Skip late downloads. A delayed splash must never appear on a new combo.
    this.prepare(id).then(make => {
      if (ticket !== this.ticket || this.age > 0.45) return;
      const fx = this.effect = make({ mobile: true });
      fx.group.position.set(this.scene.x, 0.03, this.scene.z);
      fx.group.scale.setScalar(Math.max(0.25, Math.min(0.72, this.scene.radius / 6)));
      this.scene.group.add(fx.group);
      this.update(0);
    }).catch(error => {
      if (ticket === this.ticket) this.clear();
      console.warn('[Eteru] Contact detail unavailable', error);
    });
  }

  update(dt) {
    if (!this.id) return;
    this.age += dt;
    if (this.age >= 1.25) this.clear();
    else if (this.effect) this.effect.update(this.effect.duration * this.age / 1.25);
  }

  clear() {
    this.ticket++;
    this.effect?.dispose();
    this.effect = null;
    this.id = null;
  }
}
