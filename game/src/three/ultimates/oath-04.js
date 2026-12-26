// Oath 04, water. Undertow: a rip current that carries, then a breaker where it lets go.
// What the Tide Returns: the tide comes in over the fallen and the hurt and leaves them standing.
export default {
  ninja(s, k) {
    const rip = s.add(k.strand('water', 3.4, 0.35)), foam = s.add(k.strand('wind', 1.1, 0.6, 0.8)), wet = s.stay(s.add(k.disc('water', 'ripple', 8))), wave = s.add(k.pillar('water', 'water', 6, 9.5, 0.4));
    const wall = s.add(k.pillar('water', 'water', 1, 1, 0.5)), crest = s.add(k.pillar('wind', 'vapour', 1, 1, 0.4)), ring = s.add(k.ring('water', 0.3)), spray = s.add(k.motes('water', 'fountain', 360, 7, 5, 0.5)), sig = s.add(k.disc('water', 'sigil', 3));
    const drops = s.opt(1, () => k.motes('water', 'burst', 300, 8, 6, 0.45)), pull = s.opt(1, () => k.disc('water', 'vortex', 6)), lamp = s.add(k.light('water', 6));
    wave.u.uA.value = -3; wall.u.uA.value = -3; s.linger = 1.5;
    // the wave wall: a broad curtain standing across the line of travel
    const stand = (x, z, yaw) => { for (const l of [wall, crest]) { l.mesh.rotation.y = yaw; s.at(l, x, z); } wall.mesh.scale.set(7.5, 7.5, 1.4); crest.mesh.scale.set(8, 9, 2); };
    s.on('start', (e) => { const ok = s.where(null, s.v), x = ok ? s.v.x : e.x, z = ok ? s.v.z : e.z; s.pulse(sig, x, z, { hold: 0.3 }); stand(x - (e.dx ?? 0) * 1.5, z - (e.dz ?? 1) * 1.5, Math.atan2(e.dx ?? 0, e.dz ?? 1)); s.go(wall.u.uGrow, 1, 0.28, 0, 'out', 0); s.go(crest.u.uGrow, 1, 0.3, 0, 'out', 0); });
    s.on('rip', (e) => { const f = e.from, to = e.to; s.beam(rip, f.x, f.z, 0.4, to.x, to.z, 0.4, { grow: 0.3, hold: 0.25, fade: 0.5 }); s.beam(foam, f.x, f.z, 0.8, to.x, to.z, 0.8, { grow: 0.26, hold: 0.2, fade: 0.4 }); s.pulse(pull, to.x, to.z, { grow: 0.3, hold: 0.4 });
      stand(f.x, f.z, Math.atan2(to.x - f.x, to.z - f.z)); wall.u.uGrow.value = 1; crest.u.uGrow.value = 1; s.run((v) => { const x = f.x + (to.x - f.x) * v, z = f.z + (to.z - f.z) * v, y = s.ground(x, z); wall.mesh.position.set(x, y, z); crest.mesh.position.set(x, y, z); }, 0, 1, 0.32, 0, 'in', () => { s.out(wall, 0.35); s.out(crest, 0.5); }); });
    s.on('breaker', (e) => { const r = e.r ?? 5; s.pulse(wave, e.x, e.z, { grow: 0.22, hold: 0.3, fade: 0.7 }); s.pulse(wet, e.x, e.z, { grow: 0.3, hold: -1 }); s.ringOut(ring, e.x, e.z, 1, r * 1.7, 0.6); s.puff(spray, e.x, e.z, 1); s.puff(drops, e.x, e.z, 0.8, 1.5, 0.1); s.flash(lamp, e.x, e.z, 3, 1); });
  },
  sorcerer(s, k) {
    const R = 12, sea = s.add(k.disc('water', 'ripple', R)), ring = s.add(k.ring('water', 0.35)), ring2 = s.add(k.ring('light', 0.12, 0.8)), shell = s.add(k.dome('water', 'canopy', R * 0.9, 0.6));
    const up = s.add(k.motes('water', 'rise', 420, R * 0.8, 5, 0.4)), gather = s.add(k.motes('water', 'gather', 300, R, 3, 0.45)), sig = s.add(k.disc('water', 'sigil', 3)), col = s.add(k.pillar('water', 'water', 1.6, 9));
    const glow = s.opt(1, () => k.disc('light', 'sigil', R * 0.6, 0.6)), lamp = s.add(k.light('water', 8, 32));
    col.u.uA.value = 2.5; sig.u.uB.value = 8;
    s.on('start', (e) => { s.pulse(sig, e.x, e.z, { hold: 0.5 }); s.puff(gather, e.x, e.z, (s.def.windup || 0.6) + 0.1); });
    s.on('tide', (e) => { const r = e.r ?? R; s.at(sea, e.x, e.z); s.go(sea.u.uGrow, 1.2, 0.7, 0, 'out', 0); s.out(sea, 1.2, 2); s.ringOut(ring, e.x, e.z, 0.5, r, 0.8); s.ringOut(ring2, e.x, e.z, 0.5, r, 0.9, 0.15);
      s.pulse(shell, e.x, e.z, { grow: 0.6, hold: 0.8, fade: 1 }); s.pulse(col, e.x, e.z, { grow: 0.3, hold: 0.6, fade: 0.8 }); s.at(up, e.x, e.z); s.out(up, 1, 2); s.pulse(glow, e.x, e.z, { grow: 0.5, hold: 1, fade: 1 }); s.flash(lamp, e.x, e.z, 3, 1, 1.6); });
  },
};
