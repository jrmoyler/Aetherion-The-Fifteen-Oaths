// Oath 07, nature. Graftwound: seeds set in the enemy that bloom and jump.
// Sanctuary Entire: a grove that stands for a while, with a canopy overhead.
export default {
  ninja(s, k) {
    const buds = s.add(k.solid('nature', k.geo.petal, { count: 6, color: '#3f8f3a', glowAmt: 0.6, rough: 0.6, flat: false })), flower = s.add(k.solid('nature', k.geo.petal, { count: 9, color: '#c9e86a', glowAmt: 0.8, rough: 0.5, flat: false }));
    const vine = [0, 1].map(() => s.add(k.strand('nature', 0.3, 0.7))), moss = s.add(k.disc('nature', 'growth', 4.5)), pollen = s.add(k.motes('nature', 'burst', 300, 5, 3, 0.4)), ring = s.add(k.ring('nature', 0.2)), sig = s.add(k.disc('nature', 'sigil', 2.2));
    const drift = s.opt(1, () => k.motes('nature', 'rise', 260, 4, 3, 0.3)), lamp = s.add(k.light('nature', 5));
    let ids = [], j = 0; sig.u.uB.value = 5;
    s.on('start', (e) => { ids = []; s.pulse(sig, e.x, e.z, { hold: 0.2 }); });
    s.on('seed', (e) => { ids = (e.ids ?? []).slice(0, 6); buds.mesh.visible = true; buds.mesh.position.set(0, 0, 0); });
    s.on('jump', (e) => { if (s.where(e.dst, s.v)) s.beam(vine[j++ % 2], e.from.x, e.from.z, 1, s.v.x, s.v.z, 1.2, { grow: 0.2, hold: 0.2, fade: 0.4 }); });
    s.on('bloom', (e) => { const r = e.r ?? 4; s.at(flower, e.x, e.z, 0.3); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.2832; flower.place(i, 0, 0, 0, a, r * 0.55, r * 0.75, r * 0.55, 1.15); }
      flower.mesh.scale.set(0.01, 1, 0.01); s.run((v) => flower.mesh.scale.set(v, 1, v), 0.01, 1, 0.3, 0, 'back'); s.out(flower, 0.5, 0.9);
      s.pulse(moss, e.x, e.z, { grow: 0.3, hold: 1.2, fade: 1 }); s.puff(pollen, e.x, e.z, 0.8, 1); s.ringOut(ring, e.x, e.z, 0.5, r * 1.2, 0.5); s.at(drift, e.x, e.z); s.flash(lamp, e.x, e.z, 2, 0.9); ids = ids.filter((id) => id !== e.dst); });
    s.each((dt, t) => { if (!buds.mesh.visible) return; for (let i = 0; i < 6; i++) { if (i < ids.length && s.where(ids[i], s.v)) buds.place(i, s.v.x, s.v.y + 2.2 + 0.12 * Math.sin(t * 4 + i), s.v.z, t * 1.5 + i, 0.6, 0.6, 0.6, 0.5); else buds.place(i, 0, -90, 0, 0, 0.001, 0.001, 0.001); } });
  },
  sorcerer(s, k) {
    const R = 9, trunks = s.add(k.solid('earth', k.geo.spike, { count: 9, color: '#4a3826', glowAmt: 0.05, rough: 0.95 })), leaves = s.add(k.solid('nature', k.geo.rock, { count: 9, color: '#3f8a3c', glowAmt: 0.35, rough: 0.8 }));
    const canopy = s.add(k.dome('nature', 'canopy', R, 0.6)), moss = s.add(k.disc('nature', 'growth', R)), roots = [0, 1].map(() => s.add(k.strand('nature', 0.35, 0.8))), ring = s.add(k.ring('nature', 0.22)), sig = s.add(k.disc('nature', 'sigil', 3));
    const pollen = s.add(k.motes('nature', 'rise', 420, R * 0.9, 6, 0.32)), petals = s.opt(1, () => k.motes('light', 'burst', 300, R, 5, 0.4)), glow = s.opt(1, () => k.pillar('nature', 'light', R * 0.5, 7, 0.35)), lamp = s.add(k.light('nature', 6, 30));
    let x = 0, z = 0, j = 0; sig.u.uB.value = 7;
    s.on('start', (e) => s.pulse(sig, e.x, e.z, { hold: 0.4 }));
    s.on('grow', (e) => { x = e.x; z = e.z; const r = e.r ?? R; s.at(trunks, x, z); s.ringOf(trunks, 9, r * 0.92, 6.5, 1.6); s.rise(trunks, 1, 0.8, { ease: 'out' }); s.at(leaves, x, z); s.ringOf(leaves, 9, r * 0.9, 1.1, 1.5, 0, 5.4); s.rise(leaves, 1, 0.6, { delay: 0.5 });
      s.at(moss, x, z); s.go(moss.u.uGrow, 1.2, 0.9, 0, 'out', 0); s.at(canopy, x, z); s.go(canopy.u.uGrow, 1, 0.9, 0.3, 'out', 0); s.at(pollen, x, z); s.at(glow, x, z); if (glow) s.go(glow.u.uGrow, 1, 1, 0, 'out', 0); s.flash(lamp, x, z, 4, 0.8, 1.5); });
    s.on('snare', (e) => { if (s.where(e.dst, s.v)) s.beam(roots[j++ % 2], x, z, 0.2, s.v.x, s.v.z, 0.5, { grow: 0.2, hold: 0.5, fade: 0.5 }); });
    s.on('bloom', (e) => { s.ringOut(ring, e.x, e.z, 1, (e.r ?? R) * 1.2, 0.7); s.puff(petals, e.x, e.z, 1, 2); s.out(canopy, 0.8, 0.2); s.out(trunks, 0.8, 0.3); s.out(leaves, 0.6, 0.1); s.out(moss, 1.2, 0.4); s.out(pollen, 0.8); s.out(glow, 0.6); s.flash(lamp, e.x, e.z, 4, 1.1); });
  },
};
