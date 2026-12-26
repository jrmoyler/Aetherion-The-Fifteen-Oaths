import { finalCounterArt } from './CounterFinaleArt.js';
import { buildWaveImpact } from './CounterWaveArt.js';
import { Group, Vector3 } from 'three';

import { returnSurface } from './CounterReturnSurfaces.js';

const turn = Math.PI * 2;

// The shell splits outward, the pane splinters, the arc jumps, the current
// rolls, the ground buckles and the prism opens. Keep distinct silhouettes
// after the one-tick projectile itself has landed.
function backdraft(v, root, r, form) {
  const fire = returnSurface(v, 'fire');
  for (let i = 0; i < 9; i++) {
    // Two banks curl away from the torso along the return axis. Keep the
    // ninth tongue low as a pilot flame marking the original hit point.
    const pilot = i === 8;
    const side = i % 2 ? 1 : -1, rank = i >> 1;
    const angle = pilot ? 0 : side * (0.85 + rank * 0.48);
    const height = pilot ? 0.35 : [1.18, 1.86, 1.59, 1.27][rank];
    const tongue = v.mesh(fire.geo, fire.mat, root,
      Math.sin(angle) * r * 0.56, height * 0.43, Math.cos(angle) * r * 0.49,
      pilot ? 0.46 : 0.78, height * 0.77, pilot ? 0.38 : 0.72);
    tongue.rotation.set(0, angle, 0, 'YXZ');
    animatePiece(tongue, { rise: pilot ? 0.05 : 0.42, pitch: pilot ? 0.12 : 0.76, spread: pilot ? 0 : 0.48 });
    const ember = v.mesh(form('fang'), 'fire', tongue, 0.04, -0.02, -0.21, 0.31, 0.58, 0.3);
    ember.rotation.z = 0.34;
  }
}

function shatterpoint(v, root, r) {
  // A fractured pane bursts forwards in a fan. Short front teeth preserve a
  // clear notch in the middle of the longer, saw-edged upper row.
  const frost = returnSurface(v, 'ice');
  for (let i = -5; i <= 5; i++) {
    const fan = i / 5, height = 1.42 - 0.65 * Math.abs(fan);
    const blade = v.mesh(frost.geo, frost.mat, root, fan * r * 0.7,
      0.57 + 0.21 * Math.abs(fan), 0.16 * (i % 2), 0.63, height * 1.3, 0.9);
    blade.rotation.set(0.34 + 0.23 * Math.cos(i), 0, -fan * 1.02);
    animatePiece(blade, { rise: height * 0.65, roll: -fan * 0.42, spread: 0.62 });
  }
  for (let i = -2; i <= 2; i++) {
    const splinter = v.mesh('shard', 'ice', root, i * 0.29, 0.24, 0.5, 0.045, 0.54, 0.09);
    splinter.rotation.set(0.9, 0, -i * 0.25);
    animatePiece(splinter, { rise: 0.28, pitch: 0.4, spread: 0.5 });
  }
}

function feedback(v, root, r, form) {
  // A crown of paired lightning branches connects the strike to its splash.
  for (let i = 0; i < 5; i++) {
    const angle = i * turn / 5, reach = r * 0.55;
    const arc = v.mesh(form('fork'), i % 2 ? 'terrainStorm' : 'storm', root,
      Math.sin(angle) * reach, 0.87, Math.cos(angle) * reach, 1.6, 1.7, 0.8);
    arc.rotation.set(0, angle, 0, 'YXZ');
    arc.rotation.x = -0.65;
    animatePiece(arc, { rise: 0.16, pitch: 0.65, spread: 0.38 });
    const branch = v.mesh(form('fork'), 'storm', arc, -0.16, 0.12, 0.12, 0.7, 0.61, 0.5);
    branch.rotation.z = 0.74;
  }
  const conductor = v.mesh(form('fang'), 'terrainStorm', root, 0, 0.98, 0, 0.9, 1.85, 0.9);
  animatePiece(conductor, { rise: 0.32, yaw: 1.4 });
  for (let i = 0; i < 4; i++) {
    const coil = v.ring(root, i % 2 ? 'terrainStorm' : 'steel', 0.38 + (i % 2) * 0.06, 0.53 + i * 0.24);
    animatePiece(coil, { rise: 0.22 + i * 0.06 });
  }
}

function undertow(v, root, r) {
  const wave = returnSurface(v, 'water');
  const current = new Group();
  root.add(current);
  animatePiece(current, { yaw: 1.55 });
  for (let i = 0; i < 5; i++) {
    const angle = i * turn / 5;
    const curl = v.mesh(wave.geo, wave.mat, current,
      Math.sin(angle) * r * 0.42, 0.24, Math.cos(angle) * r * 0.42, 1.5, 1.15 + 0.38 * Math.sin(angle), 1.3);
    curl.rotation.y = angle - 0.64;
    animatePiece(curl, { rise: 0.14, pitch: -0.35, spread: -0.35 });
    for (let j = 0; j < 2; j++) {
      const drop = v.mesh('sphere', 'water', curl, 0.28 - j * 0.31, 1.02 + j * 0.15, 0.17 - j * 0.12, 0.042, 0.087, 0.04);
      drop.rotation.z = 0.4;
    }
  }
}

function faultline(v, root, r) {
  const stone = returnSurface(v, 'basalt');
  // Two offset lips of uplifted bedrock expose one brass seam between them.
  root.rotateY(0.82);
  for (let i = -2; i <= 2; i++) {
    for (const side of [-1, 1]) {
      const height = 0.54 + (2 - Math.abs(i)) * 0.27 + (side > 0 ? 0.23 : 0);
      const rock = v.mesh(stone.geo, stone.mat, root,
        side * (0.53 + 0.07 * Math.sin(i)), 0.20 * height, i * r * 0.40, 0.85, height, 1.08);
      rock.rotation.set(-0.14 * i, 0.38 * i + side * 0.18, side * 0.28);
      animatePiece(rock, { rise: 0.16 - Math.abs(i) * 0.04, roll: side * 0.42, spread: 0.34 });
    }
    const seam = v.mesh('shard', 'gold', root, 0, 0.09, i * r * 0.42, 0.13, 0.34, 0.55);
    seam.rotation.x = 0.6;
  }
}

function facet(v, root, r) {
  const stone = returnSurface(v, 'amethyst');
  // The returning crystal breaks at torso height. Each spur travels away
  // from the struck body, with one pale sliver following the fractured edge.
  for (let i = 0; i < 7; i++) {
    const angle = i * turn / 7 + .19;
    const reach = r * (.40 + .09 * (i % 3));
    const spur = v.mesh(stone.geo, stone.mat, root, reach * Math.sin(angle),
      .8 + .16 * (i % 3), reach * Math.cos(angle), .53, 1.10 + .19 * (i % 2), .49);
    spur.name = 'facet-impact-splinter';
    spur.rotation.set(1.12 + .14 * (i % 3), angle, 0, 'YXZ');
    animatePiece(spur, { rise: .12 + .13 * (i % 2), pitch: .44, spread: 1.84 });
    const sliver = v.mesh('shard', 'terrainIce', spur, .19, -.21, .14, .11, .6, .11);
    sliver.rotation.z = -.18;
  }
}

const impacts = {
  'backdraft-reprisal': backdraft, 'shatterpoint-reversal': shatterpoint,
  'feedback-execution': feedback, 'undertow-reversal': undertow,
  'faultline-retort': faultline, 'facet-reprisal': facet
};

export function buildCounterImpact(view, root, slug, radius, form) {
  if (!buildWaveImpact(view, root, slug, animatePiece)) impacts[slug](view, root, radius, form);
}

function animatePiece(node, motion) {
  node.userData.counterImpactMotion = { ...motion, position: node.position.clone(), rotation: node.rotation.clone() };
}

export function poseCounterImpact(node, age, reduced) {
  const m = node.userData.counterImpactMotion;
  if (!m) return;
  const t = reduced ? 0 : Math.min(1, Math.max(0, age) / 0.48);
  const lift = Math.sin(t * Math.PI * 0.85), spread = 1 + (m.spread ?? 0) * t;
  node.position.set(m.position.x * spread, m.position.y + lift * (m.rise ?? 0), m.position.z * spread);
  node.rotation.set(m.rotation.x + (m.pitch ?? 0) * t, m.rotation.y + (m.yaw ?? 0) * t, m.rotation.z + (m.roll ?? 0) * t, m.rotation.order);
}

export function returnPath(slug, start, end, segments) {
  const direction = new Vector3().subVectors(end, start);
  const lateral = new Vector3(-direction.z, 0, direction.x).normalize();
  const width = Math.min(1, direction.length() / 3);
  const points = [start.clone()];
  for (let i = 1; i < segments; i++) {
    const t = i / segments, envelope = Math.sin(Math.PI * t);
    let side = 0, lift = 0;
    if (finalCounterArt[slug]) [side, lift] = finalCounterArt[slug].travel(t, envelope);
    else switch (slug) {
      case 'vacuum-riposte': side = Math.sin(t*turn)*envelope*0.62; lift = Math.cos(t*turn)*envelope*0.4; break;
      case 'dissonance-break': side = Math.sin(t*turn*2)*0.46; lift = envelope*0.2; break;
      case 'briar-retribution': side = Math.sin(t*turn*1.5)*0.33; lift = -envelope*0.78; break;
      case 'antivenom-paradox': side = Math.sin(t*turn*1.5)*envelope*0.60; lift = envelope*0.40; break;
      case 'flashpoint-riposte': side = 0; lift = 0.8*(1-Math.abs(2*t-1)); break;
      case 'divine-intercession': side = envelope*(1-2*t)*1.2; lift = envelope*1.33; break;
      case 'stellar-return': side = Math.sin(t*Math.PI*1.5)*envelope*0.90; lift = envelope*(1.7-t); break;
      case 'backdraft-reprisal': lift = envelope * 0.92; side = Math.sin(t * turn) * 0.18; break;
      case 'shatterpoint-reversal': side = t < 0.5 ? t * 0.4 : (t - 1) * 0.4; lift = envelope * 0.06; break;
      case 'feedback-execution': side = (i % 2 ? 1 : -1) * envelope * 0.52; lift = envelope * (i % 3 ? 0.08 : 0.46); break;
      case 'undertow-reversal': side = Math.sin(t * turn) * 0.63; lift = -envelope * 0.58; break;
      case 'faultline-retort': lift = -Math.min(0.98, envelope * 2.4); side = Math.sin(t * 3 * Math.PI) * 0.13; break;
      case 'facet-reprisal': side = (1 - Math.abs(t * 2 - 1)) * 0.63; lift = (1 - Math.abs(t * 2 - 1)) * 0.32; break;
    }
    const point = new Vector3().lerpVectors(start, end, t).addScaledVector(lateral, side * width);
    point.y += lift * width;
    points.push(point);
  }
  points.push(end.clone());
  return points;
}
