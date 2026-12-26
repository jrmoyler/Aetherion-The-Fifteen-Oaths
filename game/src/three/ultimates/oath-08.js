// Oath 08, poison. Assay: every dose measured into a vial over the patient, then the bill.
// Distillation Column: a walking still that grows on what it is fed.
export default {
  ninja(s, k) {
    const flask = s.add(k.solid('poison', k.geo.flask, { color: '#5f8f1c', glowAmt: 0.55, rough: 0.08, metal: 0.2, flat: false })), vials = s.add(k.solid('poison', k.geo.glass, { count: 6, color: '#7fae2a', glowAmt: 0.6, rough: 0.08, metal: 0.1, flat: false })), cone = s.add(k.arc('poison', 9, 0.5, 0.1));
    const acid = [0, 1].map(() => s.stay(s.add(k.disc('poison', 'molten', 4)))), crowns = [0, 1].map(() => s.add(k.pillar('poison', 'crown', 2.3, 4.6))), splash = s.add(k.motes('poison', 'burst', 300, 5, 5, 0.5)), sig = s.add(k.disc('poison', 'sigil', 3));
    const third = s.opt(1, () => k.pillar('poison', 'crown', 2.3, 4.6)), column = s.opt(1, () => k.pillar('poison', 'water', 0.7, 8)), ring = s.opt(1, () => k.ring('poison', 0.22)), fumes = s.opt(1, () => k.pillar('poison', 'vapour', 3, 5, 0.6)), drip = s.opt(2, () => k.motes('poison', 'fountain', 200, 3, 2.5, 0.4)), lamp = s.add(k.light('poison', 5));
    const gs = third ? [...crowns, third] : crowns; if (column) { column.u.uA.value = 4; column.u.uB.value = 0.5; } let ids = [], j = 0; sig.u.uB.value = 6; s.linger = 1.8; s.air(vials); s.air(flask);
    s.on('start', (e) => { ids = []; j = 0; const c = s.where(null, s.v) ? s.v : e, x = c.x, z = c.z; s.pulse(sig, x, z, { hold: 0.3 }); s.at(flask, x, z, 2.4); flask.mesh.rotation.z = 0; s.run((v) => flask.mesh.scale.set(3.2 * v, 4.2 * v, 3.2 * v), 0.01, 1, 0.22, 0, 'back'); });
    s.on('vial', (e) => { ids = (e.ids ?? []).slice(0, 6); cone.mesh.rotation.y = Math.atan2(e.dx, e.dz); s.pulse(cone, e.x, e.z, { grow: 0.2, hold: 0.15, fade: 0.5 }); vials.mesh.visible = true; vials.mesh.position.set(0, 0, 0);
      const tx = e.x + e.dx * 4.5, tz = e.z + e.dz * 4.5, y0 = flask.mesh.position.y; s.run((v) => { flask.mesh.position.set(e.x + (tx - e.x) * v, y0 - 1.4 * v, e.z + (tz - e.z) * v); flask.mesh.rotation.z = v * 1.2; }, 0, 1, 0.16, 0, 'in', () => { s.hide(flask); s.puff(splash, tx, tz, 0.7, 2.5); s.ringOut(ring, tx, tz, 0.5, 8, 0.45); const c = gs[gs.length - 1]; c.u.uSeed.value = 1.3; s.pulse(c, tx, tz, { grow: 0.25, hold: 0.1, fade: 0.5 }); s.pulse(fumes, tx, tz, { grow: 0.3, hold: 0.6, fade: 0.9 }); }); });
    s.on('due', (e) => { ids = ids.filter((id) => id !== e.dst); { const c = gs[j % gs.length]; c.u.uSeed.value = j * 3.7; s.pulse(c, e.x, e.z, { grow: 0.28, hold: 0.12, fade: 0.55 }); } s.pulse(column, e.x, e.z, { grow: 0.1, hold: 0.25, fade: 0.5 }); s.pulse(acid[j % 2], e.x, e.z, { grow: 0.15, hold: -1 }); j++; s.puff(splash, e.x, e.z, 0.7, 2); s.puff(drip, e.x, e.z, 0.7, 0.4); s.flash(lamp, e.x, e.z, 2, 0.9, 0.6); });
    s.each((dt, t) => { if (!vials.mesh.visible) return; for (let i = 0; i < 6; i++) { if (i < ids.length && s.where(ids[i], s.v)) vials.place(i, s.v.x, s.v.y + 2.5 + 0.1 * Math.sin(t * 3 + i * 1.7), s.v.z, t * 0.8 + i, 0.9, 1.2, 0.9); else vials.place(i, 0, -90, 0, 0, 0.001, 0.001, 0.001); } });
  },
  sorcerer(s, k) {
    const glass = s.add(k.solid('poison', k.geo.pillar, { color: '#bfe07a', glowAmt: 0.5, rough: 0.05, flat: false, opacity: 0.3 })), vapour = s.add(k.pillar('poison', 'vapour', 1, 11)), plates = s.add(k.solid('poison', k.geo.sphere, { count: 5, color: '#3a4230', glowAmt: 0.12, rough: 0.35, metal: 0.8, flat: false }));
    const pool = s.add(k.disc('poison', 'vortex', 1)), ring = s.add(k.ring('poison', 0.2)), bubbles = s.add(k.motes('poison', 'rise', 380, 1, 10, 0.4)), sig = s.add(k.disc('poison', 'sigil', 2.4)), burst = s.add(k.motes('poison', 'burst', 300, 7, 5, 0.45));
    const spill = s.stay(s.add(k.disc('poison', 'molten', 1))); s.stay(plates); s.linger = 1.7;
    const head = s.opt(1, () => k.pillar('poison', 'flame', 1, 4, 0.7)), crown = s.opt(1, () => k.pillar('poison', 'crown', 1, 5)), lamp = s.add(k.light('poison', 6));
    const parts = [glass, vapour, plates, pool, bubbles, head]; let r = 3, x = 0, z = 0;
    const size = (v) => { r = v; glass.mesh.scale.set(v * 0.9, glass.mesh.scale.y, v * 0.9); vapour.mesh.scale.set(v * 0.8, 11, v * 0.8); pool.mesh.scale.set(v * 1.5, 1, v * 1.5); bubbles.mesh.scale.set(v * 0.8, 1, v * 0.8); if (head) head.mesh.scale.set(v * 0.7, 4, v * 0.7); for (let i = 0; i < 5; i++) plates.place(i, 0, 1.6 + i * 1.9, 0, 0.3 * i, v * 1.05, 0.09, v * 1.05); };
    const move = (nx, nz) => { x = nx; z = nz; for (const l of parts) if (l) { const y = s.ground(nx, nz); l.mesh.position.set(nx, y + (l.lift ?? 0) + (l === head ? 10 : 0), nz); } };
    s.on('start', (e) => s.pulse(sig, e.x, e.z, { hold: 0.3 }));
    s.on('rise', (e) => { for (const l of parts) if (l) { l.mesh.visible = true; if (l.u?.uFade) l.u.uFade.value = 1; } move(e.x, e.z); size(e.r ?? 3); s.rise(glass, 10, 0.6, { ease: 'out' }); s.rise(plates, 1, 0.6, { ease: 'out' }); s.go(vapour.u.uGrow, 1, 0.6, 0, 'out', 0); if (head) s.go(head.u.uGrow, 1, 0.5, 0.4, 'out', 0); pool.u.uGrow.value = 1.2; s.ringOut(ring, e.x, e.z, 0.5, (e.r ?? 3) * 2, 0.5); s.flash(lamp, e.x, e.z, 4, 0.8); });
    s.on('drift', (e) => { const x0 = x, z0 = z; s.run((v) => move(x0 + (e.x - x0) * v, z0 + (e.z - z0) * v), 0, 1, 0.25, 0, 'lin'); if (e.r && Math.abs(e.r - r) > 0.01) size(e.r); });
    s.on('fed', (e) => { const r0 = r; s.run(size, r0, e.r ?? r0 + 0.5, 0.3, 0, 'back'); s.ringOut(ring, e.x, e.z, r0, (e.r ?? r0) * 2.2, 0.4); s.flash(lamp, e.x, e.z, 4, 0.6, 0.4); });
    s.on('spent', () => { s.puff(burst, x, z, 0.9, 3); s.ringOut(ring, x, z, r, r * 3, 0.5); for (const l of parts) if (l !== plates) s.out(l, l === glass ? 0.25 : 0.6);
      // the still comes apart: its plates drop one after another and lie where they fell, in what they were distilling
      if (crown) { crown.mesh.scale.set(r * 1.2, 5, r * 1.2); s.pulse(crown, x, z, { grow: 0.3, hold: 0.1, fade: 0.6 }); } spill.mesh.scale.set(r * 1.9, 1, r * 1.9); s.pulse(spill, x, z, { grow: 0.5, hold: -1 });
      s.run((v) => { for (let i = 0; i < 5; i++) { const u = Math.min(1, Math.max(0, v * 1.9 - i * 0.2)), f = u * u, a = i * 2.4 + 0.6, d = r * 0.85 * u * (i ? 1 : 0.2); plates.place(i, Math.sin(a) * d, (1.6 + i * 1.9) * (1 - f) + 0.32 * f, Math.cos(a) * d, a, r * (1.05 - 0.42 * u), 0.09, r * (1.05 - 0.42 * u), 0.42 * f * (i % 2 ? 1 : -1)); } }, 0, 1, 0.75, 0.05, 'lin'); });
  },
};
