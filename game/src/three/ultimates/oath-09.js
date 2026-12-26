// Oath 09, light. Vow at First Light: a blade of light sworn over each ally; a blow against them is answered.
// Meridian: a gnomon and the line of noon, swept across the field.
export default {
  ninja(s, k) {
    const oaths = s.add(k.solid('holy', k.geo.blade, { count: 6, color: '#fff3c4', glowAmt: 1.1, rough: 0.2, metal: 0.6 })), seal = s.add(k.disc('holy', 'sigil', 10)), dawn = s.add(k.pillar('holy', 'light', 1.2, 12, 0.8));
    const answers = [0, 1, 2].map(() => s.add(k.strand('holy', 0.45, 0.05))), ring = s.add(k.ring('holy', 0.2)), motes = s.add(k.motes('holy', 'burst', 240, 3, 3, 0.4)), halo = s.add(k.ring('light', 0.1, 0.8));
    const rays = s.opt(1, () => k.motes('holy', 'rise', 320, 9, 6, 0.3)), lamp = s.add(k.light('holy', 6));
    let ids = [], j = 0; seal.u.uB.value = 12;
    s.on('start', (e) => { ids = []; s.pulse(dawn, e.x, e.z, { grow: 0.3, hold: 0.3, fade: 0.6 }); });
    s.on('sworn', (e) => { ids = (e.ids ?? []).slice(0, 6); const r = e.r ?? 10; seal.mesh.scale.set(r, 1, r); s.pulse(seal, e.x, e.z, { grow: 0.5, hold: 1.2, fade: 1.2 }); s.ringOut(halo, e.x, e.z, 0.5, r, 0.7); oaths.mesh.visible = true; oaths.mesh.position.set(0, 0, 0); s.at(rays, e.x, e.z); s.out(rays, 1, 2); s.flash(lamp, e.x, e.z, 4, 0.8, 1.2); });
    s.on('answer', (e) => { if (s.where(e.from, s.v)) s.beam(answers[j++ % 3], s.v.x, s.v.z, 3, e.x, e.z, 1, { grow: 0.07, hold: 0.1, fade: 0.3 }); s.ringOut(ring, e.x, e.z, 0.3, 2.5, 0.3); s.puff(motes, e.x, e.z, 0.5, 1); s.flash(lamp, e.x, e.z, 2, 0.7, 0.4); });
    s.each((dt, t) => { if (!oaths.mesh.visible) return; for (let i = 0; i < 6; i++) { if (i < ids.length && s.where(ids[i], s.v)) oaths.place(i, s.v.x, s.v.y + 3.6 + 0.1 * Math.sin(t * 2 + i), s.v.z, t * 0.7, 1.6, 1.6, 1.6, 3.14159); else oaths.place(i, 0, -90, 0, 0, 0.001, 0.001, 0.001); } });
  },
  sorcerer(s, k) {
    const L = 16, noon = s.add(k.arc('light', L, 0.11, 0.02)), edge = s.add(k.arc('holy', L, 0.03, 0.02, 0.9)), dial = s.add(k.disc('light', 'clock', L)), gnomon = s.add(k.solid('light', k.geo.plumb, { color: '#f4d58a', glowAmt: 0.9, rough: 0.25, metal: 0.8, flat: false }));
    const shaft = s.add(k.pillar('light', 'light', 0.5, 16, 0.9)), scorch = s.add(k.arc('fire', L, 0.4, 0.05, 0.35)), ring = s.add(k.ring('light', 0.15)), dust = s.add(k.motes('light', 'rise', 380, L * 0.7, 4, 0.3));
    const flare = s.opt(1, () => k.motes('holy', 'burst', 260, 5, 4, 0.4)), shade = s.opt(1, () => k.shade('light', L * 1.2, 0.35)), lamp = s.add(k.light('light', 8, 34));
    s.on('start', (e) => { s.at(gnomon, e.x, e.z, 0); gnomon.mesh.scale.set(1.1, 0.01, 1.1); s.rise(gnomon, 4.5, 0.4); s.pulse(shaft, e.x, e.z, { grow: 0.3, hold: -1 }); });
    s.on('sweep', (e) => { const len = e.length ?? L, d = e.sweep ?? 1.6, a0 = e.base ?? 0, a1 = a0 + (e.arc ?? 1.6);
      for (const l of [noon, edge, scorch]) { l.mesh.scale.set(len, 1, len); s.at(l, e.x, e.z); l.u.uGrow.value = 1; }
      dial.mesh.scale.set(len, 1, len); s.at(dial, e.x, e.z); s.go(dial.u.uGrow, 1.2, 0.3, 0, 'out', 0); s.at(shade, e.x, e.z); if (shade) s.go(shade.u.uGrow, 1, 0.3, 0, 'out', 0);
      s.run((v) => { noon.mesh.rotation.y = v; edge.mesh.rotation.y = v; scorch.mesh.rotation.y = v - 0.3; dial.u.uB.value = 1.5708 - v; }, a0, a1, d, 0, 'io', () => { s.out(noon, 0.3); s.out(edge, 0.3); s.out(scorch, 0.8); s.out(dial, 0.8); s.out(shaft, 0.5); s.out(gnomon, 0.5); s.puff(flare, e.x, e.z, 0.7, 3); });
      s.ringOut(ring, e.x, e.z, 0.5, len, 0.6); s.at(dust, e.x, e.z); s.out(dust, 0.8, d); s.flash(lamp, e.x, e.z, 5, 1, d); });
  },
};
