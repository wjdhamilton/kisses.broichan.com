import { localPoint } from "./collision-geometry.js?v=2-prepared-colliders";

// One shared line-of-sight calculation for household actors and gas/reveal tests.
function segmentRectEntry(start, end, rect) {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  let enter = 0;
  let exit = 1;
  for (const [origin, delta, minimum, maximum] of [
    [start.x, deltaX, rect.x, rect.x + rect.width],
    [start.y, deltaY, rect.y, rect.y + rect.height],
  ]) {
    if (Math.abs(delta) < 0.000001) {
      if (origin < minimum || origin > maximum) return Infinity;
      continue;
    }
    const first = (minimum - origin) / delta;
    const second = (maximum - origin) / delta;
    enter = Math.max(enter, Math.min(first, second));
    exit = Math.min(exit, Math.max(first, second));
    if (enter > exit) return Infinity;
  }
  return enter;
}

function segmentTouchesRect(start, end, rect) {
  return segmentRectEntry(start, end, rect) < 0.999;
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

// First solid intersection along a sight ray. Drawing and detection share the
// rectangle slab calculation, including rotated furniture and thin walls.
export function sightRayDistance(origin, direction, range, occluders) {
  const end = { x: origin.x + direction.x * range, y: origin.y + direction.y * range };
  let fraction = 1;
  for (const solid of occluders) {
    if (solid.type === 'rect' || solid.type === 'rotated-rect') {
      fraction = Math.min(fraction, segmentRectEntry(localPoint(origin, solid), localPoint(end, solid), solid));
    } else {
      const dx = origin.x - solid.x, dy = origin.y - solid.y;
      const c = dx * dx + dy * dy - solid.radius * solid.radius;
      if (c <= 0) { fraction = 0; continue; }
      const b = dx * direction.x + dy * direction.y;
      const discriminant = b * b - c;
      if (discriminant < 0) continue;
      const distance = -b - Math.sqrt(discriminant);
      if (distance >= 0) fraction = Math.min(fraction, distance / range);
    }
  }
  return Math.max(0, fraction * range);
}

// A sampled arc plus rays immediately to either side of each solid corner
// makes door openings and furniture shadows sharp without a per-pixel mask.
export function sightFieldPolygon({ origin, facing, sight, occluders }) {
  const { range, fieldOfViewRadians } = sight;
  if (!(range > 0) || !(fieldOfViewRadians > 0)) return [];
  const half = Math.min(Math.PI, fieldOfViewRadians / 2);
  const heading = Math.atan2(facing.y, facing.x);
  const relativeAngle = point => Math.atan2(Math.sin(Math.atan2(point.y - origin.y, point.x - origin.x) - heading),
    Math.cos(Math.atan2(point.y - origin.y, point.x - origin.x) - heading));
  const angles = new Set();
  const add = angle => { if (angle >= -half && angle <= half) angles.add(angle); };
  const steps = Math.max(2, Math.ceil(half * 2 / (Math.PI / 180)));
  for (let step = 0; step <= steps; step += 1) add(-half + half * 2 * step / steps);
  const nearby = occluders.filter(solid => {
    const centre = solid.type === 'circle' ? solid : { x: solid.x + solid.width / 2, y: solid.y + solid.height / 2 };
    const radius = solid.type === 'circle' ? solid.radius : Math.hypot(solid.width, solid.height) / 2;
    return Math.hypot(centre.x - origin.x, centre.y - origin.y) <= range + radius;
  });
  for (const solid of nearby) {
    if (solid.type === 'circle') {
      const distance = Math.hypot(solid.x - origin.x, solid.y - origin.y);
      const centreAngle = relativeAngle(solid);
      const tangent = Math.asin(Math.min(1, solid.radius / (distance || 1)));
      for (const angle of [centreAngle - tangent, centreAngle + tangent]) {
        add(angle - 0.00001); add(angle); add(angle + 0.00001);
      }
      continue;
    }
    const rotation = (solid.rotationDegrees ?? 0) * Math.PI / 180;
    const cx = solid.x + solid.width / 2, cy = solid.y + solid.height / 2;
    for (const x of [solid.x, solid.x + solid.width]) for (const y of [solid.y, solid.y + solid.height]) {
      const angle = relativeAngle({ x: cx + Math.cos(rotation) * (x - cx) - Math.sin(rotation) * (y - cy),
        y: cy + Math.sin(rotation) * (x - cx) + Math.cos(rotation) * (y - cy) });
      add(angle - 0.00001); add(angle); add(angle + 0.00001);
    }
  }
  return [...angles].sort((a, b) => a - b).map(angle => {
    const direction = { x: Math.cos(heading + angle), y: Math.sin(heading + angle) };
    const distance = sightRayDistance(origin, direction, range, nearby);
    return { x: origin.x + direction.x * distance, y: origin.y + direction.y * distance };
  });
}
