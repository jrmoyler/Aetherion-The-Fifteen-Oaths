// Oath 04, water. Undertow: a breaker stands up at the far end of the lane, takes what the current brings it, and falls on it.
// What the Tide Returns: the sea comes in, and a whale with it.
const PI = Math.PI;
export default {
  ninja(s, k) {
    const wave = s.add(k.solid('water', k.geo.wave, { color: '#ffffff', light: '#7fe8f0', glowAmt: 0.45, rough: 0.12, metal: 0.05 })), lane = s.add(k.ground('water', 'sea', 2.7, 8)), wet = s.stay(s.add(k.ground('water', 'sea', 7.5))), crown = s.add(k.pillar('water', 'crown', 4.6, 6)), ring = s.add(k.ring('water', 0.3)), spray = s.add(k.motes('water', 'fountain', 420, 8, 5, 0.6)), foam = s.add(k.strand('water', 1.6, 0.5)), drops = s.add(k.motes('water', 'burst', 340, 8, 6, 0.55));
    const crown2 = s.opt(1, () => k.pillar('water', 'crown', 3, 8)), pull = s.opt(1, () => k.disc('water', 'vortex', 6)), shade = s.opt(1, () => k.shade('water', 12, 0.5)), lamp = s.add(k.light('water', 6));
    s.linger = 2; let x = 0, z = 0, dx = 0, dz = 1, g = 0, up = 0, tip = 0, near = 0;
    s.on('start', (e) => { const c = s.casterAt ?? e, L = s.def.range || 14; dx = e.dx ?? 0; dz = e.dz ?? 1; x = c.x + dx * (L + 2.6); z = c.z + dz * (L + 2.6); g = s.ground(x, z); up = tip = near = 0; wave.mesh.visible = true; s.run((v) => { up = v; }, 0.18, 0.62, 0.3, 0, 'out');
      const mx = c.x + dx * L * 0.55, mz = c.z + dz * L * 0.55; lane.mesh.rotation.y = Math.atan2(dx, dz); s.at(lane, mx, mz); s.go(lane.u.uGrow, 1.2, 0.35, 0, 'out', 0.1); s.puff(spray, x, z, 0.8, 0.4); s.at(shade, x, z); if (shade) s.go(shade.u.uGrow, 1, 0.3, 0, 'out', 0); });
    s.on('rip', (e) => { const f = e.from, to = e.to; s.beam(foam, f.x, f.z, 0.5, to.x, to.z, 0.5, { grow: 0.26, hold: 0.25, fade: 0.4 }); s.pulse(pull, to.x, to.z, { grow: 0.3, hold: 0.4 }); s.run((v) => { up = v; }, up, 1, 0.42, 0, 'out'); s.puff(drops, f.x + dx * 3, f.z + dz * 3, 0.6, 0.4); });
    s.on('breaker', (e) => { const r = e.r ?? 5; s.run((v) => { tip = v; near = v * 4.6; }, 0, 1, 0.24, 0, 'in', () => { s.pulse(crown, e.x, e.z, { grow: 0.24, hold: 0.25, fade: 0.8 }); s.pulse(crown2, e.x, e.z, { grow: 0.32, hold: 0.2, fade: 0.8 }); s.puff(spray, e.x, e.z, 1.1); s.puff(drops, e.x, e.z, 0.9, 1.5); s.ringOut(ring, e.x, e.z, 1, r * 2, 0.6); s.at(wet, e.x, e.z); s.go(wet.u.uGrow, 1.2, 0.35, 0, 'out', 0.2); s.out(wave, 0.5); s.out(lane, 1); s.flash(lamp, e.x, e.z, 3, 1); }); });
    s.each((dt, t) => { if (!wave.mesh.visible || wave.leaving) return; const m = wave.mesh; m.position.set(x - dx * near, g - 0.15, z - dz * near); m.rotation.set(-0.62 * tip, Math.atan2(dx, dz), 0, 'YXZ'); m.scale.set(6.6, 7.6 * up * (1 - 0.3 * tip) * (1 + 0.02 * Math.sin(t * 5)), 6.4 * (0.5 + 0.5 * up)); });
  },
  sorcerer(s, k) {
    const R = 14, L = 9.5, whale = s.air(s.add(k.solid('water', k.geo.whale, { color: '#ffffff', light: '#7fe8f0', glowAmt: 0.35, rough: 0.16, metal: 0.05 }))), sea = s.stay(s.add(k.ground('water', 'sea', R))), crowns = [0, 1].map(() => s.add(k.pillar('water', 'crown', 2.6, 5))), ring = s.add(k.ring('water', 0.35)), ring2 = s.add(k.ring('light', 0.12, 0.9)), up = s.add(k.motes('water', 'rise', 420, R * 0.8, 5, 0.5)), spray = s.add(k.motes('water', 'burst', 380, 6, 6, 0.6));
    const trail = s.opt(1, () => k.motes('water', 'fall', 300, 2.6, 4, 0.45)), glow = s.opt(1, () => k.disc('light', 'sigil', R * 0.5, 0.6)), lamp = s.add(k.light('water', 8, 32));
    let x = 0, z = 0, g = 0, yaw = 0, u = 0, on = false; s.linger = 2;
    const side = (o) => { s.v.set(x + Math.cos(yaw) * o, 0, z - Math.sin(yaw) * o); return s.v; };
    s.on('start', (e) => { const c = s.casterAt ?? e, b = s.beyond(c.x, c.z, 7.5); x = b.x; z = b.z; g = b.y; yaw = b.yaw; on = true; whale.mesh.visible = true; s.at(sea, c.x, c.z); s.go(sea.u.uGrow, 1.2, 0.6, 0, 'out', 0.45); s.run((v) => { u = v; }, 0.03, 1, 1.75, 0, 'lin', () => { on = false; whale.mesh.visible = false; });
      let q = side(-5.6); s.pulse(crowns[0], q.x, q.z, { grow: 0.25, hold: 0.2, fade: 0.7 }); s.puff(spray, q.x, q.z, 0.9, 0.6); s.wait(1.45, () => { q = side(5.4); s.pulse(crowns[1], q.x, q.z, { grow: 0.25, hold: 0.25, fade: 0.9 }); s.puff(spray, q.x, q.z, 1.1, 0.6); s.ringOut(ring, q.x, q.z, 1, 13, 0.9); }); });
    s.on('tide', (e) => { const r = e.r ?? R; s.ringOut(ring, e.x, e.z, 0.5, r, 0.8); s.ringOut(ring2, e.x, e.z, 0.5, r, 0.9, 0.15); s.at(up, e.x, e.z); s.pulse(glow, e.x, e.z, { grow: 0.5, hold: 1, fade: 1 }); s.at(trail, x, z, 1); s.flash(lamp, e.x, e.z, 3, 1, 1.6); });
    s.each(() => { if (!on) return; const o = -6.4 + 12.8 * u, y = -1.5 + 5.6 * 4 * u * (1 - u), rise = 5.6 * 4 * (1 - 2 * u); const q = side(o); whale.mesh.position.set(q.x, g + y, q.z); whale.mesh.scale.setScalar(L); whale.mesh.rotation.set(-Math.atan2(rise, 12.8), yaw + PI / 2, 0.55 - 1.1 * u, 'YXZ'); if (trail?.mesh.visible) trail.mesh.position.set(q.x, g + Math.max(0, y - 3.5), q.z); });
  },
};
