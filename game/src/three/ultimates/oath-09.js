// Oath 09, light. Vow at First Light: a blade of light sworn over each ally; a blow against them is answered.
// Meridian: a gnomon and the line of noon, swept across the field.
export default {
  ninja(s, k) {
    const oaths = s.add(k.solid('holy', k.geo.sword, { count: 6, color: '#f3e2ac', glowAmt: 0.5, rough: 0.2, metal: 0.6 })), seal = s.add(k.disc('holy', 'sigil', 10)), dawn = s.add(k.pillar('holy', 'light', 1.1, 11, 0.6));
    const answers = [0, 1].map(() => s.add(k.strand('holy', 0.45, 0.05))), ring = s.add(k.ring('holy', 0.2)), motes = s.add(k.motes('holy', 'burst', 240, 3, 3, 0.4)), halo = s.add(k.ring('light', 0.1, 0.8));
    const rays = s.opt(1, () => k.motes('holy', 'rise', 320, 9, 6, 0.3)), lamp = s.add(k.light('holy', 6));
    const vow = s.stay(s.add(k.disc('holy', 'crack', 6))), marks = s.opt(1, () => s.stay(k.pillar('holy', 'light', 0.5, 5, 0.7))); s.stay(oaths);
    let ids = [], j = 0, down = 0; seal.u.uB.value = 12; s.linger = 1.8; const put = (i, a, sink) => { const S = 2.6, h = s.v.y + 5.4 + 0.1 * Math.sin(a * 2 + i); oaths.place(i, s.v.x + 0.9 * sink, h + (s.v.y + S - 0.35 - h) * sink, s.v.z + 0.5 * sink, a * 0.7 * (1 - sink), S * 0.95, S, S * 0.95, 3.14159, 0.1 * sink); };
    s.on('start', (e) => { ids = []; down = 0; s.pulse(dawn, e.x, e.z, { grow: 0.3, hold: 0.3, fade: 0.6 }); });
    s.on('sworn', (e) => { ids = (e.ids ?? []).slice(0, 6); const r = e.r ?? 10; seal.mesh.scale.set(r, 1, r); s.pulse(seal, e.x, e.z, { grow: 0.5, hold: 1.2, fade: 1.2 }); s.ringOut(halo, e.x, e.z, 0.5, r, 0.7); oaths.mesh.visible = true; oaths.mesh.position.set(0, 0, 0); s.at(rays, e.x, e.z); s.out(rays, 1, 2); s.flash(lamp, e.x, e.z, 4, 0.8, 1.2); });
    s.on('answer', (e) => { if (s.where(e.from, s.v)) s.beam(answers[j++ % 2], s.v.x, s.v.z, 3, e.x, e.z, 1, { grow: 0.07, hold: 0.1, fade: 0.3 }); s.ringOut(ring, e.x, e.z, 0.3, 2.5, 0.3); s.puff(motes, e.x, e.z, 0.5, 1); s.flash(lamp, e.x, e.z, 2, 0.7, 0.4); });
    // the vow is kept: every blade comes down beside the one it guarded and stands there a moment
    s.on('end', () => { if (!ids.length || !s.where(ids[0], s.v)) return; const x = s.v.x, z = s.v.z; s.run((v) => { down = v; }, 0, 1, 0.16, 0, 'in', () => { s.pulse(vow, x + 0.9, z + 0.5, { grow: 0.25, hold: -1 }); s.ringOut(ring, x + 0.9, z + 0.5, 0.3, 6, 0.45); s.puff(motes, x + 0.9, z + 0.5, 0.7, 0.5); s.pulse(marks, x + 0.9, z + 0.5, { grow: 0.15, hold: -1 }); s.flash(lamp, x, z, 2, 0.8, 0.5); }); });
    s.each((dt, t) => { if (!oaths.mesh.visible) return; for (let i = 0; i < 6; i++) { if (i < ids.length && s.where(ids[i], s.v)) put(i, t, down); else oaths.place(i, 0, -90, 0, 0, 0.001, 0.001, 0.001); } });
  },
  sorcerer(s, k) {
    const L = 16, noon = s.add(k.arc('light', L, 0.11, 0.02)), edge = s.add(k.arc('holy', L, 0.03, 0.02, 0.9)), dial = s.add(k.disc('light', 'clock', L)), gnomon = s.add(k.solid('light', k.geo.plumb, { color: '#f4d58a', glowAmt: 0.9, rough: 0.25, metal: 0.8, flat: false }));
    const shaft = s.add(k.pillar('light', 'light', 0.7, 14, 0.5)), burn = s.stay(s.add(k.arc('fire', L, 0.8, 0.12, 0.8))), scorch = s.add(k.arc('fire', L, 0.4, 0.05, 0.35)), ring = s.add(k.ring('light', 0.15)), dust = s.add(k.motes('light', 'rise', 380, L * 0.7, 4, 0.3));
    const flare = s.opt(1, () => k.motes('holy', 'burst', 260, 5, 4, 0.4)), shade = s.opt(1, () => k.shade('light', L * 1.2, 0.35)), glass = s.opt(1, () => s.stay(k.disc('fire', 'crack', L * 0.55))), lamp = s.add(k.light('light', 8, 34));
    s.stay(dial); s.stay(gnomon); s.linger = 1.8;
    s.on('start', (e) => { s.at(gnomon, e.x, e.z, 0); gnomon.mesh.scale.set(1.1, 0.01, 1.1); s.rise(gnomon, 4.5, 0.4); s.pulse(shaft, e.x, e.z, { grow: 0.3, hold: -1 }); });
    s.on('sweep', (e) => { const len = e.length ?? L, d = e.sweep ?? 1.6, a0 = e.base ?? 0, a1 = a0 + (e.arc ?? 1.6);
      for (const l of [noon, edge, scorch]) { l.mesh.scale.set(len, 1, len); s.at(l, e.x, e.z); l.u.uGrow.value = 1; }
      dial.mesh.scale.set(len, 1, len); s.at(dial, e.x, e.z); s.go(dial.u.uGrow, 1.2, 0.3, 0, 'out', 0); s.at(shade, e.x, e.z); if (shade) s.go(shade.u.uGrow, 1, 0.3, 0, 'out', 0);
      s.run((v) => { noon.mesh.rotation.y = v; edge.mesh.rotation.y = v; scorch.mesh.rotation.y = v - 0.3; dial.u.uB.value = 1.5708 - v; }, a0, a1, d, 0, 'io', () => { s.out(noon, 0.3); s.out(edge, 0.3); s.out(scorch, 0.8); s.go(dial.u.uFade, 0.45, 0.6); s.out(shaft, 0.5); s.puff(flare, e.x, e.z, 0.7, 3); });
      // the ground the line passed over: burnt behind it, and still hot when it stops
      burn.mesh.scale.set(len, 1, len); burn.mesh.rotation.y = (a0 + a1) / 2; s.wait(d * 0.35, () => { s.at(burn, e.x, e.z); burn.u.uFade.value = 0; s.go(burn.u.uFade, 0.75, d * 0.6); burn.u.uGrow.value = 1; }); burn.u.uA.value = Math.abs(a1 - a0) / 2 + 0.08;
      const gx = e.x + Math.sin((a0 + a1) / 2) * len * 0.5, gz = e.z + Math.cos((a0 + a1) / 2) * len * 0.5; s.pulse(glass, gx, gz, { grow: 0.5, hold: -1, delay: d * 0.6 });
      s.ringOut(ring, e.x, e.z, 0.5, len, 0.6); s.at(dust, e.x, e.z); s.out(dust, 0.8, d); s.flash(lamp, e.x, e.z, 5, 1, d); });
  },
};
