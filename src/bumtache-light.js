export const BUMTACHE_LIGHT = Object.freeze({
  length: 120,
  startHalfWidth: 3,
  endHalfWidth: 48,
});

// A target can see sources anywhere in its forward half-plane, including
// either side-on boundary. Normalise both vectors so the tiny tolerance only
// absorbs floating-point rotation error, regardless of distance or scale.
export function canTargetSeeBumtacheSource(head, forward, source) {
  if (![head?.x, head?.y, forward?.x, forward?.y, source?.x, source?.y].every(Number.isFinite)) return false;
  const forwardLength = Math.hypot(forward.x, forward.y);
  const dx = source.x - head.x, dy = source.y - head.y;
  const sourceDistance = Math.hypot(dx, dy);
  if (!(forwardLength > 0) || !Number.isFinite(forwardLength) || !Number.isFinite(sourceDistance)) return false;
  if (sourceDistance === 0) return true;
  const dot = forward.x / forwardLength * (dx / sourceDistance)
    + forward.y / forwardLength * (dy / sourceDistance);
  return dot >= -1e-9;
}

const segmentDistance = (point, start, end) => {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  const amount = lengthSquared > 0
    ? Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared))
    : 0;
  return Math.hypot(point.x - (start.x + dx * amount), point.y - (start.y + dy * amount));
};

export function bumtacheLightHitsCircle(origin, direction, target, radius = 0) {
  if (!origin || !direction || !target) return false;
  const directionLength = Math.hypot(direction.x, direction.y);
  if (directionLength < 0.001) return false;
  const beam = { x: direction.x / directionLength, y: direction.y / directionLength };
  const delta = { x: target.x - origin.x, y: target.y - origin.y };
  const local = {
    x: delta.x * beam.x + delta.y * beam.y,
    y: -delta.x * beam.y + delta.y * beam.x,
  };
  const { length, startHalfWidth, endHalfWidth } = BUMTACHE_LIGHT;
  const halfWidth = startHalfWidth + (endHalfWidth - startHalfWidth) * local.x / length;
  if (local.x >= 0 && local.x <= length && Math.abs(local.y) <= halfWidth) return true;
  const corners = [
    { x: 0, y: -startHalfWidth }, { x: length, y: -endHalfWidth },
    { x: length, y: endHalfWidth }, { x: 0, y: startHalfWidth },
  ];
  return corners.some((corner, index) =>
    segmentDistance(local, corner, corners[(index + 1) % corners.length]) <= radius);
}
