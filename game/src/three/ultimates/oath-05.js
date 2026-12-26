// Oath 05, earth. Faultline Verdict: a crack is drawn, then the ground on it stands up.
// The Choir Stands: a crystal colossus rises, fights and falls.
export default {
  ninja(s, k) {
    const crack = s.add(k.strand('earth', 1.2, 0.5)), glow = s.add(k.strand('fire', 0.6, 0.45, 0.7)), ridge = s.stay(s.add(k.solid('earth', k.geo.slab, { count: 12, color: '#6b5138', glowAmt: 0.1, rough: 0.95 })));
    const dust = s.add(k.motes('earth', 'burst', 320, 8, 6, 0.6)), ring = s.add(k.ring('earth', 0.25)), scar = s.stay(s.add(k.disc('earth', 'crack', 5))), sig = s.add(k.disc('earth', 'sigil', 3));
    const stones = s.opt(1, () => k.solid('earth', k.geo.rock, { count: 8, color: '#7a6248', glowAmt: 0.1, rough: 1 })), haze = s.opt(1, () => k.pillar('earth', 'vapour', 6, 7, 0.5)), lamp = s.add(k.light('earth', 5));
    sig.u.uB.value = 4; s.linger = 1.6;
    s.on('start', (e) => { const ok = s.where(null, s.v), x = ok ? s.v.x : e.x, z = ok ? s.v.z : e.z, L = s.def.range || 22, dx = e.dx ?? 0, dz = e.dz ?? 1; s.pulse(sig, x, z, { hold: 0.3 }); s.beam(crack, x, z, 0.12, x + dx * L, z + dz * L, 0.12, { grow: 0.3, hold: -1 }); s.puff(dust, x + dx * 3, z + dz * 3, 0.5, 0.5); });
    s.on('crack', (e) => { const d = e.fuse ?? 0.8; s.beam(crack, e.from.x, e.from.z, 0.12, e.to.x, e.to.z, 0.12, { grow: 0.1, hold: -1 }); s.beam(glow, e.from.x, e.from.z, 0.16, e.to.x, e.to.z, 0.16, { grow: d, hold: -1 }); });
    // the verdict: twelve slabs of bedrock heaved four to seven metres out of the fault, alternately tipped
    s.on('heave', (e) => { const x0 = e.from.x, z0 = e.from.z, dx = e.to.x - x0, dz = e.to.z - z0, yaw = Math.atan2(dx, dz), mx = x0 + dx / 2, mz = z0 + dz / 2, len = Math.hypot(dx, dz);
      s.at(ridge, x0, z0); ridge.mesh.scale.set(1, 1, 1); for (let i = 0; i < 12; i++) { const t = (i + 0.5) / 12; ridge.place(i, dx * t, s.ground(x0 + dx * t, z0 + dz * t) - s.ground(x0, z0) - 0.4, dz * t, yaw + 1.5708 + (i % 2 ? 0.25 : -0.2), 2.8, 4.6 + (i * 5 % 4) * 0.8, 0.9, i % 2 ? 0.32 : -0.28); }
      s.rise(ridge, 1, 0.16, { hold: (e.hedge ?? 2.5) }); s.out(crack, 0.5); s.out(glow, 0.8, 0.2);
      if (stones) { s.at(stones, mx, mz); s.ringOf(stones, 8, 4.5, 1.5, 1.5); s.rise(stones, 1, 0.2, { hold: 2 }); }
      scar.mesh.scale.set(4.5, 1, len / 2 + 2); scar.mesh.rotation.y = yaw; s.pulse(scar, mx, mz, { grow: 0.2, hold: -1 });
      s.puff(dust, mx, mz, 0.9, 0.8); s.pulse(haze, mx, mz, { grow: 0.4, hold: 0.4, fade: 0.9 }); s.ringOut(ring, mx, mz, 1, 11, 0.55); s.flash(lamp, mx, mz, 2.5, 1); });
  },
  sorcerer(s, k) {
    const body = s.add(k.solid('crystal', k.geo.figure, { color: '#7d5fc0', glowAmt: 0.55, rough: 0.18, metal: 0.35 })), crown = s.add(k.solid('crystal', k.geo.spike, { count: 7, color: '#e2c4ff', glowAmt: 0.9, rough: 0.1 }));
    const bed = s.add(k.solid('crystal', k.geo.spike, { count: 10, color: '#8f6fd0', glowAmt: 0.5, rough: 0.15 })), sig = s.add(k.disc('crystal', 'sigil', 5)), ring = s.add(k.ring('crystal', 0.22)), scar = s.add(k.disc('crystal', 'crack', 5));
    const shards = s.add(k.motes('crystal', 'burst', 300, 6, 4, 0.5)), hum = s.opt(1, () => k.motes('crystal', 'orbit', 260, 3, 6, 0.3)), aura = s.opt(2, () => k.pillar('crystal', 'light', 3, 9, 0.25)), lamp = s.add(k.light('crystal', 7));
    let pet = null; const H = 3.4; sig.u.uB.value = 6;
    const stand = (x, z) => { s.at(body, x, z); body.mesh.scale.set(H, body.mesh.scale.y, H); s.at(crown, x, z, 0); s.at(hum, x, z); s.at(aura, x, z); };
    s.on('start', (e) => { pet = null; s.pulse(sig, e.x, e.z, { hold: -1 }); });
    s.on('rise', (e) => { pet = e.pet; s.at(bed, e.x, e.z); s.ringOf(bed, 10, 2.8, 2.2, 1.2, 0.5); s.rise(bed, 1, 0.3); stand(e.x, e.z); s.rise(body, H, 0.7, { ease: 'out' });
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.2832; crown.place(i, Math.sin(a) * 1.1, H * 1.45, Math.cos(a) * 1.1, a, 0.6, 1.4, 0.6, 0.9); } s.rise(crown, 1, 0.5, { delay: 0.5 });
      if (aura) s.go(aura.u.uGrow, 1, 0.6, 0, 'out', 0); s.puff(shards, e.x, e.z, 0.8, 1); s.ringOut(ring, e.x, e.z, 1, 7, 0.6); s.flash(lamp, e.x, e.z, 4, 1); });
    s.on('slam', (e) => { s.ringOut(ring, e.x, e.z, 1, (e.r ?? 5) * 1.3, 0.5); s.pulse(scar, e.x, e.z, { grow: 0.15, hold: 1, fade: 0.8 }); s.puff(shards, e.x, e.z, 0.7, 0.5); s.flash(lamp, e.x, e.z, 3, 0.8, 0.5);
      s.run((v) => { body.mesh.scale.y = v; }, H * 0.8, H, 0.35, 0, 'back'); });
    s.on('fall', () => { s.out(body, 0.7); s.out(crown, 0.5); s.out(bed, 0.8); s.out(hum, 0.5); s.out(aura, 0.5); s.out(sig, 0.6); pet = null; });
    s.each(() => { if (pet && body.mesh.visible && s.where(pet, s.v)) { body.mesh.position.copy(s.v); crown.mesh.position.copy(s.v); if (hum) hum.mesh.position.copy(s.v); if (aura) aura.mesh.position.copy(s.v); } });
  },
};
