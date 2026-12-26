// Oath 11, shadow. No Witnesses: steps through the dark, a blade left standing where each one ended.
// The Court Adjourns: the lights go out over a ring of seats, and the sentence is read when they return.
export default {
  ninja(s, k) {
    const H = 7.6;
    const steps = [0, 1].map(() => s.add(k.strand('shadow', 1.1, 0.35))), knives = s.stay(s.add(k.solid('shadow', k.geo.sword, { count: 4, color: '#4b3b6e', glowAmt: 0.16, rough: 0.25, metal: 0.75 }))), dark = s.add(k.shade('shadow', 12, 0.7));
    const gone = s.add(k.pillar('void', 'void', 2, 13)), cut = s.add(k.arc('shadow', 5.5, 1.3, 0.15)), echoes = s.add(k.phantom('shadow', k.geo.duelist, 4, 0.9));
    const wisps = s.add(k.motes('shadow', 'gather', 260, 3.5, 4, 0.5)), mark = s.stay(s.add(k.disc('void', 'crack', 7)));
    const third = s.opt(1, () => k.strand('shadow', 1.1, 0.35)), ring = s.opt(1, () => k.ring('shadow', 0.2)), slam = s.opt(1, () => k.ring('void', 0.35)), smoke = s.opt(1, () => k.motes('shadow', 'burst', 300, 6, 4, 0.5)), lamp = s.add(k.light('shadow', 4));
    const lines = third ? [...steps, third] : steps; let n = 0; s.linger = 1.8;
    s.on('start', (e) => { n = 0; const c = s.where(null, s.v) ? s.v : e, x = c.x, z = c.z; s.at(dark, x, z); s.go(dark.u.uGrow, 1, 0.2, 0, 'out', 0); s.at(knives, x, z); knives.clear(); s.at(echoes, x, z); echoes.clear(); echoes.mesh.scale.set(1, 1, 1);
      s.pulse(gone, x, z, { grow: 0.12, hold: 0.25, fade: 0.4 }); s.puff(wisps, x, z, 0.4, 1); s.ringOut(ring, x, z, 6, 0.4, 0.3); });
    s.on('step', (e) => { const f = e.from ?? e, i = n++ % 4, kp = knives.mesh.position, gy = s.ground(e.x, e.z) - kp.y, ry = Math.atan2(e.x - f.x, e.z - f.z);
      s.beam(lines[e.i % lines.length], f.x, f.z, 1.1, e.x, e.z, 1.1, { grow: 0.05, hold: 0.35, fade: 0.5 }); cut.mesh.rotation.y = ry + 3.14159; dark.mesh.position.set(e.x, s.ground(e.x, e.z) + (dark.lift ?? 0.05), e.z); s.pulse(cut, e.x, e.z, { grow: 0.1, hold: 0.08, fade: 0.35 });
      echoes.place(i, f.x - kp.x, s.ground(f.x, f.z) - kp.y, f.z - kp.z, ry, 1.35, 1.35, 1.35, 0.22);
      const ox = Math.sin(i * 1.9) * 1.3, oz = Math.cos(i * 1.9) * 1.3, lean = 0.13 * (i % 2 ? 1 : -1);
      s.run((v) => knives.place(i, e.x - kp.x + ox, gy + v, e.z - kp.z + oz, 0.35 + i * 0.5, H, H, H, 3.14159 + lean, lean * 0.7), 24, H - 0.9, 0.1, 0, 'in', () => { s.ringOut(slam, e.x + ox, e.z + oz, 0.4, 4.5, 0.35); s.pulse(gone, e.x, e.z, { grow: 0.08, hold: 0.15, fade: 0.45 }); s.puff(wisps, e.x, e.z, 0.45, 1); s.flash(lamp, e.x, e.z, 2, 0.7, 0.4); }); });
    s.on('removed', (e) => { s.pulse(mark, e.x, e.z, { grow: 0.1, hold: -1 }); s.puff(smoke, e.x, e.z, 0.6, 1); s.ringOut(ring, e.x, e.z, 3, 0.2, 0.3); });
    s.on('veil', (e) => { s.out(dark, 1.2, 0.6); s.out(echoes, 0.5); if (e.x != null) { s.pulse(mark, e.x, e.z, { grow: 0.2, hold: -1 }); s.puff(smoke, e.x, e.z, 0.8, 1); s.pulse(gone, e.x, e.z, { grow: 0.1, hold: 0.2, fade: 0.5 }); } });
  },
  sorcerer(s, k) {
    const R = 10, night = s.add(k.dome('void', 'dark', R)), dark = s.add(k.shade('void', R * 1.4, 0.9)), seats = s.add(k.solid('void', k.geo.wedge, { count: 9, color: '#120a1c', glowAmt: 0.6, rough: 0.4, metal: 0.6 })), seal = s.add(k.disc('void', 'sigil', R));
    const eyes = s.add(k.motes('void', 'orbit', 300, R * 0.9, 4, 0.35)), verdict = s.add(k.pillar('void', 'void', 2.2, 14)), ring = s.add(k.ring('void', 0.28)), fall = s.add(k.motes('shadow', 'burst', 340, R, 5, 0.5));
    const read = s.opt(1, () => k.pillar('light', 'light', 0.4, 14, 0.8)), scar = s.opt(1, () => k.disc('void', 'crack', R * 0.7)), lamp = s.add(k.light('void', 6));
    seal.u.uB.value = 9;
    s.on('start', (e) => s.pulse(seal, e.x, e.z, { hold: -1 }));
    s.on('dark', (e) => { const r = e.r ?? R; night.mesh.scale.setScalar(r); s.at(night, e.x, e.z); s.go(night.u.uGrow, 1, 0.5, 0, 'out', 0); s.at(dark, e.x, e.z); s.go(dark.u.uGrow, 1, 0.4, 0, 'out', 0); s.at(seats, e.x, e.z); s.ringOf(seats, 9, r * 0.85, 5, 1.6, 0.25); s.rise(seats, 1, 0.5, { ease: 'out' }); s.at(eyes, e.x, e.z, 1); });
    s.on('sentence', (e) => { const r = e.r ?? R; s.out(night, 0.25); s.out(eyes, 0.2); s.out(seal, 0.5); s.run((v) => s.ringOf(seats, 9, v, 5, 1.6, 0.25 + (1 - v / (r * 0.85)) * 0.9), r * 0.85, r * 0.3, 0.2, 0, 'in'); s.out(seats, 0.5, 0.5);
      s.pulse(verdict, e.x, e.z, { grow: 0.14, hold: 0.4, fade: 0.7, delay: 0.15 }); s.pulse(read, e.x, e.z, { grow: 0.1, hold: 0.2, fade: 0.4, delay: 0.15 }); s.ringOut(ring, e.x, e.z, 0.5, r * 1.4, 0.55, 0.18); s.puff(fall, e.x, e.z, 0.9, 1.5, 0.18); s.pulse(scar, e.x, e.z, { grow: 0.2, hold: 1.5, fade: 1, delay: 0.18 }); s.out(dark, 1, 0.4); s.flash(lamp, e.x, e.z, 4, 1.2); });
  },
};
