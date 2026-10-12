import { localPoint } from "./collision-geometry.js?v=2-prepared-colliders";

// One shared line-of-sight calculation for household actors and gas/reveal tests.
function segmentTouchesRect(start, end, rect) {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  let enter = 0;
  let exit = 1;
  for (const [origin, delta, minimum, maximum] of [
    [start.x, deltaX, rect.x, rect.x + rect.width],
    [start.y, deltaY, rect.y, rect.y + rect.height],
  ]) {
    if (Math.abs(delta) < 0.000001) {
      if (origin < minimum || origin > maximum) return false;
      continue;
    }
    const first = (minimum - origin) / delta;
    const second = (maximum - origin) / delta;
    enter = Math.max(enter, Math.min(first, second));
    exit = Math.min(exit, Math.max(first, second));
    if (enter > exit) return false;
  }
  return enter < 0.999;
}

function segmentTouchesCircle(start, end, circle) {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const lengthSquared = deltaX ** 2 + deltaY ** 2 || 1;
  const fraction = Math.max(0, Math.min(1, ((circle.x - start.x) * deltaX + (circle.y - start.y) * deltaY) / lengthSquared));
  const closestX = start.x + deltaX * fraction;
  const closestY = start.y + deltaY * fraction;
  return fraction < 0.999 && Math.hypot(circle.x - closestX, circle.y - closestY) <= circle.radius;
}

export function isSightBlocked(start, end, occluders) {
  return occluders.some((occluder) => (
    occluder.type === "rotated-rect"
      ? segmentTouchesRect(localPoint(start, occluder), localPoint(end, occluder), occluder)
      : occluder.type === "rect"
      ? segmentTouchesRect(start, end, occluder)
      : segmentTouchesCircle(start, end, occluder)
  ));
}
