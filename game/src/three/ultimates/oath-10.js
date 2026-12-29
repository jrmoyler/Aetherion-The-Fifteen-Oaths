// Oath 10, cosmic. Perigee: a well that gathers bodies into orbit and collapses on the count.
// Predicted Impact: a reticle, a lock, and the thing the reticle promised.
export default {
  ninja(s, k) {
    const R = 8, core = s.add(k.solid('gravity', k.geo.sphere, { stuff: 'ice', color: '#07050f', glowAmt: 0.25, rough: 0.2, metal: 0.9 })), disk = s.add(k.disc('gravity', 'vortex', R)), dark = s.add(k.shade('gravity', R * 1.6, 0.8));
    const moons = s.add(k.solid('gravity', k.geo.rock, { stuff: 'ice', count: 10, color: '#4a3f78', glowAmt: 0.45, rough: 0.8 })), halo = s.add(k.ring('cosmic', 0.12)), shock = s.add(k.ring('gravity', 0.3)), stars = s.add(k.motes('cosmic', 'orbit', 380, R, 3, 0.3));
    const debris = s.add(k.motes('gravity', 'burst', 320, R * 1.3, 6, 0.42)), scar = s.opt(1, () => s.stay(k.disc('gravity', 'crack', R * 0.8))), lens = s.opt(2, () => k.dome('cosmic', 'facets', 2.6, 0.5)), lamp = s.add(k.light('cosmic', 7));
    let x = 0, z = 0, sq = 1, live = false; s.stay(moons); s.linger = 1.6;
    s.on('start', (e) => { live = false; x = e.x; z = e.z; s.at(dark, x, z); s.go(dark.u.uGrow, 1, 0.4, 0, 'out', 0); s.ringOut(shock, x, z, R, 1, 0.4); s.at(core, x, z, 3.2); s.run((v) => core.mesh.scale.setScalar(v), 0.01, 0.8, 0.35, 0, 'back'); });
    s.on('open', (e) => { x = e.x; z = e.z; sq = 1; live = true; const hold = e.hold ?? 2; s.at(dark, x, z); s.go(dark.u.uGrow, 1, 0.4, 0, 'out', 0); s.at(disk, x, z); s.go(disk.u.uGrow, 1.2, 0.5, 0, 'out', 0); s.at(core, x, z, 3.2); s.run((v) => core.mesh.scale.setScalar(v), 0.8, 2, 0.5, 0, 'back');
      s.at(moons, x, z, 3.2); s.at(stars, x, z, 1); s.at(lens, x, z, 0.6); if (lens) lens.u.uGrow.value = 1; halo.mesh.scale.set(R, 1, R); s.at(halo, x, z); s.run((v) => { sq = v; }, 1, 0.35, hold, 0, 'in'); });
    s.on('collapse', (e) => { live = false; s.run((v) => core.mesh.scale.setScalar(v), 2, 0.01, 0.14, 0, 'in', () => s.hide(core)); s.hide(halo);
      // what was in orbit is let go: the moons are flung out in arcs, land, and lie round the crater
      s.at(moons, x, z, 0); s.run((v) => { for (let i = 0; i < 10; i++) { const a = i * 2.4, r = 0.4 + (2.6 + (i % 4) * 1.3) * Math.min(1, v * 1.15), w = 0.42 + (i % 3) * 0.16; moons.place(i, Math.sin(a) * r, Math.max(w * 0.35, 3.2 * (1 - v) + 9 * v * (1 - v)), Math.cos(a) * r, a + v * 5, w, w * 0.9, w, v * 4); } }, 0, 1, 0.65, 0.12, 'lin'); s.out(stars, 0.2); s.out(disk, 0.6); s.out(dark, 1); s.hide(lens);
      s.ringOut(shock, x, z, 0.5, (e.r ?? R) * 1.5, 0.5, 0.12); s.puff(debris, x, z, 0.9, 2.4, 0.12); s.pulse(scar, x, z, { grow: 0.15, hold: -1, delay: 0.12 }); s.flash(lamp, x, z, 3, 1.3); });
    s.each((dt, t) => { if (!live) return; for (let i = 0; i < 10; i++) { const a = t * (1.2 + (1 - sq) * 6) * (0.7 + (i % 3) * 0.25) + i * 0.63, r = (2 + (i % 4) * 1.5) * sq; moons.place(i, Math.sin(a) * r, Math.sin(a * 0.7 + i) * 0.8 * sq, Math.cos(a) * r, a * 2, 0.32 + (i % 3) * 0.12, 0.32, 0.32 + (i % 2) * 0.1); } halo.mesh.scale.set(R * sq, 1, R * sq); });
  },
  sorcerer(s, k) {
    const R = 9, ret = s.add(k.disc('cosmic', 'clock', R)), eye = s.add(k.disc('light', 'sigil', 2, 0.7)), rock = s.stay(s.add(k.solid('cosmic', k.geo.rock, { color: '#2b2140', light: '#ff7a3c', glowAmt: 0.24, rough: 0.7 }))), tail = s.add(k.strand('fire', 2.6, 0.25));
    const tail2 = s.add(k.strand('cosmic', 5, 0.5, 0.6)), blast = s.add(k.pillar('cosmic', 'flame', R * 0.5, 15, 0.5)), ring = s.add(k.ring('cosmic', 0.25)), scar = s.stay(s.add(k.disc('cosmic', 'crack', R))), dark = s.add(k.shade('cosmic', R * 1.5, 0.7));
    const debris = s.opt(1, () => k.motes('cosmic', 'fountain', 380, R * 1.2, 5, 0.6)), sparks = s.opt(1, () => k.motes('fire', 'burst', 300, R, 6, 0.45)), lamp = s.add(k.light('cosmic', 10, 38));
    let x = 0, z = 0, fall = 0, T = 1; eye.u.uB.value = 3; s.linger = 1.8;
    const set = (nx, nz) => { x = nx; z = nz; s.at(ret, x, z); s.at(eye, x, z); };
    s.on('start', (e) => { fall = 0; set(e.x, e.z); ret.mesh.scale.set(R, 1, R); s.go(ret.u.uGrow, 1.2, 0.25, 0, 'out', 0); ret.u.uA.value = 0; s.go(eye.u.uGrow, 1.2, 0.25, 0, 'out', 0); });
    s.on('reticle', (e) => { set(e.x, e.z); ret.mesh.scale.set(e.r ?? R, 1, e.r ?? R); eye.mesh.scale.set(e.eye ?? 2, 1, e.eye ?? 2); });
    s.on('track', (e) => { if (e.x != null) set(e.x, e.z); });
    s.on('lock', (e) => { set(e.x, e.z); T = e.fall ?? 1; fall = 0.0001; s.go(ret.u.uA, 1, T, 0, 'lin', 0.02); s.at(dark, x, z); s.go(dark.u.uGrow, 1, T, 0, 'out', 0); rock.mesh.visible = true; rock.mesh.scale.setScalar(1.8); tail.mesh.visible = true; tail2.mesh.visible = true; tail.u.uFade.value = 1; tail2.u.uFade.value = 1; tail.u.uGrow.value = 1; tail2.u.uGrow.value = 1; });
    s.on('impact', (e) => { fall = 0; rock.mesh.position.set(e.x, s.ground(e.x, e.z) - 0.2, e.z); s.run((v) => rock.mesh.scale.set(2.3, v, 2.3), 0.5, 1.7, 0.16, 0, 'back'); s.out(tail, 0.25); s.out(tail2, 0.5); s.hide(ret); s.out(eye, 0.6); s.pulse(blast, e.x, e.z, { grow: 0.15, hold: 0.5, fade: 0.9 }); s.ringOut(ring, e.x, e.z, 1, (e.r ?? R) * 1.6, 0.6); s.pulse(scar, e.x, e.z, { grow: 0.2, hold: -1 }); s.puff(debris, e.x, e.z, 1.2); s.puff(sparks, e.x, e.z, 0.8, 1); s.out(dark, 1.2, 0.3); s.flash(lamp, e.x, e.z, 5, 1.4, 1.3); });
    s.each((dt) => { if (fall <= 0) return; fall = Math.min(1, fall + dt / T); const g = s.ground(x, z), u = 1 - fall, px = x - 22 * u, py = g + 1 + 60 * u, pz = z - 14 * u; rock.mesh.position.set(px, py, pz); rock.mesh.rotation.x += dt * 5;
      tail.u.uP0.value.set(px, py, pz); tail.u.uP1.value.set(px - 5.5, py + 15, pz - 3.5); tail2.u.uP0.value.set(px, py, pz); tail2.u.uP1.value.set(px - 9, py + 24, pz - 5.7); });
  },
};
