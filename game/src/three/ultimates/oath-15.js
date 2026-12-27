// Oath 15, tech. Hammerfall Protocol: a marked line, and a hammer down on each mark in order.
// Railbreaker: a charge held to the green, then one line through everything.
export default {
  ninja(s, k) {
    const W = 2.6;
    const hammers = s.stay(s.add(k.solid('force', k.geo.maul, { count: 5, color: '#7d848f', glowAmt: 0.1, rough: 0.45, metal: 0.35 }))), slabs = s.stay(s.add(k.solid('earth', k.geo.slab, { count: 20, color: '#5b5348', glowAmt: 0.06, rough: 0.95 }))), lane = s.add(k.disc('force', 'grid', 1));
    const seam = s.stay(s.add(k.disc('fire', 'crack', 1))), dents = [0, 1].map(() => s.stay(s.add(k.disc('fire', 'molten', 4.2)))), ring = s.add(k.ring('force', 0.25)), sparks = s.add(k.motes('fire', 'burst', 320, 6, 6, 0.5)), drop = s.add(k.pillar('force', 'light', 1.4, 24, 0.6));
    const ring2 = s.opt(1, () => k.ring('force', 0.25)), dust = s.opt(1, () => k.motes('earth', 'fountain', 260, 6, 4, 0.55)), weld = s.opt(1, () => k.strand('fire', 0.7, 0.4)), lamp = s.add(k.light('force', 7));
    const hx = [0, 0, 0, 0, 0], hz = [0, 0, 0, 0, 0], hh = [0, 0, 0, 0, 0]; let px = 0, pz = 0, has = false, up = 0; s.linger = 1.8;
    const put = (i) => hammers.place(i, hx[i], hh[i] + up, hz[i], 0.6 + i * 0.4, W, W, W);
    // the marked line: grid, the seam it will become, and five drivers waiting above their marks
    const lay = (x, z, dx, dz, first, sp, r) => { const len = first + 4 * sp + r, cx = x + dx * len / 2, cz = z + dz * len / 2, a = Math.atan2(dx, dz); lane.mesh.scale.set(r, 1, len / 2); lane.mesh.rotation.y = a; s.at(lane, cx, cz); seam.mesh.scale.set(r * 0.9, 1, len / 2); seam.mesh.rotation.y = a; seam.mesh.position.set(cx, s.ground(cx, cz) + 0.09, cz);
      for (const l of [hammers, slabs]) { l.mesh.visible = true; l.mesh.position.set(x, s.ground(x, z), z); l.mesh.scale.set(1, 1, 1); } for (let i = 0; i < 5; i++) { const d = first + i * sp; hx[i] = dx * d; hz[i] = dz * d; put(i); } };
    s.on('start', (e) => { has = false; up = 0; const c = s.where(null, s.v) ? s.v : e, x = c.x, z = c.z, dx = e.dx ?? 0, dz = e.dz ?? 1; for (let i = 0; i < 5; i++) hh[i] = 7.5 + i * 1.2; for (let i = 0; i < 20; i++) slabs.place(i, 0, -90, 0, 0, 0.001, 0.001, 0.001);
      lay(x, z, dx, dz, 3, 3, 3.6); s.go(lane.u.uGrow, 1.2, 0.25, 0, 'out', 0); s.hide(seam); s.pulse(drop, x + dx * 3, z + dz * 3, { grow: 0.15, hold: 0.15, fade: 0.3 }); });
    s.on('call', (e) => lay(e.x, e.z, e.dx, e.dz, e.first ?? 3, e.spacing ?? 3, e.r ?? 3.6));
    s.on('stroke', (e) => { const i = e.i % 5, r = e.r ?? 3.6, w = e.weld ? 1.25 : 1, hp = hammers.mesh.position, gy = s.ground(e.x, e.z) - hp.y; hx[i] = e.x - hp.x; hz[i] = e.z - hp.z;
      s.pulse(drop, e.x, e.z, { grow: 0.06, hold: 0.04, fade: 0.3 });
      s.run((v) => { hh[i] = gy + v; put(i); }, hh[i] - gy, -0.25, 0.09, 0, 'in', () => {
        s.ringOut(e.i % 2 && ring2 ? ring2 : ring, e.x, e.z, 0.5, r * 1.5 * w, 0.4); s.pulse(dents[e.i % 2], e.x, e.z, { grow: 0.08, hold: -1 }); s.puff(sparks, e.x, e.z, 0.7, 0.6); s.puff(dust, e.x, e.z, 0.9); s.flash(lamp, e.x, e.z, 2.5, 0.8 * w, 0.4);
        s.run((v) => { for (let q = 0; q < 4; q++) { const a = q * 1.5708 + i * 0.7 + 0.5, d = 2.3 + (q % 2) * 0.5; slabs.place(i * 4 + q, hx[i] + Math.sin(a) * d, gy - 0.3, hz[i] + Math.cos(a) * d, a, 1.5, (1.6 + (q % 3) * 0.5) * v, 0.35, 0.75 * v); } }, 0.05, 1, 0.18, 0, 'back');
        if (has) s.beam(weld, px, pz, 0.3, e.x, e.z, 0.3, { grow: 0.08, hold: 0.5, fade: 0.6 }); px = e.x; pz = e.z; has = true;
        if (e.i === 0) { seam.mesh.visible = true; seam.u.uFade.value = 1; s.go(seam.u.uGrow, 1.2, 1.4, 0, 'lin', 0); }
        if (e.i >= 4) { s.out(lane, 0.5); s.run((v) => { up = v; for (let q = 0; q < 5; q++) put(q); }, 0, 60, 0.6, 0.75, 'in'); } }); });
  },
  sorcerer(s, k) {
    const cannon = s.stay(s.follow(s.add(k.solid('tech', k.geo.cannon, { color: '#59626e', glowAmt: 0.55, rough: 0.4, metal: 0.4 })), 1.7)), gauge = s.follow(s.add(k.disc('tech', 'grid', 3.5))), sight = s.add(k.strand('tech', 0.12, 0)), slug = s.add(k.lance('tech', 1.15)), arc = s.add(k.strand('storm', 1.1, -2.2, 0.8)), scar = s.stay(s.add(k.disc('tech', 'molten', 1)));
    const ring = s.add(k.ring('tech', 0.2)), charge = s.follow(s.add(k.motes('tech', 'orbit', 300, 2.8, 3, 0.32)), 0.6), exit = s.add(k.motes('tech', 'burst', 320, 8, 6, 0.5));
    const ring2 = s.opt(1, () => k.ring('tech', 0.2)), ring3 = s.opt(1, () => k.ring('tech', 0.2)), burn = s.opt(1, () => s.stay(k.disc('tech', 'crack', 4.5))), vent = s.opt(1, () => k.pillar('tech', 'vapour', 2, 6, 0.6)), gates = s.opt(1, () => k.solid('tech', k.geo.gate, { count: 4, color: '#9fe6e0', glowAmt: 0.9, rough: 0.2, metal: 0.4 })), lamp = s.add(k.light('tech', 9, 34));
    const rings = [ring, ring2 ?? ring, ring3 ?? ring]; let full = 1.4, t0 = -1, dx = 0, dz = 1; s.linger = 1.5;
    s.on('start', (e) => { t0 = -1; dx = e.dx; dz = e.dz; const L = s.def.range || 30, ok = s.where(null, s.v), x = ok ? s.v.x : e.x, z = ok ? s.v.z : e.z; s.beam(sight, x, z, 1.7, x + e.dx * L, z + e.dz * L, 1.7, { grow: 0.2, hold: -1 });
      s.at(cannon, x, z, 1.7); cannon.mesh.rotation.y = Math.atan2(e.dx, e.dz); s.run((v) => cannon.mesh.scale.setScalar(v), 0.01, 1.6, 0.25, 0, 'back'); });
    s.on('charge', (e) => { full = e.full ?? 1.4; t0 = s.t; if (s.casterAt) { s.at(gauge, s.casterAt.x, s.casterAt.z); s.at(charge, s.casterAt.x, s.casterAt.z); } gauge.u.uGrow.value = 1.2; });
    s.on('sight', e => { dx = e.dx; dz = e.dz; });
    s.on('shot', (e) => { t0 = -1; s.hide(sight); s.out(gauge, 0.4); s.out(charge, 0.2); const g = e.grade === 'green' ? 1.5 : e.grade === 'vented' ? 0.6 : 1, f = e.from, to = e.to, len = Math.hypot(to.x - f.x, to.z - f.z), yaw = Math.atan2(to.x - f.x, to.z - f.z);
      // the bore: a lance as thick as the cannon's mouth, three gates blown open along it, a trench of slag under it
      slug.mesh.scale.set(1.15 * g, 1.15 * g, len); slug.mesh.rotation.y = yaw; s.pulse(slug, f.x, f.z, { dy: 1.7, grow: 0.07, hold: 0.22, fade: 0.5 });
      scar.mesh.scale.set(1.5 * g, 1, len / 2); scar.mesh.rotation.y = yaw; s.pulse(scar, (f.x + to.x) / 2, (f.z + to.z) / 2, { grow: 0.15, hold: -1, delay: 0.06 }); if (gates) { s.at(gates, f.x, f.z, 1.7); gates.mesh.rotation.y = yaw; gates.mesh.scale.set(1, 1, 1); s.run((v) => { for (let i = 0; i < 4; i++) { const w = (1.5 + i * 0.45) * (0.25 + 0.75 * v) * g; gates.place(i, 0, 0, len * (0.2 + i * 0.22), 0, w, w, 1.6, 0, v * (i % 2 ? 1.2 : -1.2)); } }, 0, 1, 0.35, 0, 'out', () => s.out(gates, 0.35, 0.1)); }
      cannon.mesh.rotation.y = Math.atan2(to.x - f.x, to.z - f.z); s.run((v) => cannon.mesh.scale.set(1.6, 1.6, v), 1.15, 1.6, 0.35, 0, 'out');
      s.beam(arc, f.x, f.z, 1.7, to.x, to.z, 1.7, { grow: 0.08, hold: 0.3, fade: 0.5 });
      for (let i = 0; i < 3; i++) { const u = (i + 1) / 4; s.ringOut(rings[i], f.x + (to.x - f.x) * u, f.z + (to.z - f.z) * u, 0.3, 4.5 * g, 0.4, 0.03 * i); }
      s.puff(exit, to.x, to.z, 0.7, 1.7); s.pulse(burn, f.x, f.z, { grow: 0.1, hold: -1 }); s.pulse(vent, f.x, f.z, { grow: 0.3, hold: 0.3, fade: 0.7, delay: 0.15 }); s.flash(lamp, f.x, f.z, 2, 0.8 * g, 0.6); });
    s.each(() => {
      if (t0 < 0) return;
      gauge.u.uA.value = Math.min(1, (s.t - t0) / full);
      if (!s.casterAt) return;
      const { x, z } = s.casterAt, endX = x + dx * s.def.range, endZ = z + dz * s.def.range;
      cannon.mesh.rotation.y = Math.atan2(dx, dz);
      sight.u.uP0.value.set(x, s.ground(x, z) + 1.7, z);
      sight.u.uP1.value.set(endX, s.ground(endX, endZ) + 1.7, endZ);
    });
  },
};
