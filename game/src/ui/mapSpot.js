// Room for a marker on a crowded map.
const inRect = (x, y, r, [x0, y0, x1, y1]) => x + r > x0 && x - r < x1 && y + r > y0 && y - r < y1;
const TURNS = [0, Math.PI, .6, Math.PI - .6, -.6, Math.PI + .6, Math.PI / 2, -Math.PI / 2];
/**
 * Where a marker of radius r may stand for the point (x, y): on it when nothing is there, otherwise the closest clear
 * spot around it. circles are { x, y, r } icons and rects [x0, y0, x1, y1] labels, all in css pixels; null when the map is full.
 */
export function clearSpot(x, y, r, circles, rects, vw, vh) {
  const free = (px, py) => !circles.some((c) => Math.hypot(c.x - px, c.y - py) < c.r + r) && !rects.some((box) => inRect(px, py, r, box));
  if (free(x, y)) return { x, y };
  for (let reach = 28; reach <= 120; reach += 8) for (const turn of TURNS) {
    const px = x + Math.cos(turn) * reach, py = y + Math.sin(turn) * reach;
    if (px > r && py > r && px < vw - r && py < vh - r && free(px, py)) return { x: px, y: py };
  }
  return null;
}
