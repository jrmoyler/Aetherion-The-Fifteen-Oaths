// Oath 01, fire. Tempering Run: three great blades out of the forge, one left standing by every pass, brought together
// and quenched black. Cindervault Unsealed: a volcano, and the day it had.
const PI = Math.PI;
export default {
  ninja(s, k) {
    const H = 5.8, blades = s.air(s.stay(s.add(k.solid('fire', k.geo.katana, { count: 3, color: '#ffffff', light: '#ff5a14', glowAmt: 1, rough: 0.32, metal: 0.35 })))), char = s.stay(s.add(k.ground('fire', 'scorch', 7)));
    const seams = [0, 1, 2].map(() => s.add(k.strand('fire', 1.4, 0.12))), ring = s.add(k.ring('fire', 0.2)), sparks = s.add(k.motes('fire', 'burst', 300, 6, 5, 0.5)), steam = s.add(k.pillar('frost', 'vapour', 3.4, 7, 0.8));
    const shade = s.opt(1, () => k.shade('fire', 10, 0.5)), emb = s.opt(1, () => k.motes('fire', 'rise', 300, 4, 5, 0.35)), trail = s.opt(1, () => k.motes('fire', 'burst', 200, 4, 6, 0.6)), lamp = s.add(k.light('fire', 7));
    // pose of each blade: [x, y, z, lean, point-up 0 .. point-down 1], where it was and where it goes
    const from = [0, 1, 2].map(() => new Float32Array(5)), to = [0, 1, 2].map(() => new Float32Array(5)), now = [0, 1, 2].map(() => new Float32Array(5)), u = new Float32Array(3), sent = new Uint8Array(3); let yaw = 0, open = 0; s.linger = 2;
    const hue = (v) => blades.mesh.material.color.setRGB(1 - 0.95 * v, 1 - 0.84 * v, 1 - 0.3 * v); // out of the fire, and quenched
    const send = (i, x, y, z, lean, d, delay = 0) => { from[i].set(now[i]); const q = to[i]; q[0] = x; q[1] = y; q[2] = z; q[3] = lean; q[4] = 1; sent[i] = 1; u[i] = 0; s.run((v) => { u[i] = v; }, 0, 1, d, delay, 'in'); };
    s.on('start', (e) => { sent.fill(0); hue(0); u.fill(0); open = 0; const b = s.beyond(s.casterAt?.x ?? e.x, s.casterAt?.z ?? e.z, 0); yaw = b.yaw; blades.mesh.position.set(0, 0, 0); blades.mesh.visible = true; s.run((v) => { open = v; }, 0.25, 1, 0.26, 0, 'back'); s.puff(sparks, b.x, b.z, 0.6, 1.2); s.flash(lamp, b.x, b.z, 3, 0.8, 0.5); });
    s.on('dash', (e) => { const i = e.i % 3, b = s.beyond(e.to.x, e.to.z, 2.4); s.beam(seams[i], e.from.x, e.from.z, 0.25, e.to.x, e.to.z, 0.25, { grow: 0.14, hold: -1 }); send(i, b.x + b.dz * (i - 1) * 2.6, b.y + H * 0.84, b.z - b.dx * (i - 1) * 2.6, (i - 1) * -0.3, 0.2); s.puff(trail ?? sparks, b.x, b.z, 0.6, 0.3, 0.2); s.ringOut(ring, b.x, b.z, 0.5, 5, 0.35, 0.2); s.flash(lamp, e.to.x, e.to.z, 2, 0.5, 0.4); });
    s.on('quench', (e) => {
      let x = 0, z = 0, n = 0; for (const q of e.seams ?? []) { x += q[0] + q[2]; z += q[1] + q[3]; n += 2; } if (!n) return; x /= n; z /= n; const b = s.beyond(x, z, 1.8), bx = b.x, bz = b.z, by = b.y, dx = b.dx, dz = b.dz;
      for (const l of seams) if (l.mesh.visible) { l.u.uA.value = 1.4; s.go(l.u.uA, 3, 0.12); s.out(l, 0.9, 0.25); }
      for (let i = 0; i < 3; i++) send(i, bx + dz * (i - 1) * 1.7, by + H * 0.8, bz - dx * (i - 1) * 1.7, (i - 1) * 0.42, 0.13); s.at(shade, bx, bz); if (shade) s.go(shade.u.uGrow, 1, 0.2, 0, 'out', 0);
      s.wait(0.13, () => { s.at(char, bx, bz); char.u.uA.value = 1; s.go(char.u.uGrow, 1.2, 0.25, 0, 'out', 0.1); s.go(char.u.uA, 0.25, 2.4, 0.4, 'lin'); s.heat(blades, 0.1, 0.8, 0.2); s.run(hue, 0, 1, 0.8, 0.2, 'io'); s.pulse(steam, bx, bz, { grow: 0.4, hold: 0.7, fade: 1.1 }); s.ringOut(ring, bx, bz, 1, 11, 0.6); s.puff(sparks, bx, bz, 0.9, 1); s.at(emb, bx, bz); s.flash(lamp, bx, bz, 3, 1.3); });
    });
    // until a blade is called for it stands with the others in a fan behind the fight, points up
    s.each(() => { if (!blades.mesh.visible) return; const c = s.casterAt; for (let i = 0; i < 3; i++) { const q = now[i], a = from[i], b = to[i], v = u[i]; if (sent[i]) for (let j = 0; j < 5; j++) q[j] = a[j] + (b[j] - a[j]) * v; else if (c) { q[0] = c.x + Math.sin(yaw) * 3.8 + Math.cos(yaw) * (i - 1) * 1.5 * open; q[1] = c.y + 0.5; q[2] = c.z + Math.cos(yaw) * 3.8 - Math.sin(yaw) * (i - 1) * 1.5 * open; q[3] = (i - 1) * 0.62 * open; q[4] = 0; }
      const h = H * (sent[i] ? 1 : Math.min(1, open)); blades.place(i, q[0], q[1], q[2], yaw + PI, h, h, h, 0, q[3] + q[4] * PI); } });
  },
  sorcerer(s, k) {
    const R = 7, H = 6.6, cone = s.stay(s.add(k.solid('fire', k.geo.volcano, { color: '#ffffff', light: '#ff5a12', glowAmt: 0.5, rough: 0.95, metal: 0 }))), ash = s.air(s.add(k.solid('fire', k.geo.billow, { color: '#5b4a48', light: '#ff6a1e', glowAmt: 0.9, rough: 1, metal: 0 })));
    const scar = s.stay(s.add(k.ground('fire', 'scorch', R * 1.25))), mark = s.add(k.disc('fire', 'molten', R)), fire = s.add(k.pillar('fire', 'flame', 1.9, 9)), ring = s.add(k.ring('fire', 0.22)), rocks = s.add(k.motes('fire', 'fountain', 340, R * 1.2, 5, 0.8));
    const bombs = s.add(k.solid('fire', k.geo.rock, { count: 7, color: '#3a2a26', light: '#ff6a1e', glowAmt: 1.1, rough: 0.9 })), embers = s.opt(1, () => k.motes('fire', 'rise', 380, R, 9, 0.4)), core = s.opt(1, () => k.pillar('light', 'flame', 1.1, 11, 0.8)), shade = s.opt(1, () => k.shade('fire', R * 1.5, 0.6)), lamp = s.add(k.light('fire', 9, 34));
    let x = 0, z = 0, g = 0, w = 0; s.linger = 2;
    const size = (v) => { cone.mesh.scale.set(4.3 * (0.55 + 0.45 * v), H * v, 4.3 * (0.55 + 0.45 * v)); };
    s.on('start', (e) => { const b = s.beyond(e.x, e.z, 5.4, 2.5); x = b.x; z = b.z; g = b.y; w = b.yaw; s.at(cone, x, z, -0.1); cone.mesh.rotation.y = w; s.run(size, 0.02, 0.34, 0.3, 0, 'out'); s.puff(rocks, x, z, 0.7, 0.5); s.at(scar, e.x, e.z); scar.u.uA.value = 0.4; s.go(scar.u.uGrow, 0.5, 0.4, 0, 'out', 0); s.at(embers, x, z); });
    s.on('mark', (e) => { const f = e.fuse ?? 1.6; s.at(mark, e.x, e.z); mark.u.uGrow.value = 1.2; s.go(mark.u.uA, 1, f, 0, 'lin', 0.02); s.at(shade, e.x, e.z); if (shade) s.go(shade.u.uGrow, 1, 0.5, 0, 'out', 0); s.run(size, 0.34, 0.92, f, 0, 'io'); s.heat(cone, 1.1, f); s.go(scar.u.uGrow, 0.8, f, 0, 'lin'); });
    s.on('erupt', (e) => {
      mark.u.uA.value = 0; s.out(mark, 1.4, 0.3); s.run(size, 0.78, 1, 0.3, 0, 'back'); const top = H * 0.86; s.pulse(fire, x, z, { dy: top, grow: 0.16, hold: 0.9, fade: 1.2 }); s.pulse(core, x, z, { dy: top, grow: 0.12, hold: 0.5, fade: 0.8 });
      s.at(ash, x, z, top); s.run((v) => { ash.mesh.scale.set(1 + 4.4 * v, 1 + 3.4 * v, 1 + 4 * v); ash.mesh.position.y = g + top + 3.6 * v; }, 0.05, 1, 1.5, 0.05, 'out'); s.heat(ash, 0.05, 2.2, 0.3, 1.2); s.out(ash, 1.6, 2.4);
      bombs.mesh.visible = true; bombs.mesh.position.set(x, g, z); s.run((v) => { for (let i = 0; i < 7; i++) { const a = i * 2.4 + 0.7, r = (3.6 + (i * 5 % 4) * 1.2) * v, h = top * (1 - v) + 17 * v * (1 - v); bombs.place(i, Math.sin(a) * r, Math.max(0.15, h), Math.cos(a) * r, v * 6 + i, 0.75, 0.6, 0.7, v * 9, i); } }, 0, 1, 1.15, 0, 'lin', () => s.out(bombs, 0.8, 2.5)); s.heat(bombs, 0.2, 2, 1);
      s.puff(rocks, x, z, 1.1, top); s.ringOut(ring, e.x, e.z, 2, R * 1.7, 0.6); s.at(scar, e.x, e.z); scar.u.uA.value = 1; s.go(scar.u.uGrow, 1.2, 0.3, 0, 'out'); s.go(scar.u.uA, 0.3, 5, 1, 'lin'); s.heat(cone, 0.45, 4, 1); s.flash(lamp, x, z, 7, 1.4, 1.2);
    });
  },
};
