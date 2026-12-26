// Oath 02, frost. Winter Keeps the Count: a counting stance, every fourth entry is a verdict of ice.
// The Sealed Stacks: an archive of ice raised round the enemy, then shut.
export default {
  ninja(s, k) {
    const floor = s.follow(s.add(k.disc('frost', 'frost', 7.5))), cres = s.add(k.arc('frost', 8.5, 0.55, 0.3)), pips = s.follow(s.add(k.solid('frost', k.geo.spike, { count: 4, color: '#bfe9ff', glowAmt: 0.9, rough: 0.2 })), 4.4);
    const spikes = s.add(k.solid('frost', k.geo.spike, { count: 9, color: '#d6f2ff', glowAmt: 0.55, rough: 0.15, metal: 0.3 })), ring = s.add(k.ring('frost', 0.16)), chips = s.add(k.motes('frost', 'burst', 240, 4, 3, 0.45));
    const snow = s.opt(1, () => s.follow(k.motes('frost', 'fall', 320, 6.5, 5, 0.3))), mist = s.opt(2, () => k.pillar('frost', 'vapour', 3, 4, 0.6)), lamp = s.add(k.light('frost', 6));
    let count = 0; s.linger = 1.5; s.stay(floor); s.air(pips);
    const show = () => { for (let i = 0; i < 4; i++) { const a = i * 1.5708; const on = i < count; pips.place(i, Math.sin(a) * 1.2, 0, Math.cos(a) * 1.2, a, on ? 1.1 : 0.45, on ? 1.7 : 0.6, on ? 1.1 : 0.45, 3.14159); } };
    s.on('start', (e) => { count = 0; s.at(floor, e.x, e.z); s.go(floor.u.uGrow, 1.2, 0.5, 0, 'out', 0); s.at(snow, e.x, e.z); pips.mesh.visible = true; show(); s.ringOut(ring, e.x, e.z, 0.5, 7.5, 0.4); s.pulse(mist, e.x, e.z, { grow: 0.3, hold: 0.3, fade: 0.8 }); });
    s.on('stance', (e) => { pips.mesh.visible = true; show(); });
    s.on('entry', (e) => { count = e.count ?? count + 1; show(); });
    s.on('crescent', (e) => { cres.mesh.rotation.y = Math.atan2(e.dx, e.dz); s.pulse(cres, e.x, e.z, { grow: 0.16, hold: 0.05, fade: 0.3 }); });
    s.on('verdict', (e) => { count = 0; show(); s.at(spikes, e.x, e.z); s.ringOf(spikes, 8, 2.2, 5, 1.9, 0.45); spikes.place(8, 0, 0, 0, 0, 2.6, 8.5, 2.6); s.rise(spikes, 1, 0.16, { hold: 1.8 });
      s.ringOut(ring, e.x, e.z, 0.5, 8, 0.45); s.puff(chips, e.x, e.z, 0.7, 1); s.pulse(mist, e.x, e.z, { grow: 0.3, hold: 0.4, fade: 0.8 }); s.flash(lamp, e.x, e.z, 2.5, 1); });
  },
  sorcerer(s, k) {
    const stacks = s.add(k.solid('frost', k.geo.slab, { count: 14, color: '#9fd4f2', glowAmt: 0.45, rough: 0.12, metal: 0.25, opacity: 0.9 })), floor = s.add(k.disc('frost', 'frost', 7)), seal = s.add(k.disc('frost', 'sigil', 7));
    const dome = s.add(k.dome('frost', 'frost', 7)), ring = s.add(k.ring('frost', 0.2)), chips = s.add(k.motes('frost', 'burst', 380, 8, 5, 0.5)), cold = s.add(k.shade('frost', 10, 0.45));
    const snow = s.opt(1, () => k.motes('frost', 'fall', 420, 7, 7, 0.3)), mist = s.opt(1, () => k.pillar('frost', 'vapour', 7, 3, 0.5)), lamp = s.add(k.light('frost', 8, 30));
    seal.u.uB.value = 6;
    s.on('start', (e) => s.pulse(seal, e.x, e.z, { hold: -1 }));
    s.on('raise', (e) => { const r = e.r ?? 7; s.at(stacks, e.x, e.z); s.ringOf(stacks, 14, r, 5.5, 1.7); s.rise(stacks, 1, 0.45); s.at(floor, e.x, e.z); s.go(floor.u.uGrow, 1.2, 0.6, 0, 'out', 0); s.at(cold, e.x, e.z); s.go(cold.u.uGrow, 1, 0.5, 0, 'out', 0);
      s.at(dome, e.x, e.z); s.go(dome.u.uGrow, 1, 0.6, 0.2, 'out', 0); s.at(snow, e.x, e.z); s.at(mist, e.x, e.z); if (mist) s.go(mist.u.uGrow, 1, 0.8, 0, 'out', 0); });
    s.on('collapse', (e) => { const r = e.r ?? 7; s.run((v) => s.ringOf(stacks, 14, v, 5.5, 1.7, -0.5 * (1 - v / r)), r, r * 0.25, 0.22, 0, 'in'); s.out(stacks, 0.6, 0.6); s.out(dome, 0.3); s.out(seal, 0.6);
      s.ringOut(ring, e.x, e.z, 1, r * 1.5, 0.55, 0.2); s.puff(chips, e.x, e.z, 0.9, 1.5, 0.2); s.flash(lamp, e.x, e.z, 3, 1.3); });
  },
};
