// Oath 07, nature. Graftwound: seeds set in the enemy that bloom and jump.
// Sanctuary Entire: a grove that stands for a while, with a canopy overhead.
export default {
  ninja(s, k) {
    const T = 5, P = 11; // thorns and petals to a graft
    const thorns = s.stay(s.add(k.solid('nature', k.geo.thorn, { count: 6 * T, color: '#33491f', glowAmt: 0.12, rough: 0.85 }))), petals = s.stay(s.add(k.solid('nature', k.geo.petal, { count: 6 * P, color: '#d8455f', light: '#ff5a78', glowAmt: 0.42, rough: 0.55, flat: false }))), hearts = s.stay(s.add(k.solid('nature', k.geo.rock, { count: 12, color: '#e9d66a', light: '#ffd75a', glowAmt: 0.7, rough: 0.5 })));
    const vine = s.add(k.strand('nature', 0.5, 0.8)), sow = s.add(k.arc('nature', 10, 0.6, 0.1)), moss = s.stay(s.add(k.disc('nature', 'growth', 5))), pollen = s.add(k.motes('nature', 'burst', 300, 5, 4, 0.5)), sig = s.add(k.disc('nature', 'sigil', 3)), ring = s.add(k.ring('nature', 0.2));
    const vine2 = s.opt(1, () => k.strand('nature', 0.5, 0.8)), drift = s.opt(1, () => k.motes('nature', 'rise', 200, 4, 5, 0.4)), moss2 = s.opt(1, () => s.stay(k.disc('nature', 'growth', 5))), lamp = s.add(k.light('nature', 5));
    const gx = new Float32Array(6), gy = new Float32Array(6), gz = new Float32Array(6), up = new Float32Array(6), open = new Float32Array(6);
    let ids = [], j = 0, b = 0, base = 0, count = 0; sig.u.uB.value = 5; s.linger = 1.8;
    // the thorns lean over the body and meet; two whorls of petals open where they meet and breathe
    const pose = (i, t) => { const u = up[i], o = open[i], x = gx[i], y = gy[i], z = gz[i], H = 3.4, top = y + 0.35 + H * 0.82 * u;
      for (let q = 0; q < T; q++) { const a = q * 1.2566 + i * 0.7 + (1 - u) * 1.4, h = H * (0.82 + 0.09 * ((q * 7 + i) % 5)); thorns.place(i * T + q, x + Math.sin(a) * 1.35, y - 0.1, z + Math.cos(a) * 1.35, a + 3.14159, h * 0.92, h * u, h * 0.92); }
      const sway = 0.05 * Math.sin(t * 1.8 + i * 2);
      for (let q = 0; q < P; q++) { const outer = q < 6, a = outer ? q * 1.0472 + i : (q - 6) * 1.2566 + i + 0.5, l = outer ? 2.1 : 1.35; petals.place(i * P + q, x, top + (outer ? 0 : 0.12), z, a, l * 0.95 * o, l * o, l * 0.95 * o, (outer ? 1.22 : 0.72) * (0.25 + 0.75 * o) + sway); }
      hearts.place(6 + i, x, top + 0.24, z, t * 0.4, 0.3 * o, 0.22 * o, 0.3 * o); };
    s.on('start', (e) => { ids = []; b = 0; count = 0; up.fill(0); open.fill(0); const c = s.where(null, s.v) ? s.v : e, x = c.x, z = c.z, dx = e.dx ?? 0, dz = e.dz ?? 1; base = s.ground(x, z); s.pulse(sig, x, z, { hold: 0.3 }); sow.mesh.rotation.y = Math.atan2(dx, dz); s.pulse(sow, x, z, { grow: 0.3, hold: 0.1, fade: 0.5 }); s.puff(pollen, x + dx * 4, z + dz * 4, 0.6, 1);
      for (const l of [thorns, petals, hearts]) { l.clear(); l.mesh.visible = true; l.mesh.position.set(0, base, 0); l.mesh.scale.set(1, 1, 1); } });
    s.on('seed', (e) => { ids = (e.ids ?? []).slice(0, 6); if (s.casterAt && ids.length && s.where(ids[0], s.v)) s.beam(vine, s.casterAt.x, s.casterAt.z, 1, s.v.x, s.v.z, 1.4, { grow: 0.15, hold: 0.3, fade: 0.5 }); });
    s.on('jump', (e) => { if (s.where(e.dst, s.v)) s.beam((j++ % 2 && vine2) || vine, e.from.x, e.from.z, 2.2, s.v.x, s.v.z, 1.4, { grow: 0.2, hold: 0.3, fade: 0.5 }); });
    s.on('bloom', (e) => { const n = b++, i = n % 6, x = e.x, z = e.z; count = Math.max(count, i + 1); gx[i] = x; gz[i] = z; gy[i] = s.ground(x, z) - base;
      s.run((v) => { up[i] = v; }, 0.02, 1, 0.26, 0, 'out'); s.run((v) => { open[i] = v; }, 0.01, 1, 0.34, 0.16, 'back');
      s.pulse((n % 2 && moss2) || moss, x, z, { grow: 0.4, hold: -1 }); s.puff(pollen, x, z, 1, 2.6, 0.2); s.ringOut(ring, x, z, 0.5, (e.r ?? 4) * 1.3, 0.5, 0.16); s.at(drift, x, z); s.flash(lamp, x, z, 3, 0.9); ids = ids.filter((id) => id !== e.dst); });
    s.each((dt, t) => { if (!hearts.mesh.visible) return; for (let i = 0; i < count; i++) pose(i, t);
      for (let i = 0; i < 6; i++) { if (i < ids.length && s.where(ids[i], s.v)) { const p = 0.32 + 0.06 * Math.sin(t * 9 + i); hearts.place(i, s.v.x, s.v.y - base + 1.2, s.v.z, t * 2 + i, p, p * 1.3, p); } else hearts.place(i, 0, -90, 0, 0, 0.001, 0.001, 0.001); } });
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
