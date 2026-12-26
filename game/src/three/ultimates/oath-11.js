// Oath 11, shadow. No Witnesses: steps through the dark, a blade left standing where each one ended.
// The Court Adjourns: the lights go out over a ring of seats, and the sentence is read when they return.
export default {
  ninja(s, k) {
    const steps = [0, 1, 2].map(() => s.add(k.strand('shadow', 0.5, 0.25))), knives = s.add(k.solid('shadow', k.geo.blade, { count: 7, color: '#1a1226', glowAmt: 0.8, rough: 0.2, metal: 0.9 })), dark = s.add(k.shade('shadow', 14, 0.85));
    const gone = s.add(k.pillar('void', 'void', 1.1, 5)), ring = s.add(k.ring('shadow', 0.2)), wisps = s.add(k.motes('shadow', 'gather', 260, 3, 3, 0.45)), cut = s.add(k.arc('shadow', 3, 1, 0.2));
    const smoke = s.opt(1, () => k.motes('shadow', 'burst', 300, 5, 3, 0.5)), mark = s.opt(1, () => k.disc('void', 'crack', 2)), lamp = s.add(k.light('shadow', 4));
    let n = 0;
    s.on('start', (e) => { n = 0; s.at(dark, e.x, e.z); s.go(dark.u.uGrow, 1, 0.25, 0, 'out', 0); s.at(knives, e.x, e.z); for (let i = 0; i < 7; i++) knives.place(i, 0, -90, 0, 0, 0.001, 0.001, 0.001); });
    s.on('step', (e) => { const f = e.from ?? e; s.beam(steps[e.i % 3], f.x, f.z, 1, e.x, e.z, 1, { grow: 0.06, hold: 0.1, fade: 0.35 }); cut.mesh.rotation.y = Math.atan2(e.x - f.x, e.z - f.z) + 3.14159; s.pulse(cut, e.x, e.z, { grow: 0.1, hold: 0.02, fade: 0.25 });
      const p = knives.mesh.position; knives.place(n++ % 7, e.x - p.x, s.ground(e.x, e.z) - p.y + 2.6, e.z - p.z, e.i * 1.3, 2.2, 2.6, 2.2, 3.14159 + 0.25); });
    s.on('removed', (e) => { s.pulse(gone, e.x, e.z, { grow: 0.12, hold: 0.2, fade: 0.5 }); s.puff(wisps, e.x, e.z, 0.5, 1); s.ringOut(ring, e.x, e.z, 2.5, 0.2, 0.3); s.pulse(mark, e.x, e.z, { grow: 0.1, hold: 1, fade: 0.8 }); s.flash(lamp, e.x, e.z, 2, 0.8, 0.4); });
    s.on('veil', (e) => { s.out(dark, 0.6); s.out(knives, 0.5, 0.2); if (e.x != null) s.puff(smoke, e.x, e.z, 0.7, 1); });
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
