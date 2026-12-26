// Oath 15, tech. Hammerfall Protocol: a marked line, and a hammer down on each mark in order.
// Railbreaker: a charge held to the green, then one line through everything.
export default {
  ninja(s, k) {
    const hammers = s.add(k.solid('force', k.geo.hammer, { count: 5, color: '#5a5f6a', glowAmt: 0.45, rough: 0.35, metal: 0.95, flat: false })), lane = s.add(k.disc('force', 'grid', 1)), rings = [0, 1].map(() => s.add(k.ring('force', 0.25)));
    const dents = [0, 1].map(() => s.add(k.disc('force', 'crack', 4))), sparks = s.add(k.motes('force', 'burst', 300, 5, 4, 0.45)), weld = s.add(k.strand('tech', 0.5, 0.5)), drop = s.add(k.pillar('force', 'light', 1.2, 22, 0.6));
    const dust = s.opt(1, () => k.motes('earth', 'fountain', 260, 5, 2.5, 0.5)), lamp = s.add(k.light('force', 7));
    let px = 0, pz = 0, has = false;
    s.on('start', () => { has = false; });
    s.on('call', (e) => { const n = e.strokes ?? 5, len = (e.first ?? 3) + (n - 1) * (e.spacing ?? 3) + (e.r ?? 3.6), cx = e.x + e.dx * len / 2, cz = e.z + e.dz * len / 2; lane.mesh.scale.set(e.r ?? 3.6, 1, len / 2); lane.mesh.rotation.y = Math.atan2(e.dx, e.dz); s.at(lane, cx, cz); s.go(lane.u.uGrow, 1.2, 0.3, 0, 'out', 0);
      s.at(hammers, e.x, e.z); hammers.mesh.scale.set(1, 1, 1); for (let i = 0; i < 5; i++) hammers.place(i, 0, -90, 0, 0, 0.001, 0.001, 0.001); });
    s.on('stroke', (e) => { const i = e.i % 5, hp = hammers.mesh.position, gy = s.ground(e.x, e.z) - hp.y, r = e.r ?? 3.6, w = e.weld ? 1.25 : 1;
      s.pulse(drop, e.x, e.z, { grow: 0.08, hold: 0.02, fade: 0.25 }); s.run((v) => hammers.place(i, e.x - hp.x, gy + v, e.z - hp.z, i * 0.9, 2.4 * w, 2.4 * w, 2.4 * w), 26, 0, 0.1, 0, 'in', () => {
        s.ringOut(rings[e.i % 2], e.x, e.z, 0.5, r * 1.4 * w, 0.4); s.pulse(dents[e.i % 2], e.x, e.z, { grow: 0.1, hold: 1.2, fade: 0.8 }); s.puff(sparks, e.x, e.z, 0.6, 0.5); s.puff(dust, e.x, e.z, 0.8); s.flash(lamp, e.x, e.z, 2.5, 0.8 * w, 0.4);
        if (e.weld && has) s.beam(weld, px, pz, 0.4, e.x, e.z, 0.4, { grow: 0.08, hold: 0.2, fade: 0.4 }); px = e.x; pz = e.z; has = true;
        s.run((v) => hammers.place(i, e.x - hp.x, gy, e.z - hp.z, i * 0.9, 2.4 * w, v, 2.4 * w), 2.4 * w, 0.001, 0.3, 0.5, 'in'); });
      if (e.i >= 4) s.out(lane, 0.6, 0.3); });
  },
  sorcerer(s, k) {
    const gauge = s.follow(s.add(k.disc('tech', 'grid', 3))), sight = s.add(k.strand('tech', 0.08, 0)), slug = s.add(k.strand('tech', 1.6, 0.04)), arc = s.add(k.strand('storm', 0.5, 0.9, 0.8)), core = s.opt(1, () => k.strand('light', 0.5, 0, 0.9));
    const rings = [0, 1, 2].map(() => s.add(k.ring('tech', 0.2))), charge = s.follow(s.add(k.motes('tech', 'orbit', 300, 2.4, 2, 0.3)), 0.6), exit = s.add(k.motes('tech', 'burst', 320, 6, 4, 0.45));
    const burn = s.opt(1, () => k.disc('tech', 'crack', 3.5)), vent = s.opt(1, () => k.pillar('tech', 'vapour', 1.4, 4, 0.6)), lamp = s.add(k.light('tech', 9, 34));
    let full = 1.4, t0 = -1;
    s.on('start', (e) => { t0 = -1; const L = s.def.range || 30; s.beam(sight, e.x, e.z, 1.3, e.x + e.dx * L, e.z + e.dz * L, 1.3, { grow: 0.2, hold: -1 }); });
    s.on('charge', (e) => { full = e.full ?? 1.4; t0 = s.t; if (s.casterAt) { s.at(gauge, s.casterAt.x, s.casterAt.z); s.at(charge, s.casterAt.x, s.casterAt.z); } gauge.u.uGrow.value = 1.2; });
    s.on('shot', (e) => { t0 = -1; s.hide(sight); s.out(gauge, 0.4); s.out(charge, 0.2); const g = e.grade === 'green' ? 1.5 : e.grade === 'vent' ? 0.6 : 1, f = e.from, to = e.to; slug.u.uA.value = 1.6 * g; if (core) core.u.uA.value = 0.5 * g;
      s.beam(slug, f.x, f.z, 1.3, to.x, to.z, 1.3, { grow: 0.05, hold: 0.12, fade: 0.45 }); s.beam(core, f.x, f.z, 1.3, to.x, to.z, 1.3, { grow: 0.04, hold: 0.2, fade: 0.3 }); s.beam(arc, f.x, f.z, 1.3, to.x, to.z, 1.3, { grow: 0.08, hold: 0.25, fade: 0.5 });
      for (let i = 0; i < 3; i++) { const u = (i + 1) / 4; s.ringOut(rings[i], f.x + (to.x - f.x) * u, f.z + (to.z - f.z) * u, 0.3, 3 * g, 0.4, 0.03 * i); }
      s.puff(exit, to.x, to.z, 0.7, 1.3); s.pulse(burn, f.x, f.z, { grow: 0.1, hold: 1, fade: 0.8 }); s.pulse(vent, f.x, f.z, { grow: 0.3, hold: 0.3, fade: 0.7, delay: 0.15 }); s.flash(lamp, f.x, f.z, 2, 0.8 * g, 0.6); });
    s.each(() => { if (t0 >= 0) gauge.u.uA.value = Math.min(1, (s.t - t0) / full); });
  },
};
