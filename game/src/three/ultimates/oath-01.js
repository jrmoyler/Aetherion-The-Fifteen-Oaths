// Oath 01, fire. Tempering Run: three forge seams laid by dashes, quenched together.
// Cindervault Unsealed: a caldera on a visible fuse.
export default {
  ninja(s, k) {
    const seams = [0, 1, 2].map(() => s.add(k.strand('fire', 1.4, 0.12))), blade = s.stay(s.add(k.solid('fire', k.geo.sword, { color: '#c8743a', light: '#ff5a14', glowAmt: 0.75, rough: 0.3, metal: 0.5 })));
    const sig = s.add(k.disc('fire', 'sigil', 3)), heat = s.stay(s.add(k.disc('fire', 'molten', 8))), ring = s.add(k.ring('fire', 0.2));
    const sparks = s.add(k.motes('fire', 'burst', 260, 6, 5, 0.5)), steam = s.add(k.pillar('frost', 'vapour', 5, 10, 0.45));
    const shade = s.opt(1, () => k.shade('fire', 10, 0.5)), emb = s.opt(1, () => k.motes('fire', 'rise', 300, 5, 5, 0.35)), lamp = s.add(k.light('fire', 7));
    sig.u.uB.value = 3; s.linger = 1.6;
    // the blade being tempered rides above the wielder, then goes point-first into the crossing of the seams
    s.on('start', (e) => { for (const l of seams) l.u.uA.value = 1.4; const ok = s.where(null, s.v), x = ok ? s.v.x : e.x, z = ok ? s.v.z : e.z; s.pulse(sig, x, z, { grow: 0.3, hold: 0.4 }); s.at(blade, x, z, 8.6); blade.follow = true; blade.fdy = 8.6; blade.mesh.rotation.set(3.14159, 0.7, 0); s.run((v) => blade.mesh.scale.set(6.2 * v, 6.2 * v, 6.2 * v), 0.01, 1, 0.24, 0, 'back'); });
    s.on('dash', (e) => { s.beam(seams[e.i % 3], e.from.x, e.from.z, 0.25, e.to.x, e.to.z, 0.25, { grow: 0.14, hold: -1 }); s.puff(sparks, e.to.x, e.to.z, 0.5, 0.6); s.flash(lamp, e.to.x, e.to.z, 2, 0.5, 0.4); });
    s.on('quench', (e) => {
      let x = 0, z = 0, n = 0; for (const q of e.seams ?? []) { x += q[0] + q[2]; z += q[1] + q[3]; n += 2; } if (!n) return; x /= n; z /= n;
      for (const l of seams) if (l.mesh.visible) { s.go(l.u.uA, 3, 0.12, 0, 'out', 1.4); s.out(l, 0.9, 0.25); }
      s.at(shade, x, z); if (shade) s.go(shade.u.uGrow, 1, 0.2, 0, 'out', 0);
      blade.follow = false; const p = blade.mesh.position, bx = p.x, by = p.y, bz = p.z, gy = s.ground(x, z) + 5.3;
      s.run((v) => p.set(bx + (x - bx) * v, by + (gy - by) * v, bz + (z - bz) * v), 0, 1, 0.14, 0, 'in', () => { s.pulse(heat, x, z, { grow: 0.2, hold: -1 }); s.pulse(steam, x, z, { grow: 0.4, hold: 0.6, fade: 1 }); s.ringOut(ring, x, z, 1, 10, 0.6); s.puff(sparks, x, z, 0.8, 1); s.at(emb, x, z); s.flash(lamp, x, z, 3, 1.3); });
    });
  },
  sorcerer(s, k) {
    const R = 7, mark = s.add(k.disc('fire', 'molten', R)), shade = s.add(k.shade('fire', R * 1.5, 0.7)), sig = s.add(k.disc('fire', 'sigil', 2.2));
    const fire = s.add(k.pillar('fire', 'flame', R * 0.55, 15)), core = s.opt(1, () => k.pillar('light', 'flame', R * 0.22, 19, 0.8)), ring = s.add(k.ring('fire', 0.22));
    s.linger = 1.6; const teeth = s.stay(s.add(k.solid('fire', k.geo.wedge, { count: 11, color: '#1c1412', glowAmt: 0.06, rough: 0.9 }))), rocks = s.add(k.motes('fire', 'fountain', 340, R * 1.1, 5, 0.7));
    const ash = s.opt(1, () => k.motes('fire', 'rise', 380, R, 9, 0.4)), scar = s.stay(s.add(k.disc('fire', 'crack', R * 1.1))), smoke = s.opt(2, () => k.pillar('earth', 'vapour', R * 0.8, 22, 0.5)), lamp = s.add(k.light('fire', 9, 34));
    s.on('start', (e) => s.pulse(sig, e.x, e.z, { hold: 0.3 }));
    s.on('mark', (e) => { s.at(mark, e.x, e.z); mark.u.uGrow.value = 1.2; s.go(mark.u.uA, 1, e.fuse ?? 1.6, 0, 'lin', 0.02); s.at(shade, e.x, e.z); s.go(shade.u.uGrow, 1, 0.5, 0, 'out', 0); s.at(ash, e.x, e.z); });
    s.on('erupt', (e) => {
      mark.u.uA.value = 0; s.out(mark, 1.4, 0.3); s.pulse(fire, e.x, e.z, { grow: 0.18, hold: 0.7, fade: 0.9 }); s.pulse(core, e.x, e.z, { grow: 0.12, hold: 0.35, fade: 0.6 }); s.pulse(smoke, e.x, e.z, { grow: 0.9, hold: 0.8, fade: 1.2, delay: 0.25 });
      s.at(teeth, e.x, e.z); s.ringOf(teeth, 11, R * 0.82, 2.6, 1.5, -0.35); s.rise(teeth, 1, 0.22);
      s.puff(rocks, e.x, e.z, 1.1); s.ringOut(ring, e.x, e.z, 2, R * 1.7, 0.6); s.pulse(scar, e.x, e.z, { grow: 0.2, hold: -1 }); s.flash(lamp, e.x, e.z, 4, 1.4, 1.2);
    });
  },
};
