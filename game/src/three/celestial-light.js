const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * How high the sun stands, as a share of its noon height, for the sine of the hour angle. A plain sine spends most of the
 * day near the top, in flat light. This one is up quickly, stays low and golden through the morning and from mid-afternoon,
 * and reaches the top only around noon. Hours, sunrise and sunset are the simulation's and stay where they were.
 */
export const solarRise = (s) => (s <= 0 ? s : s * (1.5 + s * (-2.3 + s * 1.8)));
/** 1 while the sun is low and lights things from the side, 0 at night and high in the day. */
export const goldenOf = (elevation) => smooth(-0.03, 0.08, elevation) * (1 - smooth(0.24, 0.46, elevation));

/**
 * Unit vector to the sun for an hour of the day. The arc rises in the east of `azimuth`, peaks at `altitude`
 * radians at noon (never overhead, so noon light still models form) and sets opposite; below the horizon at night.
 */
export function solarDirection(hour, azimuth, altitude, out) {
  const angle = (hour - 6) / 24 * Math.PI * 2, s = Math.sin(angle);
  const elevation = solarRise(s) * altitude, az = azimuth + Math.cos(angle) * -1.35;
  const flat = Math.cos(elevation);
  return out.set(flat * Math.sin(az), Math.sin(elevation), flat * Math.cos(az));
}

/**
 * What the hour does, as one curve that sky, stars, clouds, fog and ground light all read, so that none of them reaches
 * night before the others. `daylight` is the sun's share of the light on the ground; `dark` is how far the sky has gone
 * to its night colours: nothing until the sun is under, all of it an hour and a half later; `ember` is the glow between.
 */
export function twilightOf(elevation, out = {}) {
  out.daylight = smooth(-0.12, 0.22, elevation);
  out.dark = 1 - smooth(-0.22, -0.02, elevation);
  out.ember = Math.exp(-(((elevation - 0.01) / 0.1) ** 2));
  return out;
}
/** The dome's own scattering goes black the moment the sun sets, so its sun waits just above the skyline while `dark` takes over. */
export const domeSun = (direction, out) => { out.copy(direction); if (out.y < 0.07) { out.y = 0.07; out.normalize(); } return out; };
/** Biome Triad's clouds and stars have a shorter dusk of their own (elevation -0.12 to 0.02): stretch it over ours. */
export const cloudElevation = (el) => (el >= 0.02 ? el : 0.02 + (el - 0.02) * (0.14 / 0.24));

// One shadow-casting key follows the solar disc during the day and the visible
// Biome Triad moon after dusk. Both fade to zero at the horizon handoff.
export function updateCelestialKey(light, offset, solarDirection, weather) {
  const elevation = solarDirection.y;
  offset.copy(solarDirection);
  const cloudTransmission = 1 - 0.55 * weather;
  if (elevation >= 0) {
    // Long, warm light: the key stays golden through most of the afternoon and only whitens high in the sky.
    const warmth = 1 - smooth(0.06, 0.58, elevation);
    light.color.setHSL(0.095 - warmth * 0.035, 0.34 + warmth * 0.52, 0.86 - warmth * 0.1);
    light.intensity = 3.3 * smooth(0, 0.2, elevation) * (0.82 + 0.18 * Math.min(1, elevation / 0.6)) * cloudTransmission;
  } else {
    // Matches the moon placement in biome-sky.generated.js.
    offset.set(-solarDirection.x, Math.max(0.35, -elevation), -solarDirection.z).normalize();
    const phase = Math.min(1, -elevation / 0.3);
    const night = phase * phase * (3 - 2 * phase);
    // Cold, so that a fire beside it is the only warm thing in the picture.
    light.color.set(0x9dbcff);
    light.intensity = 0.95 * night * cloudTransmission;
  }
  offset.multiplyScalar(180);
}

// Align the orthographic shadow camera to whole shadow texels in its own
// image plane. The light-to-target vector stays constant as the hero walks.
export function createShadowTracker(light) {
  const right = light.position.clone();
  const up = right.clone();
  const back = right.clone();
  return function track(focus, offset) {
    const target = light.target.position.copy(focus);
    if (light.castShadow) {
      const { camera, mapSize } = light.shadow;
      back.copy(offset).normalize();
      right.crossVectors(camera.up, back);
      // Match Matrix4.lookAt when the camera points straight down.
      if (right.lengthSq() === 0) {
        back.z += 0.0001;
        back.normalize();
        right.crossVectors(camera.up, back);
      }
      right.normalize();
      up.crossVectors(back, right);
      const stepX = (camera.right - camera.left) / (camera.zoom * mapSize.x);
      const stepY = (camera.top - camera.bottom) / (camera.zoom * mapSize.y);
      const x = focus.dot(right), y = focus.dot(up);
      target.addScaledVector(right, Math.round(x / stepX) * stepX - x);
      target.addScaledVector(up, Math.round(y / stepY) * stepY - y);
    }
    light.position.copy(target).add(offset);
    light.target.updateMatrixWorld();
  };
}
