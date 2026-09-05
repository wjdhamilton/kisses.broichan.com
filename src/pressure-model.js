function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

export function toleranceForState({
  remainingItems,
  originalItems,
  originalTime,
  failureThreshold,
  currentTolerance = 100,
  elapsedSeconds = 0,
}) {
  if (originalItems <= 0) throw new RangeError("originalItems must be positive.");
  if (originalTime <= 0) throw new RangeError("originalTime must be positive.");
  if (!Number.isFinite(failureThreshold) || failureThreshold <= originalItems) {
    throw new RangeError("failureThreshold must exceed the original item count.");
  }
  if (!Number.isFinite(currentTolerance)) throw new RangeError("currentTolerance must be finite.");
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) throw new RangeError("elapsedSeconds cannot be negative.");

  const remainingProportion = clamp(remainingItems / originalItems, 0, 1);
  const fullLoadSeconds = originalTime * (1 - originalItems / failureThreshold);
  const drainRate = remainingProportion * 100 / fullLoadSeconds;
  const tolerance = clamp(currentTolerance - drainRate * elapsedSeconds, 0, 100);
  return {
    remainingProportion,
    drainRate,
    tolerance,
    failed: remainingItems > 0 && tolerance <= 0,
  };
}
