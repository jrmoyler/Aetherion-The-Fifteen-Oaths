// Oath 13, arcane. Understudies: three figures who repeat what the lead just did.
// The Fourth Wall: a faceted wall that catches what is thrown at it and folds outward with it.
export default {
  ninja(s, k) {
    const cast = s.add(k.solid('illusion', k.geo.figure, { count: 3, color: '#f0a0e0', glowAmt: 0.9, rough: 0.3, flat: false, opacity: 0.45 })), stage = s.follow(s.add(k.disc('illusion', 'sigil', 4))), lines = [0, 1, 2].map(() => s.add(k.strand('illusion', 0.4, 0.2)));
    const cut = s.add(k.arc('illusion', 3, 1, 0.2)), glitter = s.add(k.motes('illusion', 'burst', 240, 3, 3, 0.4)), bow = s.add(k.ring('illusion', 0.2)), dust = s.follow(s.add(k.motes('illusion', 'orbit', 260, 3.4, 2.4, 0.28)));
    const curtain = s.opt(1, () => s.follow(k.pillar('illusion', 'light', 3.6, 3.2, 0.35))), lamp = s.add(k.light('illusion', 5));
    let on = false; const lunge = [0, 0, 0]; stage.u.uB.value = 3;
    s.on('start', (e) => { on = false; lunge.fill(0); });
    s.on('enter', (e) => { on = true; s.at(stage, e.x, e.z); s.go(stage.u.uGrow, 1.2, 0.3, 0, 'out', 0); cast.mesh.visible = true; cast.mesh.position.set(0, 0, 0); cast.mesh.scale.set(1, 1, 1); s.at(dust, e.x, e.z); s.at(curtain, e.x, e.z); if (curtain) s.go(curtain.u.uGrow, 1, 0.4, 0, 'out', 0); s.ringOut(bow, e.x, e.z, 0.5, 4, 0.4); s.flash(lamp, e.x, e.z, 2.5, 0.8); });
    s.on('echo', (e) => { const i = (e.k ?? 0) % 3; lunge[i] = 1; if (!s.where(e.dst, s.v) || !s.casterAt) return; const a = i * 2.094 + s.t * 0.6, c = s.casterAt; s.beam(lines[i], c.x + Math.sin(a) * 1.9, c.z + Math.cos(a) * 1.9, 1.2, s.v.x, s.v.z, 1.1, { grow: 0.08, hold: 0.06, fade: 0.25 });
      cut.mesh.rotation.y = Math.atan2(s.v.x - c.x, s.v.z - c.z) + 3.14159; s.pulse(cut, s.v.x, s.v.z, { grow: 0.1, hold: 0.02, fade: 0.2 }); s.puff(glitter, s.v.x, s.v.z, 0.4, 1); });
    s.on('end', (e) => { on = false; if (s.casterAt) s.ringOut(bow, s.casterAt.x, s.casterAt.z, 0.5, 5, 0.5); });
    s.each((dt, t) => { if (!on || !s.casterAt) return; const c = s.casterAt; for (let i = 0; i < 3; i++) { lunge[i] = Math.max(0, lunge[i] - dt * 4); const a = i * 2.094 + t * 0.6, r = 1.9 + lunge[i] * 1.2; cast.place(i, c.x + Math.sin(a) * r, c.y, c.z + Math.cos(a) * r, a + 3.14159, 1, 1 + lunge[i] * 0.08, 1, -lunge[i] * 0.35); } });
  },
  sorcerer(s, k) {
    const R = 8, wall = s.add(k.dome('arcane', 'facets', R)), floor = s.add(k.disc('arcane', 'sigil', R)), shards = s.add(k.solid('arcane', k.geo.blade, { count: 12, color: '#e9c8ff', glowAmt: 1, rough: 0.05, metal: 0.9 })), catchR = [0, 1].map(() => s.add(k.ring('arcane', 0.2)));
    const fold = s.add(k.ring('light', 0.25, 0.9)), out = s.add(k.motes('arcane', 'burst', 380, 11, 5, 0.45)), glint = s.add(k.motes('arcane', 'orbit', 280, R * 0.95, 5, 0.28)), dark = s.add(k.shade('arcane', R * 1.3, 0.4));
    const back = s.opt(1, () => k.arc('arcane', 12, 3.1, 0.6)), lamp = s.add(k.light('arcane', 7));
    let on = false, j = 0, sp = 1; floor.u.uB.value = 8;
    s.on('start', (e) => { on = false; s.pulse(floor, e.x, e.z, { hold: -1 }); });
    s.on('raise', (e) => { on = true; sp = 1; const r = e.r ?? R; wall.mesh.scale.setScalar(r); s.at(wall, e.x, e.z); s.go(wall.u.uGrow, 1, 0.45, 0, 'back', 0); wall.u.uA.value = 0.4; s.at(shards, e.x, e.z, 2.2); s.at(glint, e.x, e.z, 0.5); s.at(dark, e.x, e.z); s.go(dark.u.uGrow, 1, 0.4, 0, 'out', 0); s.flash(lamp, e.x, e.z, 3, 0.7); });
    s.on('caught', (e) => { s.go(wall.u.uA, 0.4, 0.4, 0, 'out', 2.2); if (s.where(e.dst, s.v)) s.ringOut(catchR[j++ % 2], s.v.x, s.v.z, 0.3, 2.2, 0.3); });
    s.on('fold', (e) => { on = false; const r = e.r ?? 11; s.run((v) => wall.mesh.scale.setScalar(v), wall.mesh.scale.x, r, 0.3, 0, 'out'); s.out(wall, 0.35); s.out(floor, 0.5); s.out(glint, 0.3); s.out(dark, 0.8); s.run((v) => { sp = v; }, 1, 2.2, 0.3, 0, 'out', () => s.out(shards, 0.3));
      s.ringOut(fold, e.x, e.z, 2, r * 1.2, 0.5); s.puff(out, e.x, e.z, 0.8, 1.5); s.pulse(back, e.x, e.z, { grow: 0.25, hold: 0.1, fade: 0.5 }); s.flash(lamp, e.x, e.z, 3, 0.7 + Math.min(0.7, (e.stored ?? 0) / 600)); });
    s.each((dt, t) => { if (!shards.mesh.visible) return; for (let i = 0; i < 12; i++) { const a = i * 0.5236 + t * 0.5, r = R * 0.72 * sp; shards.place(i, Math.sin(a) * r, Math.sin(t * 1.3 + i) * 0.8, Math.cos(a) * r, a + t, 1.5, 1.8, 1.5, 0.4 + i * 0.3); } });
  },
};
