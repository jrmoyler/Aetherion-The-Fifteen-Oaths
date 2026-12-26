// Oath 13, arcane. Understudies: three figures who repeat what the lead just did.
// The Fourth Wall: a faceted wall that catches what is thrown at it and folds outward with it.
export default {
  ninja(s, k) {
    const S = 1.55;
    const cast = s.stay(s.add(k.phantom('illusion', k.geo.duelist, 3))), stage = s.stay(s.follow(s.add(k.disc('illusion', 'sigil', 6)))), lines = [0, 1].map(() => s.add(k.strand('illusion', 0.6, 0.25)));
    const cut = s.add(k.arc('illusion', 4.5, 1, 0.2)), glitter = s.add(k.motes('illusion', 'burst', 260, 4, 5, 0.45)), bow = s.add(k.ring('illusion', 0.2)), dust = s.follow(s.add(k.motes('illusion', 'orbit', 260, 5, 5, 0.3))), spots = s.add(k.pillar('illusion', 'light', 1, 8, 0.4));
    const masks = s.opt(1, () => k.solid('illusion', k.geo.petal, { count: 9, color: '#f2e6f4', glowAmt: 0.35, rough: 0.35, flat: false }));
    const line3 = s.opt(1, () => k.strand('illusion', 0.6, 0.25)), lamp = s.add(k.light('illusion', 5));
    const ls = line3 ? [...lines, line3] : lines, lunge = [0, 0, 0]; let on = false, grow = 0, bowv = 0, tx = 0, tz = 0; stage.u.uB.value = 3; s.linger = 1.6;
    s.on('start', (e) => { on = true; bowv = 0; lunge.fill(0); const ok = s.where(null, s.v), x = ok ? s.v.x : e.x, z = ok ? s.v.z : e.z; tx = x + (e.dx ?? 0) * 8; tz = z + (e.dz ?? 1) * 8; s.run((v) => { grow = v; }, 0.02, 1, 0.3, 0, 'back');
      s.at(stage, x, z); s.go(stage.u.uGrow, 1.2, 0.25, 0, 'out', 0); cast.mesh.visible = true; cast.mesh.position.set(0, s.ground(x, z), 0); cast.mesh.scale.set(1, 1, 1); cast.clear(); if (masks) { masks.clear(); s.at(masks, x, z); } s.at(spots, x, z); s.go(spots.u.uGrow, 1, 0.3, 0, 'out', 0); s.out(spots, 0.6, 0.7); s.ringOut(bow, x, z, 0.5, 6, 0.4); });
    s.on('enter', (e) => { s.at(dust, e.x, e.z); s.puff(glitter, e.x, e.z, 0.6, 3); s.flash(lamp, e.x, e.z, 2.5, 0.8); });
    s.on('echo', (e) => { const i = (e.k ?? 0) % 3; lunge[i] = 1; if (!s.where(e.dst, s.v) || !s.casterAt) return; tx = s.v.x; tz = s.v.z; const a = i * 2.094 + s.t * 0.35, c = s.casterAt; s.beam(ls[i % ls.length], c.x + Math.sin(a) * 3.2, c.z + Math.cos(a) * 3.2, 1.8, s.v.x, s.v.z, 1.1, { grow: 0.08, hold: 0.1, fade: 0.3 });
      cut.mesh.rotation.y = Math.atan2(s.v.x - c.x, s.v.z - c.z) + 3.14159; s.pulse(cut, s.v.x, s.v.z, { grow: 0.1, hold: 0.04, fade: 0.25 }); s.puff(glitter, s.v.x, s.v.z, 0.4, 1); });
    s.on('end', () => { s.run((v) => { bowv = v; }, 0, 1, 0.5, 0, 'io'); if (s.casterAt) { s.ringOut(bow, s.casterAt.x, s.casterAt.z, 0.5, 8, 0.6); s.puff(glitter, s.casterAt.x, s.casterAt.z, 0.8, 1.4); } s.hide(masks); });
    s.each((dt, t) => { if (!on || !s.casterAt) return; const c = s.casterAt, by = cast.mesh.position.y; for (let i = 0; i < 3; i++) { lunge[i] = Math.max(0, lunge[i] - dt * 3); const a = i * 2.094 + t * 0.35, r = 3.2 + lunge[i] * 1.6; const face = Math.atan2(tx - c.x - Math.sin(a) * r, tz - c.z - Math.cos(a) * r), swing = lunge[i] * Math.sin(lunge[i] * 5) * 0.9; cast.place(i, c.x + Math.sin(a) * r, c.y - by + 0.05 * Math.sin(t * 2.4 + i * 2), c.z + Math.cos(a) * r, face + swing, S * grow, S * grow, S * grow, lunge[i] * 0.35 + bowv * 0.6);
      if (masks && masks.mesh.visible) for (let q = 0; q < 3; q++) { const b = t * 1.6 + q * 2.094 + i, y = c.y - masks.mesh.position.y + 1.9 + 0.35 * Math.sin(t * 2 + q * 2 + i); masks.place(i * 3 + q, c.x + Math.sin(a) * r + Math.sin(b) * 0.95 - masks.mesh.position.x, y, c.z + Math.cos(a) * r + Math.cos(b) * 0.95 - masks.mesh.position.z, b, 0.5 * grow, 0.55 * grow, 0.5 * grow, 0.3 * Math.sin(t * 3 + q)); } } });
  },
  sorcerer(s, k) {
    const R = 8, wall = s.add(k.dome('arcane', 'facets', R)), floor = s.add(k.disc('arcane', 'sigil', R)), shards = s.stay(s.add(k.solid('arcane', k.geo.blade, { count: 12, color: '#c79be8', glowAmt: 0.55, rough: 0.05, metal: 0.6 }))), catchR = [0, 1].map(() => s.add(k.ring('arcane', 0.2)));
    const fold = s.add(k.ring('light', 0.25, 0.9)), out = s.add(k.motes('arcane', 'burst', 380, 11, 5, 0.45)), glint = s.add(k.motes('arcane', 'orbit', 280, R * 0.95, 5, 0.28)), dark = s.add(k.shade('arcane', R * 1.3, 0.4));
    const back = s.opt(1, () => k.arc('arcane', 12, 3.1, 0.85, 0.4)), lamp = s.add(k.light('arcane', 7));
    let on = false, j = 0, sp = 1, down = 0, ang = 0; s.linger = 1.7; floor.u.uB.value = 8;
    s.on('start', (e) => { on = false; s.pulse(floor, e.x, e.z, { hold: -1 }); });
    s.on('raise', (e) => { on = true; sp = 1; down = 0; const r = e.r ?? R; wall.mesh.scale.setScalar(r); s.at(wall, e.x, e.z); s.go(wall.u.uGrow, 1, 0.45, 0, 'back', 0); wall.u.uA.value = 0.4; s.at(shards, e.x, e.z, 2.2); s.at(glint, e.x, e.z, 0.5); s.at(dark, e.x, e.z); s.go(dark.u.uGrow, 1, 0.4, 0, 'out', 0); s.flash(lamp, e.x, e.z, 3, 0.7); });
    s.on('caught', (e) => { s.go(wall.u.uA, 0.4, 0.4, 0, 'out', 2.2); if (s.where(e.dst, s.v)) s.ringOut(catchR[j++ % 2], s.v.x, s.v.z, 0.3, 2.2, 0.3); });
    s.on('fold', (e) => { on = false; const r = e.r ?? 11; s.run((v) => wall.mesh.scale.setScalar(v), wall.mesh.scale.x, r, 0.3, 0, 'out'); s.out(wall, 0.35); s.out(floor, 0.5); s.out(glint, 0.3); s.out(dark, 0.8); s.run((v) => { sp = v; }, 1, 1.55, 0.3, 0, 'out', () => s.run((v) => { down = v; }, 0, 1, 0.14, 0, 'in')); // the panes fly out and stand where they stick
      s.ringOut(fold, e.x, e.z, 2, r * 1.2, 0.5); s.puff(out, e.x, e.z, 0.8, 1.5); s.pulse(back, e.x, e.z, { grow: 0.25, hold: 0.1, fade: 0.5 }); s.flash(lamp, e.x, e.z, 3, 0.7 + Math.min(0.7, (e.stored ?? 0) / 600)); });
    s.each((dt, t) => { if (!shards.mesh.visible) return; for (let i = 0; i < 12; i++) { const a = i * 0.5236 + ang, r = R * 0.72 * sp, u = 1 - down; shards.place(i, Math.sin(a) * r, Math.sin(t * 1.3 + i) * 0.8 * u - 2.5 * down, Math.cos(a) * r, a + ang * 2 * u, 2.4, 2.4, 2.4, (0.4 + i * 0.3) * u + 0.22 * down * (i % 2 ? 1 : -0.4)); } if (on) ang += dt * 0.5; });
  },
};
